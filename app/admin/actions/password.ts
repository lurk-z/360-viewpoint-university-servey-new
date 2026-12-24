'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createServerSupabaseClient } from '../../../lib/supabase/server';
import { isAdminAuthOriginAllowed } from '../../../src/server/admin-access';
import { closeAuthSession, createIsolatedAuthClient, isValidNewPassword, verifyCurrentPassword } from '../../../src/server/account-password';

interface PasswordState { readonly email?: string; readonly error?: boolean; readonly message?: string }
const emailSchema = z.email().max(254);
const passwordCodePattern = /^\d{6}$/;
const invalidCode = 'กรุณากรอกรหัส 6 หลักจากอีเมล';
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

async function updatePasswordWithCode(email: string, token: string, password: string, expectedUserId?: string): Promise<{ error: string } | { destination: string }> {
  const client = createIsolatedAuthClient();
  const { data, error } = await client.auth.verifyOtp({ email, token, type: 'recovery' });
  if (error || !data.session || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== email ||
    (expectedUserId !== undefined && data.user.id !== expectedUserId)) {
    if (data.session) await closeAuthSession(client, 'local');
    return { error: 'รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจรหัสหรือขอใหม่' };
  }
  let updated = false;
  try { updated = !(await client.auth.updateUser({ password })).error; }
  finally { if (!updated) await closeAuthSession(client, 'local'); }
  if (!updated) return { error: 'ตั้งรหัสผ่านไม่สำเร็จ กรุณาขอรหัสใหม่และลองใช้รหัสผ่านอื่น' };
  const revoked = await closeAuthSession(client, 'global');
  return { destination: passwordDestination(revoked, await clearBrowserSession(data.user.id)) };
}

export async function recoverAdminPasswordAction(previous: PasswordState, form: FormData): Promise<PasswordState> {
  if (!await isAdminAuthOriginAllowed(true)) return { error: true, message: 'ยังไม่เปิดกู้รหัสผ่านบนเว็บไซต์นี้' };
  const email = emailSchema.safeParse(String(form.get('email') ?? '').trim().toLowerCase());
  const intent = form.get('intent');
  if (!email.success) return { error: true, message: 'กรุณากรอกอีเมลให้ถูกต้อง' };

  if (intent === 'request') {
    try { await createIsolatedAuthClient().auth.resetPasswordForEmail(email.data); } catch { /* Keep the response independent of account existence. */ }
    return { email: email.data, message: 'หากอีเมลนี้มีบัญชี ให้ตรวจรหัส 6 หลักในกล่องจดหมายหรือสแปม หากยังไม่ได้รับ ให้รอสักครู่แล้วลองส่งใหม่' };
  }

  if (intent !== 'reset' || previous.email !== email.data) return { error: true, message: 'กรุณาขอรหัสกู้รหัสผ่านก่อน' };
  const retry = (message: string): PasswordState => ({ email: email.data, error: true, message });
  const token = String(form.get('code') ?? '').trim();
  const password = String(form.get('newPassword') ?? '');
  if (!passwordCodePattern.test(token)) return retry(invalidCode);
  if (!isValidNewPassword(password, form.get('confirmPassword'))) return retry(invalidPassword);

  let destination: string;
  try {
    const result = await updatePasswordWithCode(email.data, token, password);
    if ('error' in result) return retry(result.error);
    destination = result.destination;
  } catch { return retry('ตั้งรหัสผ่านไม่สำเร็จ กรุณาขอรหัสใหม่แล้วลองอีกครั้ง'); }
  redirect(destination);
}

export async function changeAdminPasswordAction(previous: PasswordState, form: FormData): Promise<PasswordState> {
  if (!await isAdminAuthOriginAllowed(true)) return { error: true, message: 'ยังไม่เปิดเปลี่ยนรหัสผ่านบนเว็บไซต์นี้' };
  const intent = form.get('intent');
  let requestedEmail: string | undefined;
  let destination: string;
  try {
    const browser = await createServerSupabaseClient();
    const { data, error } = await browser.auth.getUser();
    if (error || !data.user?.email_confirmed_at || !data.user.email) return { error: true, message: 'กรุณาเข้าสู่ระบบและยืนยันอีเมลก่อนเปลี่ยนรหัสผ่าน' };
    const email = data.user.email.toLowerCase();
    if (previous.email === email) requestedEmail = email;
    const retry = (message: string): PasswordState => ({ email: requestedEmail, error: true, message });

    if (intent === 'request') {
      const { error: sendError } = await createIsolatedAuthClient().auth.resetPasswordForEmail(email);
      if (sendError) return retry('ส่งรหัสไม่สำเร็จ กรุณารอสักครู่แล้วขอใหม่');
      return { email, message: 'ส่งรหัส 6 หลักไปยังอีเมลของบัญชีแล้ว กรุณาตรวจกล่องจดหมายหรือสแปม' };
    }

    if (intent !== 'change' || !requestedEmail) return retry('กรุณาขอรหัสจากอีเมลของบัญชีก่อน');
    const token = String(form.get('code') ?? '').trim();
    const currentPassword = String(form.get('currentPassword') ?? '');
    const password = String(form.get('newPassword') ?? '');
    if (!passwordCodePattern.test(token)) return retry(invalidCode);
    if (!isValidNewPassword(password, form.get('confirmPassword'))) return retry(invalidPassword);
    if (currentPassword === password) return retry('กรุณาใช้รหัสผ่านใหม่ที่ต่างจากรหัสเดิม');

    const verified = await verifyCurrentPassword(data.user.id, email, currentPassword);
    if (!verified) return retry('ยืนยันรหัสผ่านปัจจุบันไม่สำเร็จ กรุณาตรวจรหัสหรือรอสักครู่');
    await closeAuthSession(verified, 'local');

    // A recovery OTP is verified even for a recently created session, using the same email template as the reset form.
    const result = await updatePasswordWithCode(email, token, password, data.user.id);
    if ('error' in result) return retry(result.error);
    destination = result.destination;
  } catch { return { email: requestedEmail, error: true, message: 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่' }; }
  redirect(destination);
}
