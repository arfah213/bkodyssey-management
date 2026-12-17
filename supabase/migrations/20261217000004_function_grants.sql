-- Helper functions are not callable without a session (stage 1 review, fix 5).
-- Trigger functions need no grant: execute is only checked when a trigger is created.
revoke execute on function public.local_today() from public, anon;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_script_version() from public, anon, authenticated;

-- local_today() is a column default, so whoever inserts must be able to run it.
grant execute on function public.local_today() to authenticated;
