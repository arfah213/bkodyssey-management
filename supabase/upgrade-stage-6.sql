-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-3.sql.
-- Runs in one transaction: if anything fails, nothing is applied.

begin;

-- Stage 6: invoices (docs/PLAN.md section 4, "Invoices").
-- An invoice is a snapshot: later changes to the settings or the project never alter it.

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  number text not null,
  client_id uuid,
  project_id uuid,
  issued_on date not null default public.local_today(),
  status text not null default 'issued' check (status in ('issued', 'void')),
  bill_to text not null,
  brand_name text,
  tagline text,
  discount numeric(12,2) not null default 0 check (discount >= 0),
  includes text[] not null default '{}',
  responsibility text,
  payment_method text,
  account_name text,
  account_number text,
  footer text,
  unique (id, owner_id),
  unique (owner_id, number),
  -- An invoice outlives a deleted client or project.
  foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete set null (client_id),
  foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete set null (project_id)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  invoice_id uuid not null,
  position int not null,
  description text,
  details text,
  qty numeric(12,2) not null check (qty > 0),
  rate numeric(12,2) not null check (rate >= 0),
  amount numeric(14,2) generated always as (qty * rate) stored,
  foreign key (invoice_id, owner_id) references public.invoices (id, owner_id) on delete cascade
);

create trigger invoices_updated_at before update on public.invoices for each row execute function public.set_updated_at();
create trigger invoice_items_updated_at before update on public.invoice_items for each row execute function public.set_updated_at();

create index invoices_client_id_idx on public.invoices (client_id);
create index invoices_project_id_idx on public.invoices (project_id);
create index invoices_issued_on_idx on public.invoices (issued_on);
create index invoice_items_invoice_id_idx on public.invoice_items (invoice_id);

create function public.keep_invoice_number() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.number is distinct from old.number then
    raise exception 'An invoice number never changes';
  end if;
  return new;
end $$;
revoke execute on function public.keep_invoice_number() from public, anon, authenticated;
create trigger invoices_keep_number before update on public.invoices for each row execute function public.keep_invoice_number();

-- ---- row level security: no delete on invoices, so a number is never reused
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create policy invoices_select on public.invoices for select to authenticated using (owner_id = (select auth.uid()));
create policy invoices_insert on public.invoices for insert to authenticated with check (owner_id = (select auth.uid()));
create policy invoices_update on public.invoices for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy invoice_items_select on public.invoice_items for select to authenticated using (owner_id = (select auth.uid()));
create policy invoice_items_insert on public.invoice_items for insert to authenticated with check (owner_id = (select auth.uid()));
create policy invoice_items_update on public.invoice_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy invoice_items_delete on public.invoice_items for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.invoices, public.invoice_items from anon, authenticated;
grant select, insert, update on public.invoices to authenticated;
grant select, insert, update, delete on public.invoice_items to authenticated;

create view public.invoice_overview with (security_invoker = true) as
select
  i.*,
  items.subtotal,
  items.subtotal - i.discount as total,
  items.item_count
from public.invoices i
cross join lateral (
  select coalesce(sum(t.amount), 0) as subtotal, count(*)::int as item_count
  from public.invoice_items t where t.invoice_id = i.id
) items;
revoke all on public.invoice_overview from anon, authenticated;
grant select on public.invoice_overview to authenticated;

-- ---- the defaults for new invoices; payment details start empty
alter table public.app_settings
  add column invoice_brand_name text default 'BK ODYSSEY',
  add column invoice_tagline text default 'Digital Marketing & Video Production',
  add column invoice_includes text[] not null default array[
    'Script development and scripting support',
    'Model arrangement',
    'Professional video shoot / production',
    'Video editing and post-production'
  ],
  add column invoice_responsibility text default 'The client will provide the required business/product information and cooperate with script development by sharing relevant details and feedback. BK Odyssey will manage the remaining production process.',
  add column invoice_payment_method text,
  add column invoice_account_name text,
  add column invoice_account_number text,
  add column invoice_footer text default 'Thank you for choosing BK Odyssey.';

-- ---- BKO-DDMMYY-XXXX
create function public.invoice_number(p_issued date) returns text
language sql volatile security invoker set search_path = '' as $$
  -- The first four bytes of a random UUID are random; no 0/O or 1/I/L among the letters.
  select 'BKO-' || to_char(p_issued, 'DDMMYY') || '-' || string_agg(
    substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', get_byte(r.bytes, i) % 31 + 1, 1), '' order by i)
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as bytes) r, generate_series(0, 3) i
$$;
revoke execute on function public.invoice_number(date) from public, anon;
grant execute on function public.invoice_number(date) to authenticated;

-- ---- the checks shared by create and update; returns the client the invoice belongs to
create function public.check_invoice(p jsonb) returns uuid
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_project uuid := (p->>'project_id')::uuid;
  v_client uuid := (p->>'client_id')::uuid;
  v_stage public.project_stage;
  v_owner_client uuid;
  v_discount numeric := coalesce((p->>'discount')::numeric, 0);
