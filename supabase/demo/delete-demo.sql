-- Removes the Bkodyssey demo data, and nothing else. Run it only when you want the demo gone.
-- Everything under a "(demo)" client goes with it, including anything you added there yourself.
-- One transaction: if anything fails, nothing is removed.

begin;

do $demo$
declare
  owner uuid;
  users int;
  used int;
  files int;
  removed jsonb;
begin
  select count(*) into users from auth.users;
  if users <> 1 then
    raise exception 'Expected exactly one user under Authentication, found %. Nothing was changed.', users;
  end if;
  select id into owner from auth.users;

  -- A real project on a demo package would silently lose it.
  select count(*) into used from public.projects
  where package_id::text like 'dededede-%' and client_id::text not like 'dededede-%';
  if used > 0 then
    raise exception '% of your own projects use a demo package. Choose another package on them first. Nothing was removed.', used;
  end if;

  -- Files attached to demo projects by hand would be left behind in Storage.
  select count(*) into files from public.scripts s join public.projects p on p.id = s.project_id
  where p.client_id::text like 'dededede-%' and s.file_path is not null;
  if files > 0 then
    raise exception '% script file(s) were attached to demo projects. Delete those scripts in the app first. Nothing was removed.', files;
  end if;

  with demo as (select id from public.projects where client_id::text like 'dededede-%')
  select jsonb_build_object(
    'clients', (select count(*) from public.clients where id::text like 'dededede-%'),
    'projects', (select count(*) from demo),
    'packages', (select count(*) from public.packages where id::text like 'dededede-%'),
    'ads', (select count(*) from public.project_ads where project_id in (select id from demo)),
    'scripts', (select count(*) from public.scripts where project_id in (select id from demo)),
    'payments', (select count(*) from public.payments where project_id in (select id from demo)),
    'revisions', (select count(*) from public.revisions where project_id in (select id from demo))
  ) into removed;

  -- Invoices outlive their client, so the demo ones go first (rows go with each invoice).
  if to_regclass('public.invoices') is not null then
    delete from public.invoices where client_id::text like 'dededede-%' and owner_id = owner;
  end if;

  -- Projects, ads, scripts, payments and revisions go with their client.
  delete from public.clients where id::text like 'dededede-%' and owner_id = owner;
  delete from public.packages where id::text like 'dededede-%' and owner_id = owner;

  perform set_config('demo.removed', removed::text, false);
end
$demo$;

commit;

-- What was removed, and proof that nothing of the demo is left.
select
  current_setting('demo.removed') as removed,
  (select count(*) from public.clients where id::text like 'dededede-%')
    + (select count(*) from public.packages where id::text like 'dededede-%')
    + (select count(*) from public.projects where client_id::text like 'dededede-%' or id::text like 'dededede-%') as demo_rows_left;
