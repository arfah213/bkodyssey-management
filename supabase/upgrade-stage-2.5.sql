-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-2.sql.
-- Runs in one transaction: if anything fails, nothing is applied.

begin;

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

commit;
