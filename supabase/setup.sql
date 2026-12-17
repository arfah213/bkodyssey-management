-- Bkodyssey: run ONCE in the Supabase SQL Editor on an empty project.
-- Generated from supabase/migrations/ by "npm run db:combine". Do not edit by hand.
-- Runs in one transaction: if anything fails, nothing is applied.

begin;

-- ===== 20261217000001_schema.sql =====

-- Bkodyssey schema: enums, tables, triggers, view, indexes (docs/PLAN.md section 4).

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.project_stage as enum
  ('inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed', 'refused', 'cancelled');
create type public.product_status as enum ('not_needed', 'awaiting', 'received', 'returned');
create type public.payment_kind as enum ('advance', 'partial', 'final');
create type public.payment_method as enum ('cash', 'bank_transfer', 'jazzcash', 'easypaisa', 'cheque', 'card', 'other');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- "Today" for date defaults is the business's local day, not the server's UTC day.
create function public.local_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Karachi')::date
$$;

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  business_name text,
  phone text,
  whatsapp text,
  email text,
  instagram text,
  city text,
  notes text,
  unique (id, owner_id)
);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  description text,
  ad_count int,
  price numeric(12,2),
  is_active boolean not null default true,
  unique (id, owner_id)
);

-- Child rows reference (id, owner_id), so a row can never point at another owner's record.
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_id uuid not null,
  title text,
  package_id uuid,
  requirement text,
  ad_types text[],
  platforms text[],
  ad_count int,
  ad_duration text,
  stage public.project_stage not null default 'inquiry',
  refusal_reason text,
  inquiry_on date default public.local_today(),
  deal_locked_on date,
  follow_up_on date,
  shoot_on date,
  delivery_due_on date,
  delivered_on date,
  product_status public.product_status not null default 'not_needed',
  product_expected_on date,
  product_received_on date,
  product_returned_on date,
  ads_delivered int not null default 0,
  total_price numeric(12,2),
  discount numeric(12,2) default 0,
  notes text,
  unique (id, owner_id),
  foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete cascade,
  foreign key (package_id, owner_id) references public.packages (id, owner_id) on delete set null (package_id)
);

create table public.scripts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id uuid not null,
  version int not null,
  body text,
  file_path text,
  file_name text,
  sent_on date,
  notes text,
  unique (project_id, version),
  foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade
);

create function public.set_script_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.version is null then
    select coalesce(max(s.version), 0) + 1 into new.version
    from public.scripts s where s.project_id = new.project_id;
  end if;
  return new;
end $$;

create trigger scripts_version before insert on public.scripts
for each row execute function public.set_script_version();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id uuid not null,
  amount numeric(12,2) not null,
  paid_on date default public.local_today(),
  kind public.payment_kind,
  method public.payment_method,
  reference text,
  notes text,
  foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade
);

create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id uuid not null,
  requested_on date default public.local_today(),
  details text,
  done_on date,
  foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade
);

create table public.app_settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  follow_up_after_days int not null default 3,
  last_backup_at timestamptz,
  business_name text default 'Bkodyssey',
  report_footer text,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark'))
);

do $$
declare t text;
begin
  foreach t in array array['clients','packages','projects','scripts','payments','revisions','app_settings'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
  end loop;
end $$;

create view public.project_overview with (security_invoker = true) as
select
  p.*,
  c.name as client_name,
  c.business_name as client_business_name,
  money.net_price,
  money.paid_total,
  money.net_price - money.paid_total as balance,
  case
    when p.total_price is null then 'no_price'
    when money.paid_total >= money.net_price then 'paid'
    when money.paid_total <= 0 then 'unpaid'
    else 'advance_paid'
  end as payment_status,
  p.ads_delivered::numeric / nullif(p.ad_count, 0) as delivery_progress,
  (select count(*) from public.revisions r where r.project_id = p.id and r.done_on is null)::int as open_revisions,
  p.stage not in ('completed', 'refused', 'cancelled') as is_active
from public.projects p
join public.clients c on c.id = p.client_id
cross join lateral (
  select
    p.total_price - coalesce(p.discount, 0) as net_price,
    coalesce((select sum(pm.amount) from public.payments pm where pm.project_id = p.id), 0) as paid_total
) money;

create index projects_client_id_idx on public.projects (client_id);
create index projects_stage_idx on public.projects (stage);
create index projects_delivery_due_on_idx on public.projects (delivery_due_on);
create index payments_project_id_idx on public.payments (project_id);
create index payments_paid_on_idx on public.payments (paid_on);
create index scripts_project_id_idx on public.scripts (project_id);
create index revisions_project_id_idx on public.revisions (project_id);
create index clients_search_idx on public.clients
  using gin (name extensions.gin_trgm_ops, business_name extensions.gin_trgm_ops, phone extensions.gin_trgm_ops);

-- ===== 20261217000002_rls.sql =====

-- Row Level Security (docs/PLAN.md section 3). This is the app's only security layer.

do $$
declare t text;
begin
  foreach t in array array['clients','packages','projects','scripts','payments','revisions','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end $$;

revoke all on public.project_overview from anon;
grant select on public.project_overview to authenticated;

-- ===== 20261217000003_storage.sql =====

-- Private bucket for script files. Object path: <owner_id>/<project_id>/<file>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'scripts', 'scripts', false, 26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'
  ]
)
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy scripts_files_select_own on storage.objects for select to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_update_own on storage.objects for update to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_delete_own on storage.objects for delete to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== 20261217000004_function_grants.sql =====

