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
