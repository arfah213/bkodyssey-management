-- Run ONCE in the Supabase SQL Editor on a project that already ran the stage 1 setup.sql.
-- Runs in one transaction: if anything fails, nothing is applied.

begin;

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

commit;
