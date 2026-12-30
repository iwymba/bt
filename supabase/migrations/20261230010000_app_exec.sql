-- Lets the app server run its queries through the Supabase API (HTTPS) using the
-- SECRET key, as an alternative to a direct DATABASE_URL connection.
-- Only the service_role (secret key) may call it; the publishable/anon key cannot.

create or replace function public.app_exec(q text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  result jsonb;
begin
  execute format('with t as (%s) select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from t', q)
    into result;
  return result;
end;
$$;

revoke all on function public.app_exec(text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.app_exec(text) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.app_exec(text) from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.app_exec(text) to service_role';
    execute 'grant select, insert, update, delete on public.users, public.clients, public.activities, public.inquiries, public.inquiry_updates, public.reminders to service_role';
    execute 'grant usage, select on all sequences in schema public to service_role';
  end if;
end $$;