-- Helper functions are not callable without a session (stage 1 review, fix 5).
-- Trigger functions need no grant: execute is only checked when a trigger is created.
revoke execute on function public.local_today() from public, anon;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_script_version() from public, anon, authenticated;

-- local_today() is a column default, so whoever inserts must be able to run it.
grant execute on function public.local_today() to authenticated;

-- ===== 20261217000005_overviews.sql =====

-- Stage 2: is_billable, client_overview and search support.

-- Digits of the phone without the +92 or leading 0, so any way of typing a number finds it.
alter table public.clients add column phone_search text generated always as (
  regexp_replace(
    case
      when phone ~ '^\s*\+\s*92' then substr(regexp_replace(phone, '\D', '', 'g'), 3)
      when regexp_replace(phone, '\D', '', 'g') ~ '^0092' then substr(regexp_replace(phone, '\D', '', 'g'), 5)
      when regexp_replace(phone, '\D', '', 'g') ~ '^92\d{10}$' then substr(regexp_replace(phone, '\D', '', 'g'), 3)
      else regexp_replace(phone, '\D', '', 'g')
    end,
    '^0', '')
) stored;

drop index public.clients_search_idx;
create index clients_search_idx on public.clients
  using gin (name extensions.gin_trgm_ops, business_name extensions.gin_trgm_ops, phone_search extensions.gin_trgm_ops);
create index clients_phone_search_idx on public.clients (owner_id, phone_search);

-- Same view as stage 1 with one column added at the end.
create or replace view public.project_overview with (security_invoker = true) as
select
  p.*,
  c.name as client_name,
  c.business_name as client_business_name,
  money.net_price,
  money.paid_total,
  money.net_price - money.paid_total as balance,
  case
    when p.total_price is null then 'no_price'
    when money.paid_total >= money.net_price then 'paid'
    when money.paid_total <= 0 then 'unpaid'
    else 'advance_paid'
  end as payment_status,
  p.ads_delivered::numeric / nullif(p.ad_count, 0) as delivery_progress,
  (select count(*) from public.revisions r where r.project_id = p.id and r.done_on is null)::int as open_revisions,
  p.stage not in ('completed', 'refused', 'cancelled') as is_active,
  -- Listed one by one: refused and cancelled sort after completed in the enum.
  p.stage in ('accepted', 'in_production', 'delivered', 'revisions', 'completed') as is_billable
from public.projects p
join public.clients c on c.id = p.client_id
cross join lateral (
  select
    p.total_price - coalesce(p.discount, 0) as net_price,
    coalesce((select sum(pm.amount) from public.payments pm where pm.project_id = p.id), 0) as paid_total
) money;

create view public.client_overview with (security_invoker = true) as
select
  c.*,
  s.active_projects,
  s.total_projects,
  s.balance_due,
  greatest(c.updated_at, s.projects_updated_at) as last_activity_at,
  s.total_projects > 0 and s.refused_projects = s.total_projects as all_refused
from public.clients c
cross join lateral (
  select
    count(*) filter (where o.is_active)::int as active_projects,
    count(*)::int as total_projects,
    coalesce(sum(o.balance) filter (where o.is_billable and o.balance > 0), 0) as balance_due,
    max(o.updated_at) as projects_updated_at,
    count(*) filter (where o.stage in ('refused', 'cancelled'))::int as refused_projects
  from public.project_overview o
  where o.client_id = c.id
) s;

