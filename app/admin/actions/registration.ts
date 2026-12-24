'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '../../../lib/supabase/server';
import { isAdminRegistrationAvailable, submitAdminAccessRequest } from '../../../src/server/admin-access';
import type { AdminActionState } from '../../../src/server/admin-action-shared';

type RegistrationState = {
  readonly email?: string;
  readonly message?: string;
  readonly error?: boolean;
};

const emailSchema = z.email().max(254);
const nameSchema = z.string().trim().min(1).max(100);

export async function registerAdminAction(previous: RegistrationState, form: FormData): Promise<RegistrationState> {
  const email = emailSchema.safeParse(String(form.get('email') ?? '').trim().toLowerCase());
  const intent = String(form.get('intent') ?? '');
  const errorState = (message: string): RegistrationState => ({
    message, error: true,
    ...(previous.email && email.success && previous.email === email.data ? { email: email.data } : {})
  });
  if (!await isAdminRegistrationAvailable(true)) return errorState('ยังไม่เปิดรับสมัครบนเว็บไซต์นี้');
  if (!email.success) return errorState('กรุณากรอกอีเมลให้ถูกต้อง');

  try {
    const supabase = await createServerSupabaseClient();
    if (intent === 'register') {
      const name = nameSchema.safeParse(form.get('displayName'));
      const password = String(form.get('password') ?? '');
      if (!name.success || password.length < 8 || password.length > 72 || new TextEncoder().encode(password).length > 72 ||
          password !== form.get('confirmPassword')) {
        return errorState('กรอกชื่อ ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร และกรอกรหัสผ่านยืนยันให้ตรงกัน');
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.data, password, options: { data: { admin_request_name: name.data } }
      });
      if (data.session) {
        // Registration must never proceed if Confirm email was turned off by mistake.
        await supabase.auth.signOut({ scope: 'local' });
        return errorState('ระบบยืนยันอีเมลยังไม่พร้อม กรุณาติดต่อผู้ดูแล');
      }
      if (error && error.code !== 'user_already_exists') {
        return errorState('ส่งรหัสยืนยันไม่ได้ กรุณาตรวจอีเมลหรือรอสักครู่ก่อนลองใหม่');
      }
      return { email: email.data, message: 'ตรวจรหัสในอีเมล หากมีบัญชียืนยันแล้วให้เข้าสู่ระบบเพื่อส่งคำขอแทน' };
    }

    if (intent === 'resend') {
      const { error } = await supabase.auth.resend({ type: 'signup', email: email.data });
      return {
        email: email.data,
        message: error ? 'ส่งรหัสซ้ำไม่ได้ กรุณารอสักครู่ก่อนลองใหม่' : 'หากบัญชียังไม่ยืนยัน โปรดตรวจอีเมลเพื่อรับรหัสใหม่',
        error: Boolean(error)
      };
    }

    if (intent !== 'verify') return errorState('ไม่สามารถดำเนินการตามคำขอนี้ได้');
    const token = String(form.get('code') ?? '').trim();
    if (!/^\d{6,10}$/.test(token)) return errorState('กรุณากรอกรหัสยืนยันจากอีเมล');

    const { data, error } = await supabase.auth.verifyOtp({ email: email.data, token, type: 'email' });
    if (error || !data.session || !data.user?.email_confirmed_at) return errorState('รหัสไม่ถูกต้องหรือหมดอายุ กรุณาลองใหม่');
    const name = nameSchema.safeParse(data.user.user_metadata?.admin_request_name);
    if (name.success) {
      try {
        await submitAdminAccessRequest(data.user.id, name.data);
      } catch {
        // This session is still unprivileged. The account page can retry the request.
      }
    }
  } catch {
    return errorState('ดำเนินการไม่สำเร็จ กรุณาลองใหม่');
  }
  revalidatePath('/admin/users');
  redirect('/admin/account');
}

export async function requestAdminAccessAction(_previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  if (!await isAdminRegistrationAvailable(true)) return { status: 'error', message: 'ยังไม่เปิดรับคำขอบนเว็บไซต์นี้' };
  const name = nameSchema.safeParse(form.get('displayName'));
  if (!name.success) return { status: 'error', message: 'กรุณากรอกชื่อที่แสดง 1–100 ตัวอักษร' };

  let approved = false;
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.email_confirmed_at) return { status: 'error', message: 'กรุณาเข้าสู่ระบบและยืนยันอีเมลก่อนส่งคำขอ' };
    const status = await submitAdminAccessRequest(data.user.id, name.data);
    if (status !== 'pending' && status !== 'approved' && status !== 'rejected' && status !== 'revoked') {
      return { status: 'error', message: 'บัญชียังส่งคำขอไม่ได้ กรุณาตรวจสอบการยืนยันอีเมล' };
    }
    approved = status === 'approved';
  } catch {
    return { status: 'error', message: 'ส่งคำขอไม่สำเร็จ กรุณาลองใหม่' };
  }
  revalidatePath('/admin/users');
  revalidatePath('/admin/account');
  redirect(approved ? '/admin' : '/admin/account');
}
