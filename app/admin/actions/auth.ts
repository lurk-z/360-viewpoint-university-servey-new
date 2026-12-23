'use server';

import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '../../../lib/supabase/env';
import { createServerSupabaseClient } from '../../../lib/supabase/server';
import { safeAdminRedirect } from '../../../src/admin-registration';
import { getApprovedAdminProfile } from '../../../src/server/auth';

export async function loginAction(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured()) redirect('/admin/login?error=configuration');
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const nextPath = String(formData.get('next') ?? '');
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) redirect('/admin/login?error=credentials');
  const approved = await getApprovedAdminProfile(supabase, data.user.id);
  redirect(approved ? safeAdminRedirect(nextPath) : '/admin/account');
}

export async function logoutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}