revoke all on public.client_overview from anon;
revoke all on public.client_overview from authenticated;
grant select on public.client_overview to authenticated;

-- ===== 20261217000006_project_ads.sql =====

-- Stage 2.5: each ad can have its own duration and price (PLAN.md section 4).

alter table public.projects
  add column ads_uniform boolean not null default true,
  add column ad_duration_sec int,
  add column ad_unit_price numeric(12,2);

-- Fill the new duration from the old free text where it is clear: 30, 30s, 30 sec, 1m, 1 min, 1:30, 1 min 30 sec.
-- updated_at is left alone, so clients don't all jump to "active today".
alter table public.projects disable trigger projects_updated_at;
update public.projects p set ad_duration_sec =
  case
    when d ~ '^\d{1,5}\s*(s|sec|secs|second|seconds)?$' then (regexp_match(d, '^\d+'))[1]::int
    when d ~ '^\d{1,3}\s*(m|min|mins|minute|minutes)$' then (regexp_match(d, '^\d+'))[1]::int * 60
    when d ~ '^\d{1,3}:[0-5]\d$' then split_part(d, ':', 1)::int * 60 + split_part(d, ':', 2)::int
    when d ~ '^\d{1,3}\s*(m|min|mins)\s*\d{1,2}\s*(s|sec|secs)?$' then
      (regexp_match(d, '^(\d+)'))[1]::int * 60 + (regexp_match(d, '^\d+\s*[a-z]+\s*(\d+)'))[1]::int
  end
from (select id, lower(btrim(ad_duration)) as d from public.projects) parsed
where parsed.id = p.id;
alter table public.projects enable trigger projects_updated_at;

create table public.project_ads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id uuid not null,
  position int,
  title text,
  ad_type text,
  platform text,
  duration_sec int,
  price numeric(12,2),
  delivered_on date,
  notes text,
  foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade
);
create index project_ads_project_id_idx on public.project_ads (project_id);
create trigger project_ads_updated_at before update on public.project_ads
for each row execute function public.set_updated_at();

alter table public.project_ads enable row level security;
revoke all on public.project_ads from anon;
grant select, insert, update, delete on public.project_ads to authenticated;
create policy project_ads_select_own on public.project_ads for select to authenticated using (owner_id = (select auth.uid()));
create policy project_ads_insert_own on public.project_ads for insert to authenticated with check (owner_id = (select auth.uid()));
create policy project_ads_update_own on public.project_ads for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy project_ads_delete_own on public.project_ads for delete to authenticated using (owner_id = (select auth.uid()));

-- While a project is itemized, its count, delivered count and total follow the rows.
create function public.sync_project_ads() returns trigger
language plpgsql set search_path = '' as $$
declare
  changed uuid := case when tg_op = 'DELETE' then old.project_id else new.project_id end;
begin
  update public.projects p set
    ad_count = totals.n,
    ads_delivered = totals.delivered,
    total_price = totals.price
  from (
    select count(*)::int as n, count(a.delivered_on)::int as delivered, sum(a.price) as price
    from public.project_ads a where a.project_id = changed
  ) totals
  where p.id = changed and not p.ads_uniform;
  return null;
end $$;
revoke execute on function public.sync_project_ads() from public, anon, authenticated;

create trigger project_ads_sync after insert or update or delete on public.project_ads
for each row execute function public.sync_project_ads();

