import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '../../lib/supabase/server';
import { getPublicSupabaseConfig } from '../../lib/supabase/env';

export interface AdminSession {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: 'admin';
}

type ServerSupabase = Awaited<ReturnType<typeof createServerSupabaseClient>>;

export async function getApprovedAdminProfile(supabase: ServerSupabase, userId: string) {
  const { data, error } = await supabase.from('admin_profiles')
    .select('display_name,role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
  return !error && data?.role === 'admin' ? data : null;
}

const getAuthenticatedContext = cache(async () => {
  if (!getPublicSupabaseConfig()) return null;
  try {
    const supabase = await createServerSupabaseClient();
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
    const claims = claimsData?.claims;
    if (claimsError || !claims?.sub) return null;
    return { supabase, userId: claims.sub, email: typeof claims.email === 'string' ? claims.email : '' };
  } catch {
    return null;
  }
});

export const getAuthenticatedUserId = cache(async (): Promise<string | null> =>
  (await getAuthenticatedContext())?.userId ?? null);

export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const authenticated = await getAuthenticatedContext();
  if (!authenticated) return null;
  try {
    const { supabase, userId, email } = authenticated;
    const profile = await getApprovedAdminProfile(supabase, userId);
    return profile ? { userId, email, displayName: String(profile.display_name ?? ''), role: 'admin' } : null;
  } catch {
    return null;
  }
});

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect(await getAuthenticatedUserId() ? '/admin/account' : '/admin/login');
  return session;
}
