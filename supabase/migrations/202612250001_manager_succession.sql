begin;

create table if not exists cms_private.manager_handover (
  singleton boolean primary key default true check (singleton),
  id uuid not null default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  recipient_email text not null,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (sender_id <> recipient_id)
);
revoke all on cms_private.manager_handover from public, anon, authenticated, service_role;

-- Revocation invalidates an offer permanently, even if the same Admin is restored later.
create or replace function cms_private.remove_revoked_manager_handover()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from cms_private.manager_handover where sender_id = old.user_id or recipient_id = old.user_id;
  return old;
end $$;
revoke all on function cms_private.remove_revoked_manager_handover() from public, anon, authenticated, service_role;
drop trigger if exists remove_revoked_manager_handover on public.admin_profiles;
create trigger remove_revoked_manager_handover after delete on public.admin_profiles
for each row execute function cms_private.remove_revoked_manager_handover();

create or replace function cms_private.active_admin_email(p_user_id uuid)
returns text language sql stable set search_path = '' as $$
  select lower(u.email) from auth.users u join public.admin_profiles p on p.user_id = u.id
  where u.id = p_user_id and p.role = 'admin' and u.email_confirmed_at is not null
    and u.email is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now());
$$;
revoke all on function cms_private.active_admin_email(uuid) from public, anon, authenticated, service_role;

create or replace function public.get_cms_account_manager_id(p_actor_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select m.user_id from cms_private.account_manager m
  where cms_private.active_admin_email(p_actor_id) is not null and public.is_cms_account_manager(m.user_id);
$$;
revoke all on function public.get_cms_account_manager_id(uuid) from public, anon, authenticated;
grant execute on function public.get_cms_account_manager_id(uuid) to service_role;

create or replace function public.get_cms_manager_handover(p_actor_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', h.id, 'senderId', h.sender_id, 'recipientId', h.recipient_id, 'expiresAt', h.expires_at)
  from cms_private.manager_handover h
  where (h.sender_id = p_actor_id or h.recipient_id = p_actor_id) and h.expires_at > now()
    and public.is_cms_account_manager(h.sender_id)
    and cms_private.active_admin_email(h.recipient_id) = h.recipient_email;
$$;
revoke all on function public.get_cms_manager_handover(uuid) from public, anon, authenticated;
grant execute on function public.get_cms_manager_handover(uuid) to service_role;

create or replace function public.manage_cms_manager_handover(p_actor_id uuid, p_operation text, p_recipient_id uuid default null, p_offer_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  offer cms_private.manager_handover%rowtype;
  email text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  select * into offer from cms_private.manager_handover where singleton for update;

  if p_operation = 'offer' then
    if not public.is_cms_account_manager(p_actor_id) then return 'forbidden'; end if;
    if p_actor_id = p_recipient_id then return 'self'; end if;
    email := cms_private.active_admin_email(p_recipient_id);
    if email is null then return 'invalid-recipient'; end if;
    if offer.expires_at > now() and offer.sender_id = p_actor_id
      and cms_private.active_admin_email(offer.recipient_id) = offer.recipient_email then return 'already-pending'; end if;
    delete from cms_private.manager_handover where singleton;
    insert into cms_private.manager_handover(sender_id, recipient_id, recipient_email)
      values (p_actor_id, p_recipient_id, email) returning * into offer;
    insert into public.admin_audit_logs(actor_id, action, entity_kind, entity_id, summary)
      values (p_actor_id, 'offer-account-manager', 'cms_account', p_recipient_id::text, jsonb_build_object('offerId', offer.id, 'actorId', p_actor_id));
    return 'offered';
  end if;

  if p_operation is null or p_operation not in ('accept', 'cancel', 'decline') then return 'invalid-operation'; end if;
  if offer.id is null or offer.id is distinct from p_offer_id or offer.expires_at <= now() then return 'no-pending'; end if;
  if p_operation = 'cancel' then
    if p_actor_id is distinct from offer.sender_id or not public.is_cms_account_manager(p_actor_id) then return 'forbidden'; end if;
  elsif p_actor_id is distinct from offer.recipient_id or cms_private.active_admin_email(p_actor_id) is null then
    return 'forbidden';
  end if;

  if p_operation = 'accept' then
    if not public.is_cms_account_manager(offer.sender_id)
      or cms_private.active_admin_email(p_actor_id) is distinct from offer.recipient_email then return 'no-pending'; end if;
    if exists (select 1 from cms_private.panorama_handover where manager_id = offer.sender_id and expires_at > now()) then
      return 'storage-maintenance';
    end if;
    delete from cms_private.panorama_handover where manager_id = offer.sender_id;
    update cms_private.account_manager set user_id = p_actor_id where singleton and user_id = offer.sender_id;
    if not found then return 'no-pending'; end if;
  end if;

  delete from cms_private.manager_handover where singleton and id = offer.id;
  insert into public.admin_audit_logs(actor_id, action, entity_kind, entity_id, summary)
    values (p_actor_id, p_operation || '-account-manager-handover', 'cms_account', offer.recipient_id::text,
      jsonb_build_object('offerId', offer.id, 'actorId', p_actor_id, 'previousManagerId', offer.sender_id));
  return case p_operation when 'accept' then 'transferred' when 'cancel' then 'cancelled' else 'declined' end;
end $$;
revoke all on function public.manage_cms_manager_handover(uuid,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.manage_cms_manager_handover(uuid,text,uuid,uuid) to service_role;

-- Database operator only; intentionally not an application RPC.
create or replace function cms_private.recover_account_manager(p_expected_manager_id uuid, p_new_manager_id uuid, p_new_email text, p_incident text)
returns void language plpgsql set search_path = '' as $$
declare
  old_manager_id uuid;
  target_email text;
begin
  if coalesce(char_length(btrim(p_incident)), 0) not between 5 and 240 then raise exception 'Provide an incident or approval reference (5–240 characters)'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fitm-admin-account-management'));
  select user_id into old_manager_id from cms_private.account_manager where singleton for update;
  if old_manager_id is distinct from p_expected_manager_id then raise exception 'Current manager does not match; nothing changed'; end if;
  if p_new_manager_id is null or p_new_manager_id is not distinct from old_manager_id then raise exception 'Choose a different verified Admin'; end if;
  target_email := cms_private.active_admin_email(p_new_manager_id);
  if target_email is null or target_email is distinct from lower(btrim(p_new_email)) then raise exception 'Replacement is not an active verified Admin with that email'; end if;
  delete from cms_private.manager_handover where singleton;
  delete from cms_private.panorama_handover where manager_id = old_manager_id;
  insert into cms_private.account_manager(user_id) values (p_new_manager_id)
    on conflict (singleton) do update set user_id = excluded.user_id;
  insert into public.admin_audit_logs(actor_id, action, entity_kind, entity_id, summary)
    values (null, 'recover-account-manager', 'cms_account', p_new_manager_id::text,
      jsonb_build_object('previousManagerId', old_manager_id, 'incident', btrim(p_incident), 'databaseSessionUser', session_user));
end $$;
revoke all on function cms_private.recover_account_manager(uuid,uuid,text,text) from public, anon, authenticated, service_role;

insert into public.app_schema_versions(version, description)
values ('202612250001', 'Two-party manager handover and operator-only recovery')
on conflict (version) do update set description = excluded.description;
notify pgrst, 'reload schema';

commit;