begin
  if coalesce(trim(p->>'bill_to'), '') = '' then
    raise exception 'Say who the invoice is for';
  end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'An invoice needs at least one item';
  end if;
  if exists (select 1 from jsonb_array_elements(p->'items') e
             where coalesce((e->>'qty')::numeric, 0) <= 0 or coalesce((e->>'rate')::numeric, -1) < 0) then
    raise exception 'Each item needs a quantity above zero and a rate of zero or more';
  end if;
  if v_discount < 0 or v_discount > (
    select sum(round((e->>'qty')::numeric(12,2) * (e->>'rate')::numeric(12,2), 2)) from jsonb_array_elements(p->'items') e
  ) then
    raise exception 'The discount must be between zero and the subtotal';
  end if;

  if v_project is not null then
    select stage, client_id into v_stage, v_owner_client from public.projects where id = v_project;
    if not found then
      raise exception 'Project not found';
    end if;
    -- Listed one by one: refused and cancelled sort after completed in the enum.
    if v_stage not in ('accepted', 'in_production', 'delivered', 'revisions', 'completed') then
      raise exception 'Invoices can be made once the deal is accepted.';
    end if;
    if v_client is not null and v_client <> v_owner_client then
      raise exception 'That project belongs to another client';
    end if;
    return v_owner_client;
  end if;

  if v_client is not null and not exists (select 1 from public.clients where id = v_client) then
    raise exception 'Client not found';
  end if;
  return v_client;
end $$;
revoke execute on function public.check_invoice(jsonb) from public, anon;
grant execute on function public.check_invoice(jsonb) to authenticated;

create function public.add_invoice_items(p_invoice uuid, p_items jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.invoice_items (invoice_id, position, description, details, qty, rate)
  select p_invoice, e.ordinality::int, r.description, r.details, r.qty, r.rate
  from jsonb_array_elements(p_items) with ordinality e,
    lateral jsonb_to_record(e.value) as r(description text, details text, qty numeric, rate numeric)
$$;
revoke execute on function public.add_invoice_items(uuid, jsonb) from public, anon;
grant execute on function public.add_invoice_items(uuid, jsonb) to authenticated;

create function public.create_invoice(p jsonb) returns public.invoice_overview
language plpgsql security invoker set search_path = '' as $$
declare
  v_client uuid := public.check_invoice(p);
  v_issued date := coalesce((p->>'issued_on')::date, public.local_today());
  v_id uuid;
  result public.invoice_overview;
begin
  for attempt in 1..5 loop
    begin
      insert into public.invoices (number, client_id, project_id, issued_on, bill_to, brand_name, tagline, discount,
        includes, responsibility, payment_method, account_name, account_number, footer)
      values (public.invoice_number(v_issued), v_client, (p->>'project_id')::uuid, v_issued, trim(p->>'bill_to'),
        p->>'brand_name', p->>'tagline', coalesce((p->>'discount')::numeric, 0),
        coalesce((select array_agg(x order by n) from jsonb_array_elements_text(p->'includes') with ordinality t(x, n)), '{}'),
        p->>'responsibility', p->>'payment_method', p->>'account_name', p->>'account_number', p->>'footer')
      returning id into v_id;
      exit;
    exception when unique_violation then
      if attempt = 5 then
        raise;
      end if;
    end;
  end loop;

  perform public.add_invoice_items(v_id, p->'items');
  select * into result from public.invoice_overview where id = v_id;
  return result;
end $$;
revoke execute on function public.create_invoice(jsonb) from public, anon;
grant execute on function public.create_invoice(jsonb) to authenticated;

create function public.update_invoice(p_id uuid, p jsonb) returns public.invoice_overview
language plpgsql security invoker set search_path = '' as $$
declare
  v_status text;
  v_client uuid;
  result public.invoice_overview;
begin
  select status into v_status from public.invoices where id = p_id for update;
  if not found then
    raise exception 'Invoice not found';
  end if;
  if v_status = 'void' then
    raise exception 'A void invoice can''t be changed';
  end if;
  v_client := public.check_invoice(p);

  update public.invoices set
    client_id = v_client,
    project_id = (p->>'project_id')::uuid,
    issued_on = coalesce((p->>'issued_on')::date, issued_on),
    bill_to = trim(p->>'bill_to'),
    brand_name = p->>'brand_name',
    tagline = p->>'tagline',
    discount = coalesce((p->>'discount')::numeric, 0),
    includes = coalesce((select array_agg(x order by n) from jsonb_array_elements_text(p->'includes') with ordinality t(x, n)), '{}'),
    responsibility = p->>'responsibility',
    payment_method = p->>'payment_method',
    account_name = p->>'account_name',
    account_number = p->>'account_number',
    footer = p->>'footer'
  where id = p_id;

  delete from public.invoice_items where invoice_id = p_id;
  perform public.add_invoice_items(p_id, p->'items');
  select * into result from public.invoice_overview where id = p_id;
  return result;
end $$;
revoke execute on function public.update_invoice(uuid, jsonb) from public, anon;
grant execute on function public.update_invoice(uuid, jsonb) to authenticated;

create function public.void_invoice(p_id uuid) returns public.invoice_overview
language plpgsql security invoker set search_path = '' as $$
declare
  result public.invoice_overview;
begin
  update public.invoices set status = 'void' where id = p_id;
  if not found then
    raise exception 'Invoice not found';
  end if;
  select * into result from public.invoice_overview where id = p_id;
  return result;
end $$;
revoke execute on function public.void_invoice(uuid) from public, anon;
grant execute on function public.void_invoice(uuid) to authenticated;

commit;
