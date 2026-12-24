'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createServerSupabaseClient } from '../../../lib/supabase/server';
import { isAdminAuthOriginAllowed } from '../../../src/server/admin-access';
import { closeAuthSession, createIsolatedAuthClient, isValidNewPassword, verifyCurrentPassword } from '../../../src/server/account-password';

interface PasswordState { readonly email?: string; readonly error?: boolean; readonly message?: string }
const emailSchema = z.email().max(254);
const invalidPassword = 'กรุณาใช้รหัสผ่าน 8–72 ตัวอักษร (ไม่เกิน 72 ไบต์) และกรอกยืนยันให้ตรงกัน';

function passwordDestination(revoked: boolean, browserCleared: boolean): string {
  return revoked && browserCleared ? '/admin/login?notice=password-updated' : '/admin/login?notice=password-session-warning';
}

async function clearBrowserSession(expectedUserId: string): Promise<boolean> {
  try {
    const browser = await createServerSupabaseClient();
    const { data } = await browser.auth.getClaims();
    if (data?.claims?.sub !== expectedUserId) return true;
    return !(await browser.auth.signOut({ scope: 'local' })).error;
  } catch { return false; }
}

export async function recoverAdminPasswordAction(previous: PasswordState, form: FormData): Promise<PasswordState> {
  if (!await isAdminAuthOriginAllowed(true)) return { error: true, message: 'ยังไม่เปิดกู้รหัสผ่านบนเว็บไซต์นี้' };
  const email = emailSchema.safeParse(String(form.get('email') ?? '').trim().toLowerCase());
  const intent = form.get('intent');
  if (!email.success) return { error: true, message: 'กรุณากรอกอีเมลให้ถูกต้อง' };

  if (intent === 'request') {
    try { await createIsolatedAuthClient().auth.resetPasswordForEmail(email.data); } catch { /* Keep the response independent of account existence. */ }
    return { email: email.data, message: 'หากอีเมลนี้มีบัญชี ให้ตรวจรหัสกู้รหัสผ่านในกล่องจดหมายหรือสแปม หากยังไม่ได้รับ ให้รอสักครู่แล้วลองส่งใหม่' };
  }

  if (intent !== 'reset' || previous.email !== email.data) return { error: true, message: 'กรุณาขอรหัสกู้รหัสผ่านก่อน' };
  const retry = (message: string): PasswordState => ({ email: email.data, error: true, message });
  const token = String(form.get('code') ?? '').trim();
  const password = String(form.get('newPassword') ?? '');
  if (!/^\d{6,10}$/.test(token)) return retry('กรุณากรอกรหัสกู้รหัสผ่านจากอีเมล');
  if (!isValidNewPassword(password, form.get('confirmPassword'))) return retry(invalidPassword);

  let destination: string;
  try {
    const client = createIsolatedAuthClient();
    const { data, error } = await client.auth.verifyOtp({ email: email.data, token, type: 'recovery' });
    if (error || !data.session || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== email.data) {
      if (data.session) await closeAuthSession(client, 'local');
      return retry('รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจรหัสหรือขอใหม่');
    }
    let updated = false;
    try { updated = !(await client.auth.updateUser({ password })).error; }
    finally { if (!updated) await closeAuthSession(client, 'local'); }
    if (!updated) return retry('ตั้งรหัสผ่านไม่สำเร็จ กรุณาขอรหัสใหม่และลองใช้รหัสผ่านอื่น');
    const revoked = await closeAuthSession(client, 'global');
    destination = passwordDestination(revoked, await clearBrowserSession(data.user.id));
  } catch { return retry('ตั้งรหัสผ่านไม่สำเร็จ กรุณาขอรหัสใหม่แล้วลองอีกครั้ง'); }
  redirect(destination);
}

export async function changeAdminPasswordAction(_previous: PasswordState, form: FormData): Promise<PasswordState> {
  if (!await isAdminAuthOriginAllowed(true)) return { error: true, message: 'ยังไม่เปิดเปลี่ยนรหัสผ่านบนเว็บไซต์นี้' };
  const currentPassword = String(form.get('currentPassword') ?? '');
  const password = String(form.get('newPassword') ?? '');
  if (!isValidNewPassword(password, form.get('confirmPassword'))) return { error: true, message: invalidPassword };
  if (currentPassword === password) return { error: true, message: 'กรุณาใช้รหัสผ่านใหม่ที่ต่างจากรหัสเดิม' };
  let destination: string;
  try {
    const browser = await createServerSupabaseClient();
    const { data, error } = await browser.auth.getUser();
    if (error || !data.user?.email_confirmed_at || !data.user.email) return { error: true, message: 'กรุณาเข้าสู่ระบบและยืนยันอีเมลก่อนเปลี่ยนรหัสผ่าน' };
    const verified = await verifyCurrentPassword(data.user.id, data.user.email, currentPassword);
    if (!verified) return { error: true, message: 'ยืนยันรหัสผ่านปัจจุบันไม่สำเร็จ กรุณาตรวจรหัสหรือรอสักครู่' };
    let updated = false;
    try { updated = !(await verified.auth.updateUser({ password, current_password: currentPassword })).error; }
    finally { if (!updated) await closeAuthSession(verified, 'local'); }
    if (!updated) return { error: true, message: 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใช้รหัสผ่านอื่น' };
    const revoked = await closeAuthSession(verified, 'global');
    destination = passwordDestination(revoked, await clearBrowserSession(data.user.id));
  } catch { return { error: true, message: 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่' }; }
  redirect(destination);
}
