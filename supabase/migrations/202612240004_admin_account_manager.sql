begin;

-- Empty by default: only an operator with SQL access may bind the singleton to a verified Auth UUID.
create schema if not exists cms_private;
revoke all on schema cms_private from public, anon, authenticated;
create table if not exists cms_private.account_manager (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references public.admin_profiles(user_id) on delete restrict
);
revoke all on cms_private.account_manager from public, anon, authenticated, service_role;

create or replace function public.is_cms_account_manager(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from cms_private.account_manager m
    join public.admin_profiles p on p.user_id = m.user_id
    join auth.users u on u.id = m.user_id
    where m.user_id = p_user_id and p.role = 'admin' and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  );
$$;
revoke all on function public.is_cms_account_manager(uuid) from public, anon, authenticated;
grant execute on function public.is_cms_account_manager(uuid) to service_role;

-- Move the existing implementations to a private schema. Keep the account/history/storage guards intact.
do $$
begin
  if to_regprocedure('cms_private.decide_admin_access_request(uuid,uuid,boolean)') is null then
    alter function public.decide_admin_access_request(uuid,uuid,boolean) set schema cms_private;
  end if;
  if to_regprocedure('cms_private.manage_cms_account(uuid,uuid,text,text)') is null then
    alter function public.manage_cms_account(uuid,uuid,text,text) set schema cms_private;
  end if;
end $$;
revoke all on function cms_private.decide_admin_access_request(uuid,uuid,boolean) from public, anon, authenticated, service_role;
revoke all on function cms_private.manage_cms_account(uuid,uuid,text,text) from public, anon, authenticated, service_role;

create or replace function public.decide_admin_access_request(p_actor_id uuid, p_user_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  if not public.is_cms_account_manager(p_actor_id) then return 'forbidden'; end if;
  return cms_private.decide_admin_access_request(p_actor_id, p_user_id, p_approve);
end $$;

create or replace function public.manage_cms_account(p_actor_id uuid, p_user_id uuid, p_operation text, p_confirm_email text default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  if not public.is_cms_account_manager(p_actor_id) then return 'forbidden'; end if;
  if p_actor_id = p_user_id then return 'self'; end if;
  return cms_private.manage_cms_account(p_actor_id, p_user_id, p_operation, p_confirm_email);
end $$;
revoke all on function public.decide_admin_access_request(uuid,uuid,boolean) from public, anon, authenticated;
revoke all on function public.manage_cms_account(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.decide_admin_access_request(uuid,uuid,boolean) to service_role;
grant execute on function public.manage_cms_account(uuid,uuid,text,text) to service_role;

-- Empty by default. SQL operators can allow one exact Panorama path at a time for a maintenance window.
create table if not exists cms_private.panorama_handover (
  path text primary key,
  manager_id uuid not null references cms_private.account_manager(user_id) on delete cascade,
  expires_at timestamptz not null check (expires_at <= now() + interval '1 hour')
);
revoke all on cms_private.panorama_handover from public, anon, authenticated, service_role;

create or replace function public.can_replace_cms_handover_panorama(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_cms_account_manager(auth.uid()) and exists (
    select 1 from cms_private.panorama_handover a
    where a.path = p_path and a.manager_id = auth.uid() and a.expires_at > now()
  );
$$;
revoke all on function public.can_replace_cms_handover_panorama(text) from public, anon, authenticated;
grant execute on function public.can_replace_cms_handover_panorama(text) to authenticated;
drop policy if exists "manager replace one handover panorama" on storage.objects;
create policy "manager replace one handover panorama" on storage.objects for update to authenticated
  using (bucket_id = 'tour-panoramas' and public.can_replace_cms_handover_panorama(name))
  with check (bucket_id = 'tour-panoramas' and owner_id = auth.uid()::text and public.can_replace_cms_handover_panorama(name));

create or replace function public.read_cms_handover_object(p_actor_id uuid, p_bucket text, p_path text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  item jsonb;
  bucket_info jsonb;
  names jsonb;
begin
  if not public.is_cms_account_manager(p_actor_id) or p_bucket not in ('content-media', 'tour-panoramas') then
    return null;
  end if;
  select to_jsonb(b) into bucket_info from storage.buckets b where b.id = p_bucket;
  if bucket_info is null or coalesce(upper(bucket_info->>'versioning_status'), upper(bucket_info->>'versioning_state'), upper(bucket_info->>'versioning'), 'DISABLED') <> 'DISABLED' then return null; end if;
  if (select count(*) from storage.objects where bucket_id = p_bucket and name = p_path) <> 1 then return null; end if;
  select to_jsonb(o) into item from storage.objects o where o.bucket_id = p_bucket and o.name = p_path;
  if item->>'archived_at' is not null or coalesce((item->>'is_delete_marker')::boolean, false)
    or coalesce((item->>'is_versioned')::boolean, false) then return null; end if;
  if p_bucket = 'content-media' then
    if to_regclass('public.content_media_names') is null then return null; end if;
    select jsonb_build_object('original', n.original_file_name, 'display', n.display_name, 'path', n.storage_path)
      into names from public.content_media_names n where n.object_id = (item->>'id')::uuid;
  else
    select jsonb_build_object('name', a.file_name, 'url', a.public_url, 'checksum', a.checksum, 'id', a.id)
      into names from public.tour_assets a where a.storage_path = p_path;
  end if;
  return jsonb_build_object('id', item->>'id', 'ownerId', item->>'owner_id', 'legacyOwner', item->>'owner',
    'version', item->>'version', 'metadata', item->'metadata', 'userMetadata', item->'user_metadata', 'names', names);
end $$;
revoke all on function public.read_cms_handover_object(uuid,text,text) from public, anon, authenticated;
grant execute on function public.read_cms_handover_object(uuid,text,text) to service_role;

insert into public.app_schema_versions(version, description)
values ('202612240004', 'Single verified account manager and scoped Panorama handover')
on conflict (version) do update set description = excluded.description;

notify pgrst, 'reload schema';
commit;
