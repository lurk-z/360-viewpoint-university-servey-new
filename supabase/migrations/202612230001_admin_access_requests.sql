begin;

-- Only permissions are removed. Existing Supabase Auth users and Admin profiles stay intact.
delete from public.admin_profiles where role = 'editor';
alter table public.admin_profiles alter column role drop default;
alter table public.admin_profiles drop constraint if exists admin_profiles_admin_only;
alter table public.admin_profiles add constraint admin_profiles_admin_only check (role = 'admin');

create or replace function public.current_admin_role()
returns public.admin_role
language sql stable security definer set search_path = ''
as $$
  select role from public.admin_profiles where user_id = auth.uid() and role = 'admin';
$$;

-- Admin membership is written by the service workflow, not directly through the Data API.
drop policy if exists "admins insert profiles" on public.admin_profiles;
drop policy if exists "admins update profiles" on public.admin_profiles;
drop policy if exists "admins delete profiles" on public.admin_profiles;
revoke insert, update, delete on public.admin_profiles from public, anon, authenticated;

do $$
declare
  entity text;
begin
  foreach entity in array array['faculties', 'programs', 'activities', 'hotspot_contents'] loop
    execute format('alter policy %I on public.%I using (public.current_admin_role() = ''admin'')', 'staff read ' || entity, entity);
    execute format('alter policy %I on public.%I with check (public.current_admin_role() = ''admin'')', 'staff insert ' || entity, entity);
    execute format('alter policy %I on public.%I using (public.current_admin_role() = ''admin'') with check (public.current_admin_role() = ''admin'')', 'staff update ' || entity, entity);
  end loop;
end $$;

alter policy "staff read visit totals" on public.daily_visit_counts using (public.current_admin_role() = 'admin');
alter policy "staff read schema versions" on public.app_schema_versions using (public.current_admin_role() = 'admin');
alter policy "staff read content revisions" on public.content_revisions using (public.current_admin_role() = 'admin');
alter policy "staff read audit logs" on public.admin_audit_logs using (public.current_admin_role() = 'admin');
alter policy "staff read tour projects" on public.tour_projects using (public.current_admin_role() = 'admin');
alter policy "staff insert tour projects" on public.tour_projects with check (public.current_admin_role() = 'admin');
alter policy "staff update tour projects" on public.tour_projects using (public.current_admin_role() = 'admin') with check (public.current_admin_role() = 'admin');
alter policy "staff read tour revisions" on public.tour_revisions using (public.current_admin_role() = 'admin');
alter policy "staff read tour assets" on public.tour_assets using (public.current_admin_role() = 'admin');
alter policy "staff insert tour assets" on public.tour_assets with check (public.current_admin_role() = 'admin');
alter policy "staff upload content media" on storage.objects with check (bucket_id = 'content-media' and public.current_admin_role() = 'admin');
alter policy "staff update content media" on storage.objects
  using (bucket_id = 'content-media' and public.current_admin_role() = 'admin')
  with check (bucket_id = 'content-media' and public.current_admin_role() = 'admin');
alter policy "staff list content media" on storage.objects using (bucket_id = 'content-media' and public.current_admin_role() = 'admin');
alter policy "staff upload tour panoramas" on storage.objects with check (bucket_id = 'tour-panoramas' and public.current_admin_role() = 'admin');
alter policy "staff list tour panoramas" on storage.objects using (bucket_id = 'tour-panoramas' and public.current_admin_role() = 'admin');

create table if not exists public.admin_access_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null
);
create index if not exists admin_access_requests_status_idx on public.admin_access_requests(status, created_at);
alter table public.admin_access_requests enable row level security;
revoke all on public.admin_access_requests from public, anon, authenticated;
grant select on public.admin_access_requests to service_role;

create or replace function public.submit_admin_access_request(p_user_id uuid, p_display_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  current_email text;
  request_status text;
begin
  if exists (select 1 from public.admin_profiles where user_id = p_user_id and role = 'admin') then
    return 'approved';
  end if;
  select lower(email) into current_email from auth.users
    where id = p_user_id and email_confirmed_at is not null;
  if current_email is null or char_length(current_email) not between 3 and 254 then
    return 'unverified';
  end if;
  if p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 100 then
    return 'invalid-name';
  end if;

  insert into public.admin_access_requests(user_id, email, display_name)
  values (p_user_id, current_email, btrim(p_display_name))
  on conflict (user_id) do nothing;
  select status into request_status from public.admin_access_requests where user_id = p_user_id;
  return request_status;
end;
$$;

create or replace function public.decide_admin_access_request(p_actor_id uuid, p_user_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  application public.admin_access_requests%rowtype;
  decision text := case when p_approve then 'approved' else 'rejected' end;
begin
  if p_approve is null or not exists (
    select 1 from public.admin_profiles where user_id = p_actor_id and role = 'admin'
  ) then return 'forbidden'; end if;

  select * into application from public.admin_access_requests where user_id = p_user_id for update;
  if not found or application.status <> 'pending' then return 'not-pending'; end if;

  if p_approve then
    if not exists (
      select 1 from auth.users where id = p_user_id and email_confirmed_at is not null
        and lower(email) = application.email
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
end;
$$;

revoke all on function public.submit_admin_access_request(uuid, text) from public, anon, authenticated;
revoke all on function public.decide_admin_access_request(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.submit_admin_access_request(uuid, text) to service_role;
grant execute on function public.decide_admin_access_request(uuid, uuid, boolean) to service_role;

insert into public.app_schema_versions(version, description)
values ('202612230001', 'Verified Admin registration and manual approval')
on conflict (version) do update set description = excluded.description;

commit;
