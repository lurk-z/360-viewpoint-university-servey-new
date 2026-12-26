import 'server-only';

import { cache } from 'react';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../lib/supabase/admin';
import { isSupabaseConfigured } from '../../lib/supabase/env';
import { ADMIN_ACCESS_MIGRATION, ADMIN_ACCOUNT_MANAGEMENT_MIGRATION, ADMIN_ACCOUNT_MANAGER_MIGRATION, isAdminAccessStatus, isRegistrationOrigin, parseRegistrationOrigin, type AdminAccessRequest } from '../admin-registration';

const migrationReady = cache(async (version: string): Promise<boolean> => {
  try {
    const { data, error } = await createAdminSupabaseClient().from('app_schema_versions')
      .select('version').eq('version', version).maybeSingle();
    return !error && data?.version === version;
  } catch {
    return false;
  }
});

export async function isAdminAuthOriginAllowed(post = false): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const origin = parseRegistrationOrigin(process.env.ADMIN_REGISTRATION_ORIGIN, process.env.NODE_ENV === 'development');
  return origin !== null && isRegistrationOrigin(await headers(), origin, post);
}

export async function isAdminRequestManagementAvailable(post = false): Promise<boolean> {
  return await isAdminAuthOriginAllowed(post) && await migrationReady(ADMIN_ACCESS_MIGRATION);
}

export async function isAdminAccountManagementAvailable(post = false): Promise<boolean> {
  return await isAdminAuthOriginAllowed(post) && await migrationReady(ADMIN_ACCOUNT_MANAGEMENT_MIGRATION)
    && await migrationReady(ADMIN_ACCOUNT_MANAGER_MIGRATION);
}

export const isCmsAccountManager = cache(async (userId: string): Promise<boolean> => {
  try {
    const { data, error } = await createAdminSupabaseClient().rpc('is_cms_account_manager', { p_user_id: userId });
    return !error && data === true;
  } catch { return false; }
});

export async function isManagerHandoverAvailable(post = false): Promise<boolean> {
  return await isAdminAccountManagementAvailable(post) && await migrationReady('202612250001');
}

const managerHandoverSchema = z.object({ id: z.uuid(), senderId: z.uuid(), recipientId: z.uuid(), expiresAt: z.iso.datetime({ offset: true }) });
export type ManagerHandover = z.infer<typeof managerHandoverSchema>;

export const loadAccountManagerId = cache(async (userId: string): Promise<string | null> => {
  try {
    const { data, error } = await createAdminSupabaseClient().rpc('get_cms_account_manager_id', { p_actor_id: userId });
    return !error && typeof data === 'string' ? data : null;
  } catch { return null; }
});

export const loadManagerHandover = cache(async (userId: string): Promise<ManagerHandover | null> => {
  try {
    const { data, error } = await createAdminSupabaseClient().rpc('get_cms_manager_handover', { p_actor_id: userId });
    if (error) return null;
    const parsed = managerHandoverSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch { return null; }
});

export async function isAdminRegistrationAvailable(post = false): Promise<boolean> {
  return process.env.ADMIN_REGISTRATION_ENABLED === 'true' && await isAdminRequestManagementAvailable(post);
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
  return isAdminAccessStatus(data?.status) ? data.status : null;
}
