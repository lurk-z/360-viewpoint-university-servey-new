import 'server-only';

import { cache } from 'react';
import { headers } from 'next/headers';
import { createAdminSupabaseClient } from '../../lib/supabase/admin';
import { isSupabaseConfigured } from '../../lib/supabase/env';
import { ADMIN_ACCESS_MIGRATION, isRegistrationOrigin, parseRegistrationOrigin, type AdminAccessRequest } from '../admin-registration';

const migrationReady = cache(async (): Promise<boolean> => {
  try {
    const { data, error } = await createAdminSupabaseClient().from('app_schema_versions')
      .select('version').eq('version', ADMIN_ACCESS_MIGRATION).maybeSingle();
    return !error && data?.version === ADMIN_ACCESS_MIGRATION;
  } catch {
    return false;
  }
});

export async function isAdminRegistrationAvailable(post = false): Promise<boolean> {
  if (process.env.ADMIN_REGISTRATION_ENABLED !== 'true' || !isSupabaseConfigured()) return false;
  const origin = parseRegistrationOrigin(process.env.ADMIN_REGISTRATION_ORIGIN, process.env.NODE_ENV === 'development');
  return origin !== null && isRegistrationOrigin(await headers(), origin, post) && await migrationReady();
}

export async function submitAdminAccessRequest(userId: string, displayName: string): Promise<string> {
  const { data, error } = await createAdminSupabaseClient().rpc('submit_admin_access_request', {
    p_user_id: userId, p_display_name: displayName
  });
  if (error || typeof data !== 'string') throw new Error('Unable to save access request');
  return data;
}

export async function getOwnAdminAccessStatus(userId: string): Promise<AdminAccessRequest['status'] | null> {
  const { data, error } = await createAdminSupabaseClient().from('admin_access_requests')
    .select('status').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Unable to load access request');
  return data?.status === 'pending' || data?.status === 'approved' || data?.status === 'rejected' ? data.status : null;
}
