begin;

-- Keep project content and audit history when their author account is deleted.
do $$
declare
  link record;
begin
  for link in
    select tbl.relname as table_name, con.conname, col.attname as column_name
    from pg_catalog.pg_constraint con
    join pg_catalog.pg_class tbl on tbl.oid = con.conrelid
    join pg_catalog.pg_namespace ns on ns.oid = tbl.relnamespace
    join pg_catalog.pg_attribute col on col.attrelid = tbl.oid and col.attnum = con.conkey[1]
    where ns.nspname = 'public' and con.contype = 'f' and con.confrelid = 'auth.users'::regclass
      and cardinality(con.conkey) = 1 and con.confdeltype = 'a' and not col.attnotnull
      and (tbl.relname, col.attname) in (
        ('faculties', 'created_by'), ('faculties', 'updated_by'), ('programs', 'created_by'), ('programs', 'updated_by'),
        ('activities', 'created_by'), ('activities', 'updated_by'), ('hotspot_contents', 'created_by'), ('hotspot_contents', 'updated_by'),
        ('content_revisions', 'created_by'), ('admin_audit_logs', 'actor_id'), ('tour_projects', 'created_by'),
        ('tour_projects', 'updated_by'), ('tour_revisions', 'created_by'), ('tour_assets', 'created_by')
      )
  loop
    execute format('alter table public.%I drop constraint %I, add constraint %I foreign key (%I) references auth.users(id) on delete set null',
      link.table_name, link.conname, link.conname, link.column_name);
  end loop;
end $$;

alter table public.admin_access_requests drop constraint if exists admin_access_requests_status_check;
alter table public.admin_access_requests add constraint admin_access_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'revoked'));

-- Approval and lifecycle operations share one transaction lock; no role change can race a deletion.
create or replace function public.decide_admin_access_request(p_actor_id uuid, p_user_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  application public.admin_access_requests%rowtype;
  decision text := case when p_approve then 'approved' else 'rejected' end;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  if p_approve is null or not exists (
    select 1 from public.admin_profiles where user_id = p_actor_id and role = 'admin'
  ) then return 'forbidden'; end if;

  select * into application from public.admin_access_requests where user_id = p_user_id for update;
  if not found or application.status <> 'pending' then return 'not-pending'; end if;

  if p_approve then
    if not exists (
      select 1 from auth.users where id = p_user_id and email_confirmed_at is not null and lower(email) = application.email
    ) then return 'unverified'; end if;
    insert into public.admin_profiles(user_id, display_name, role) values (p_user_id, application.display_name, 'admin')
      on conflict (user_id) do nothing;
  end if;

  update public.admin_access_requests set status = decision, decided_by = p_actor_id, decided_at = now()
    where user_id = p_user_id;
  insert into public.admin_audit_logs(actor_id, action, entity_kind, entity_id)
    values (p_actor_id, case when p_approve then 'approve-admin-access' else 'reject-admin-access' end,
      'admin_access_request', p_user_id::text);
  return decision;
end $$;

create or replace function public.manage_cms_account(p_actor_id uuid, p_user_id uuid, p_operation text, p_confirm_email text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target auth.users%rowtype;
  application public.admin_access_requests%rowtype;
  admin_name text;
  audit_action text;
  result text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  if not exists (select 1 from public.admin_profiles where user_id = p_actor_id and role = 'admin') then return 'forbidden'; end if;
  if p_actor_id = p_user_id then return 'self'; end if;

  select * into target from auth.users where id = p_user_id for update;
  if not found then return 'not-found'; end if;
  select * into application from public.admin_access_requests where user_id = p_user_id for update;
  select display_name into admin_name from public.admin_profiles where user_id = p_user_id and role = 'admin';

  if p_operation = 'revoke' then
    if admin_name is null then return 'not-admin'; end if;
    if not exists (
      select 1 from public.admin_profiles p join auth.users u on u.id = p.user_id
      where p.role = 'admin' and p.user_id <> p_user_id and u.email_confirmed_at is not null
        and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    ) then return 'last-admin'; end if;
    if target.email is null or char_length(target.email) not between 3 and 254 then return 'missing-email'; end if;
    insert into public.admin_access_requests(user_id, email, display_name, status, decided_by, decided_at)
      values (p_user_id, lower(target.email), left(coalesce(nullif(btrim(admin_name), ''), 'Admin'), 100), 'revoked', p_actor_id, now())
    on conflict (user_id) do update set email = excluded.email, display_name = excluded.display_name,
      status = excluded.status, decided_by = excluded.decided_by, decided_at = excluded.decided_at;
    delete from public.admin_profiles where user_id = p_user_id and role = 'admin';
    audit_action := 'revoke-admin-access'; result := 'revoked';
  elsif p_operation = 'restore' then
    if application.status is distinct from 'revoked' or admin_name is not null then return 'not-revoked'; end if;
    if target.email_confirmed_at is null or lower(target.email) is distinct from application.email or target.deleted_at is not null
      or (target.banned_until is not null and target.banned_until > now()) then return 'unverified'; end if;
    insert into public.admin_profiles(user_id, display_name, role) values (p_user_id, application.display_name, 'admin');
    update public.admin_access_requests set status = 'approved', decided_by = p_actor_id, decided_at = now() where user_id = p_user_id;
    audit_action := 'restore-admin-access'; result := 'restored';
  elsif p_operation = 'delete' then
    if admin_name is not null then return 'revoke-first'; end if;
    if application.user_id is null then return 'not-managed'; end if;
    if target.email is null or lower(btrim(p_confirm_email)) is distinct from lower(target.email) then return 'email-mismatch'; end if;
    -- Never mutate storage.objects or delete actual files to make an account deletable.
    if exists (select 1 from storage.objects where owner_id = p_user_id::text or owner = p_user_id)
      or exists (select 1 from storage.buckets where owner_id = p_user_id::text or owner = p_user_id)
      then return 'owns-storage'; end if;
    -- Supabase supports deleting from auth.users. Keep the Auth deletion and its audit event atomic.
    delete from auth.users where id = p_user_id;
    audit_action := 'delete-cms-account'; result := 'deleted';
  else
    return 'invalid-operation';
  end if;

  insert into public.admin_audit_logs(actor_id, action, entity_kind, entity_id)
    values (p_actor_id, audit_action, 'cms_account', p_user_id::text);
  return result;
end $$;

revoke all on function public.decide_admin_access_request(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.manage_cms_account(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.decide_admin_access_request(uuid, uuid, boolean) to service_role;
grant execute on function public.manage_cms_account(uuid, uuid, text, text) to service_role;

insert into public.app_schema_versions(version, description)
values ('202612240002', 'Admin access revocation, restoration and account deletion')
on conflict (version) do update set description = excluded.description;

commit;
