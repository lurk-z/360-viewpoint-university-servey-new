begin;

-- Storage is inspected only. This report never changes ownership, files or Auth accounts.
create or replace function public.inspect_cms_account_storage(p_actor_id uuid, p_user_id uuid, p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.admin_profiles where user_id = p_actor_id and role = 'admin') then return null; end if;
  if not exists (select 1 from public.admin_access_requests where user_id = p_user_id)
    and not exists (select 1 from public.admin_profiles where user_id = p_user_id and role = 'admin') then return null; end if;
  if p_page is null or p_page < 0 or p_page > 10000 then return null; end if;

  with owned as materialized (
    select id, bucket_id as bucket, name as path from storage.objects
    where owner_id = p_user_id::text or owner = p_user_id
  ), page as (
    select * from owned order by bucket, path, id offset p_page * 25 limit 25
  ), owned_buckets as materialized (
    select id from storage.buckets where owner_id = p_user_id::text or owner = p_user_id
  )
  select jsonb_build_object(
    'totalFiles', (select count(*) from owned),
    'totalBuckets', (select count(*) from owned_buckets),
    'files', coalesce((select jsonb_agg(to_jsonb(page) order by bucket, path, id) from page), '[]'::jsonb),
    'buckets', coalesce((select jsonb_agg(id order by id) from (select id from owned_buckets order by id limit 25) b), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function public.inspect_cms_account_storage(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.inspect_cms_account_storage(uuid, uuid, integer) to service_role;

insert into public.app_schema_versions(version, description)
values ('202612240003', 'Read-only report of Storage ownership blocking CMS account deletion')
on conflict (version) do update set description = excluded.description;

commit;
