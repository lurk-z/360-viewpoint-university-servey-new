'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../../lib/supabase/admin';
import { requireAdmin } from '../../../src/server/auth';
import { isAdminAccountManagementAvailable, isCmsAccountManager } from '../../../src/server/admin-access';
import { closeAuthSession, verifyCurrentPassword } from '../../../src/server/account-password';
import type { AdminActionState } from '../../../src/server/admin-action-shared';

export async function decideAdminAccessAction(_previousState: AdminActionState, form: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  if (!await isAdminAccountManagementAvailable(true)) {
    return { status: 'error', message: 'ยังไม่เปิดจัดการคำขอบนเว็บไซต์นี้' };
  }
  if (!await isCmsAccountManager(session.userId)) return { status: 'error', message: 'เฉพาะผู้จัดการบัญชีเท่านั้นที่อนุมัติหรือปฏิเสธคำขอได้' };
  const request = z.object({ userId: z.uuid(), decision: z.enum(['approve', 'reject']) }).safeParse({
    userId: form.get('userId'), decision: form.get('decision')
  });
  if (!request.success) return { status: 'error', message: 'ข้อมูลคำขอไม่ถูกต้อง' };
  try {
    const { data, error } = await createAdminSupabaseClient().rpc('decide_admin_access_request', {
      p_actor_id: session.userId,
      p_user_id: request.data.userId,
      p_approve: request.data.decision === 'approve'
    });
    if (error) throw error;
    revalidatePath('/admin/users');
    revalidatePath('/admin/audit');
    if (data === 'approved' || data === 'rejected') {
      return { status: 'success', message: data === 'approved' ? 'อนุมัติสิทธิ์ Admin แล้ว' : 'ปฏิเสธคำขอแล้ว' };
    }
    if (data === 'unverified') return { status: 'error', message: 'อีเมลของบัญชีไม่ตรงกับที่ยืนยันไว้ จึงอนุมัติไม่ได้' };
    if (data === 'not-pending') return { status: 'error', message: 'คำขอนี้ไม่ได้อยู่ในสถานะรออนุมัติแล้ว' };
    return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการคำขอ' };
  } catch {
    return { status: 'error', message: 'บันทึกผลคำขอไม่สำเร็จ กรุณาลองใหม่' };
  }
}

const accountFailures: Readonly<Record<string, string>> = {
  'self': 'ไม่สามารถถอนสิทธิ์หรือลบบัญชีที่กำลังใช้งานอยู่',
  'last-admin': 'ต้องเหลือ Admin ที่เข้าใช้งานได้อย่างน้อยหนึ่งบัญชี',
  'missing-email': 'ไม่พบอีเมลที่ใช้จัดการบัญชีนี้ กรุณาตรวจข้อมูลบัญชีใน Supabase',
  'not-found': 'ไม่พบบัญชีนี้ กรุณาเปิดหน้าผู้ใช้งานใหม่',
  'not-admin': 'บัญชีนี้ไม่ได้มีสิทธิ์ Admin แล้ว',
  'not-revoked': 'บัญชีนี้ไม่ได้อยู่ในสถานะถูกถอนสิทธิ์',
  'revoke-first': 'กรุณาถอนสิทธิ์ Admin ของบัญชีนี้ก่อนลบ',
  'email-mismatch': 'อีเมลที่กรอกไม่ตรงกับอีเมลปัจจุบันของบัญชีที่จะลบ',
  'unverified': 'คืนสิทธิ์ไม่ได้ กรุณาตรวจว่าบัญชียังเปิดใช้งานและยืนยันอีเมลเดิมแล้ว',
  'owns-storage': 'ลบบัญชีไม่ได้เพราะบัญชีนี้ยังเป็นเจ้าของไฟล์ใน Storage ยังไม่มีรูปหรือเนื้อหาใดถูกลบ',
  'not-managed': 'ลบได้เฉพาะบัญชีที่อยู่ในรายการจัดการของระบบนี้'
};

export async function manageCmsAccountAction(_previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  if (!await isAdminAccountManagementAvailable(true)) return { status: 'error', message: 'ยังไม่พร้อมจัดการบัญชี กรุณาตรวจโดเมนและ Migration' };
  if (!await isCmsAccountManager(session.userId)) return { status: 'error', message: 'เฉพาะผู้จัดการบัญชีเท่านั้นที่ถอนสิทธิ์ คืนสิทธิ์ หรือลบบัญชีได้' };
  const request = z.object({ userId: z.uuid(), operation: z.enum(['revoke', 'restore', 'delete']) }).safeParse({
    userId: form.get('userId'), operation: form.get('operation')
  });
  if (!request.success) return { status: 'error', message: 'ข้อมูลบัญชีหรือคำสั่งไม่ถูกต้อง' };
  const { userId, operation } = request.data;
  if (session.userId === userId) return { status: 'error', message: accountFailures.self! };
  try {
    let confirmedEmail: string | null = null;
    if (operation === 'delete') {
      const confirmation = z.email().max(254).safeParse(String(form.get('confirmEmail') ?? '').trim());
      if (!confirmation.success) return { status: 'error', message: 'กรุณากรอกอีเมลของบัญชีที่จะลบ' };
      const signedIn = await verifyCurrentPassword(session.userId, session.email, String(form.get('currentPassword') ?? ''));
      if (!signedIn) return { status: 'error', message: 'ยืนยันรหัสผ่านของผู้ดำเนินการไม่สำเร็จ' };
      await closeAuthSession(signedIn, 'local');
      confirmedEmail = confirmation.data;
    }
    const { data, error } = await createAdminSupabaseClient().rpc('manage_cms_account', {
      p_actor_id: session.userId, p_user_id: userId, p_operation: operation, p_confirm_email: confirmedEmail
    });
    if (error) return { status: 'error', message: 'จัดการบัญชีไม่สำเร็จ ไม่มีการยืนยันว่าลบบัญชีแล้ว กรุณาตรวจสถานะอีกครั้ง' };
    if (data === 'revoked' || data === 'restored' || data === 'deleted') {
      revalidatePath('/admin/users');
      revalidatePath('/admin/audit');
      revalidatePath('/admin/account');
      return { status: 'success', message: data === 'revoked' ? 'ถอนสิทธิ์ Admin แล้ว บัญชียังใช้งานได้' : data === 'restored' ? 'คืนสิทธิ์ Admin แล้ว' : 'ลบบัญชีถาวรแล้ว เนื้อหาและประวัติยังอยู่' };
    }
    return { status: 'error', message: typeof data === 'string' && Object.hasOwn(accountFailures, data) ? accountFailures[data]! : 'ไม่สามารถจัดการบัญชีนี้ได้' };
  } catch { return { status: 'error', message: 'จัดการบัญชีไม่สำเร็จ กรุณาตรวจสถานะอีกครั้ง' }; }
}
