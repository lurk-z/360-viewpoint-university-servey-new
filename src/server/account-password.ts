import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from '../../lib/supabase/env';

export function createIsolatedAuthClient() {
  const config = getPublicSupabaseConfig();
  if (!config) throw new Error('Missing Supabase Auth configuration');
  // Verification sessions are never written to the browser's CMS cookies.
  return createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

export function isValidNewPassword(password: string, confirmation: FormDataEntryValue | null): boolean {
  return password.length >= 8 && password.length <= 72 && new TextEncoder().encode(password).length <= 72 && password === confirmation;
}

export async function verifyCurrentPassword(userId: string, email: string, password: string) {
  if (!email || !password || new TextEncoder().encode(password).length > 72) return null;
  const client = createIsolatedAuthClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session || data.user?.id !== userId) {
    if (data.session) await closeAuthSession(client, 'local');
    return null;
  }
  return client;
}

export async function closeAuthSession(client: ReturnType<typeof createIsolatedAuthClient>, scope: 'local' | 'global'): Promise<boolean> {
  try { return !(await client.auth.signOut({ scope })).error; } catch { return false; }
}
