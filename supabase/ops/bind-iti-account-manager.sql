-- ITI Production setup: run in the verified Supabase SQL Editor only after testing on Staging.
-- This does not change Storage, other users, or the admin role of the selected account.
begin;

select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));

do $$
declare
  target_email constant text := 's6706021410401@email.kmutnb.ac.th';
  target_id uuid;
begin
  if not exists (select 1 from public.app_schema_versions where version = '202612240004') then
    raise exception 'Apply Migration 202612240004 first';
  end if;

  begin
    select u.id into strict target_id
    from auth.users u join public.admin_profiles p on p.user_id = u.id
    where pg_catalog.lower(u.email) = target_email and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= pg_catalog.now())
      and p.role = 'admin';
  exception
    when no_data_found or too_many_rows then
      raise exception 'Expected exactly one active, verified Admin account for the specified email';
  end;

  if exists (select 1 from cms_private.account_manager where user_id <> target_id) then
    raise exception 'Another manager is already configured; no change made';
  end if;

  insert into cms_private.account_manager(user_id) values (target_id) on conflict (singleton) do nothing;
  if not public.is_cms_account_manager(target_id) then
    raise exception 'Manager verification failed; no change made';
  end if;
end $$;

commit;

select public.is_cms_account_manager(u.id) as is_account_manager
from auth.users u
join cms_private.account_manager m on m.user_id = u.id
where pg_catalog.lower(u.email) = 's6706021410401@email.kmutnb.ac.th';
