-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-2.5.sql.
-- Runs in one transaction: if anything fails, nothing is applied.

begin;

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

commit;
