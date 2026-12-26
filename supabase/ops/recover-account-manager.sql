-- Emergency use by an authorized database operator. Record who approved the change in the incident reference.
-- Check the Supabase project and first run this read-only query separately to confirm the current UUID:
-- SELECT user_id FROM cms_private.account_manager WHERE singleton;
-- Replace ALL three placeholder strings below. Use NULL for the old UUID only if the query returned no row.
-- This does not delete Auth accounts, revoke ordinary CMS access, or change any file owner.

begin;
select cms_private.recover_account_manager(
  '00000000-0000-0000-0000-000000000000'::uuid, -- current manager UUID
  '00000000-0000-0000-0000-000000000000'::uuid, -- replacement verified Admin UUID
  'replace-with-verified-admin@example.invalid',
  'replace-with-ticket-and-operator-reference'
);
commit;

select user_id, public.is_cms_account_manager(user_id) as is_account_manager
from cms_private.account_manager where singleton;