-- Switches between "same for every ad" and one row per ad, in one transaction.
create function public.set_ads_mode(p_project uuid, p_uniform boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  p public.projects;
  n int;
  delivered int;
  share numeric(12,2);
  keep_unit boolean;
begin
  select * into p from public.projects where id = p_project for update;
  if not found then
    raise exception 'Project not found';
  end if;
  if p.ads_uniform = p_uniform then
    return;
  end if;

  if p_uniform then
    update public.projects set
      ads_uniform = true,
      ad_duration_sec = same.duration,
      ad_unit_price = same.price
    from (
      -- A value survives only if every row has it and all agree.
      select
        case when count(a.duration_sec) = count(*) and min(a.duration_sec) = max(a.duration_sec) then min(a.duration_sec) end as duration,
        case when count(a.price) = count(*) and min(a.price) = max(a.price) then min(a.price) end as price
      from public.project_ads a where a.project_id = p_project
    ) same
    where id = p_project;
    -- The project is uniform now, so deleting rows leaves its count and total alone.
    delete from public.project_ads where project_id = p_project;
    return;
  end if;

  n := greatest(coalesce(p.ad_count, 1), 1);
  delivered := least(greatest(p.ads_delivered, 0), n);
  -- The price per ad is used only if it adds up to the total; otherwise the total is split.
  keep_unit := p.ad_unit_price is not null and (p.total_price is null or p.ad_unit_price * n = p.total_price);
  share := case when keep_unit then p.ad_unit_price else round(p.total_price / n, 2) end;
  -- Stray rows from before would be counted twice.
  delete from public.project_ads where project_id = p_project;
  update public.projects set ads_uniform = false where id = p_project;
  insert into public.project_ads (owner_id, project_id, position, title, ad_type, duration_sec, price, delivered_on)
  select
    p.owner_id, p.id, i, 'Ad ' || i, p.ad_types[1], p.ad_duration_sec,
    -- The last ad takes the rounding difference, so the total is unchanged.
    case when i = n and not keep_unit then p.total_price - share * (n - 1) else share end,
    -- Ads already counted as delivered stay delivered.
    case when i <= delivered then coalesce(p.delivered_on, public.local_today()) end
  from generate_series(1, n) as i;
end $$;
revoke execute on function public.set_ads_mode(uuid, boolean) from public, anon;
grant execute on function public.set_ads_mode(uuid, boolean) to authenticated;

-- project_overview selects p.*, so new columns mean both views are built again.
drop view public.client_overview;
drop view public.project_overview;

create view public.project_overview with (security_invoker = true) as
select
  p.*,
  c.name as client_name,
  c.business_name as client_business_name,
  money.net_price,
  money.paid_total,
  money.net_price - money.paid_total as balance,
  case
    when p.total_price is null then 'no_price'
    when money.paid_total >= money.net_price then 'paid'
    when money.paid_total <= 0 then 'unpaid'
    else 'advance_paid'
  end as payment_status,
  p.ads_delivered::numeric / nullif(p.ad_count, 0) as delivery_progress,
  (select count(*) from public.revisions r where r.project_id = p.id and r.done_on is null)::int as open_revisions,
  p.stage not in ('completed', 'refused', 'cancelled') as is_active,
  -- Listed one by one: refused and cancelled sort after completed in the enum.
  p.stage in ('accepted', 'in_production', 'delivered', 'revisions', 'completed') as is_billable
from public.projects p
join public.clients c on c.id = p.client_id
cross join lateral (
  select
    p.total_price - coalesce(p.discount, 0) as net_price,
    coalesce((select sum(pm.amount) from public.payments pm where pm.project_id = p.id), 0) as paid_total
) money;

create view public.client_overview with (security_invoker = true) as
select
  c.*,
  s.active_projects,
  s.total_projects,
  s.balance_due,
  greatest(c.updated_at, s.projects_updated_at) as last_activity_at,
  s.total_projects > 0 and s.refused_projects = s.total_projects as all_refused
from public.clients c
cross join lateral (
  select
    count(*) filter (where o.is_active)::int as active_projects,
    count(*)::int as total_projects,
    coalesce(sum(o.balance) filter (where o.is_billable and o.balance > 0), 0) as balance_due,
    max(o.updated_at) as projects_updated_at,
    count(*) filter (where o.stage in ('refused', 'cancelled'))::int as refused_projects
  from public.project_overview o
  where o.client_id = c.id
) s;

revoke all on public.project_overview from anon, authenticated;
revoke all on public.client_overview from anon, authenticated;
grant select on public.project_overview to authenticated;
grant select on public.client_overview to authenticated;

-- ===== 20261217000007_reminders_metrics.sql =====

-- Stage 3: reminders, metrics and an all-or-nothing save for per-ad rows.

-- ---- refused_on, for the refusal count
alter table public.projects add column refused_on date;

create function public.set_refused_on() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.stage = 'refused' then
    if tg_op = 'INSERT' or old.stage <> 'refused' then
      new.refused_on := coalesce(new.refused_on, public.local_today());
    end if;
  else
    new.refused_on := null;
  end if;
  return new;
end $$;
revoke execute on function public.set_refused_on() from public, anon, authenticated;

-- updated_at is left alone, so clients don't all jump to "active today".
alter table public.projects disable trigger projects_updated_at;
update public.projects set refused_on = updated_at::date where stage = 'refused';
alter table public.projects enable trigger projects_updated_at;

create trigger projects_refused_on before insert or update on public.projects
for each row execute function public.set_refused_on();

-- ---- views that select p.* are built again, so they include the new column
drop view public.client_overview;
drop view public.project_overview;

create view public.project_overview with (security_invoker = true) as
select
  p.*,
  c.name as client_name,
  c.business_name as client_business_name,
  money.net_price,
  money.paid_total,
  money.net_price - money.paid_total as balance,
  case
    when p.total_price is null then 'no_price'
    when money.paid_total >= money.net_price then 'paid'
    when money.paid_total <= 0 then 'unpaid'
    else 'advance_paid'
  end as payment_status,
  p.ads_delivered::numeric / nullif(p.ad_count, 0) as delivery_progress,
  (select count(*) from public.revisions r where r.project_id = p.id and r.done_on is null)::int as open_revisions,
  p.stage not in ('completed', 'refused', 'cancelled') as is_active,
  -- Listed one by one: refused and cancelled sort after completed in the enum.
  p.stage in ('accepted', 'in_production', 'delivered', 'revisions', 'completed') as is_billable
from public.projects p
join public.clients c on c.id = p.client_id
cross join lateral (
  select
    p.total_price - coalesce(p.discount, 0) as net_price,
    coalesce((select sum(pm.amount) from public.payments pm where pm.project_id = p.id), 0) as paid_total
) money;

create view public.client_overview with (security_invoker = true) as
select
  c.*,
  s.active_projects,
  s.total_projects,
  s.balance_due,
  greatest(c.updated_at, s.projects_updated_at) as last_activity_at,
  s.total_projects > 0 and s.refused_projects = s.total_projects as all_refused
from public.clients c
cross join lateral (
  select
    count(*) filter (where o.is_active)::int as active_projects,
    count(*)::int as total_projects,
    coalesce(sum(o.balance) filter (where o.is_billable and o.balance > 0), 0) as balance_due,
    max(o.updated_at) as projects_updated_at,
    count(*) filter (where o.stage in ('refused', 'cancelled'))::int as refused_projects
  from public.project_overview o
  where o.client_id = c.id
) s;

revoke all on public.project_overview from anon, authenticated;
revoke all on public.client_overview from anon, authenticated;
grant select on public.project_overview to authenticated;
grant select on public.client_overview to authenticated;

-- ---- what reminders need beyond project_overview
create view public.project_reminder_facts with (security_invoker = true) as
select
  p.id as project_id,
  (select max(s.sent_on) from public.scripts s where s.project_id = p.id) as last_script_sent_on,
  r.open_revisions,
  r.oldest_open_revision_on,
  r.oldest_open_revision_details
from public.projects p
cross join lateral (
  select
    count(*)::int as open_revisions,
    min(v.requested_on) as oldest_open_revision_on,
    (array_agg(v.details order by v.requested_on nulls last, v.created_at))[1] as oldest_open_revision_details
  from public.revisions v
  where v.project_id = p.id and v.done_on is null
) r;
revoke all on public.project_reminder_facts from anon, authenticated;
grant select on public.project_reminder_facts to authenticated;

-- ---- "Mark done" on a delivery
create function public.mark_project_delivered(p_project uuid, p_all_ads boolean, p_set_stage boolean)
returns public.projects
language plpgsql security invoker set search_path = '' as $$
declare
  p public.projects;
begin
  select * into p from public.projects where id = p_project for update;
  if not found then
    raise exception 'Project not found';
  end if;

  update public.projects set
    delivered_on = coalesce(delivered_on, public.local_today()),
    ads_delivered = case when p_all_ads and ads_uniform then coalesce(ad_count, ads_delivered) else ads_delivered end,
    stage = case
      when p_set_stage and stage in ('inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production') then 'delivered'
      else stage
    end
  where id = p_project;

  -- The trigger on the rows updates the project's delivered count.
  if p_all_ads and not p.ads_uniform then
    update public.project_ads set delivered_on = public.local_today() where project_id = p_project and delivered_on is null;
  end if;

  select * into p from public.projects where id = p_project;
  return p;
end $$;
revoke execute on function public.mark_project_delivered(uuid, boolean, boolean) from public, anon;
grant execute on function public.mark_project_delivered(uuid, boolean, boolean) to authenticated;

-- ---- every metric in PLAN.md section 5, calculated only here
create function public.period_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  result jsonb;
begin
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'The start date must not be after the end date';
  end if;

  select jsonb_build_object(
    'inquiries', count(*) filter (where p.inquiry_on between p_from and p_to),
    'accepted', count(*) filter (where p.deal_locked_on between p_from and p_to),
    'refused', count(*) filter (where p.refused_on between p_from and p_to),
    'delivered', count(*) filter (where p.delivered_on between p_from and p_to),
    'delivered_on_time', count(*) filter (where p.delivered_on between p_from and p_to and p.delivered_on <= p.delivery_due_on),
    'delivered_late', count(*) filter (where p.delivered_on between p_from and p_to and p.delivered_on > p.delivery_due_on),
    'delivered_no_due', count(*) filter (where p.delivered_on between p_from and p_to and p.delivery_due_on is null),
    'outstanding_now', coalesce(sum(p.balance) filter (where p.is_billable and p.balance > 0), 0),
    'active_now', count(*) filter (where p.is_active)
  ) into result
  from public.project_overview p;

  return result || jsonb_build_object(
    'scripts_sent', (select count(*) from public.scripts s where s.sent_on between p_from and p_to),
    'collected', (select coalesce(sum(pm.amount), 0) from public.payments pm where pm.paid_on between p_from and p_to),
    -- A share from 0 to 1; null when nothing was accepted or refused.
    'conversion', round((result->>'accepted')::numeric / nullif((result->>'accepted')::int + (result->>'refused')::int, 0), 4)
  );
end $$;
revoke execute on function public.period_summary(date, date) from public, anon;
grant execute on function public.period_summary(date, date) to authenticated;

-- ---- per-ad rows are saved all at once (stage 2.5 review)
create function public.save_project_ads(p_project uuid, p_rows jsonb) returns setof public.project_ads
language plpgsql security invoker set search_path = '' as $$
declare
  uniform boolean;
  owner uuid;
  ids uuid[];
begin
  select p.ads_uniform, p.owner_id into uniform, owner from public.projects p where p.id = p_project for update;
  if not found then
    raise exception 'Project not found';
  end if;
  if uniform then
    raise exception 'This project does not price each ad separately';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'The ads must be a list';
  end if;

  select coalesce(array_agg((e->>'id')::uuid), '{}') into ids
  from jsonb_array_elements(p_rows) e where e->>'id' is not null;
  if exists (select 1 from unnest(ids) i group by i having count(*) > 1) then
    raise exception 'The same ad is listed twice';
  end if;
  -- Unknown ids and other projects' rows look the same: not one of this project's ads.
  if exists (select 1 from unnest(ids) i where not exists (select 1 from public.project_ads a where a.id = i and a.project_id = p_project)) then
    raise exception 'Unknown ad for this project';
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) e where (e->>'price')::numeric < 0 or (e->>'duration_sec')::int < 0) then
    raise exception 'Price and duration must not be negative';
  end if;

  delete from public.project_ads a where a.project_id = p_project and not (a.id = any (ids));

  update public.project_ads a set
    position = src.position,
    title = src.title,
    ad_type = src.ad_type,
    platform = src.platform,
    duration_sec = src.duration_sec,
    price = src.price,
    delivered_on = src.delivered_on,
    notes = src.notes
  from (
    select (e.value->>'id')::uuid as id, e.ordinality::int as position, r.*
    from jsonb_array_elements(p_rows) with ordinality e,
      lateral jsonb_to_record(e.value) as r(title text, ad_type text, platform text, duration_sec int, price numeric, delivered_on date, notes text)
  ) src
  where a.id = src.id;

  insert into public.project_ads (owner_id, project_id, position, title, ad_type, platform, duration_sec, price, delivered_on, notes)
  select owner, p_project, e.ordinality::int, r.title, r.ad_type, r.platform, r.duration_sec, r.price, r.delivered_on, r.notes
  from jsonb_array_elements(p_rows) with ordinality e,
    lateral jsonb_to_record(e.value) as r(title text, ad_type text, platform text, duration_sec int, price numeric, delivered_on date, notes text)
  where e.value->>'id' is null;

  return query select * from public.project_ads a where a.project_id = p_project order by a.position;
end $$;
revoke execute on function public.save_project_ads(uuid, jsonb) from public, anon;
grant execute on function public.save_project_ads(uuid, jsonb) to authenticated;

-- ===== 20261217000008_invoices.sql =====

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
