'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../../lib/supabase/admin';
import { requireAdmin } from '../../../src/server/auth';
import { isAdminRegistrationAvailable } from '../../../src/server/admin-access';
import type { AdminActionState } from '../../../src/server/admin-action-shared';

export async function decideAdminAccessAction(_previousState: AdminActionState, form: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  if (!await isAdminRegistrationAvailable(true)) {
    return { status: 'error', message: 'ยังไม่เปิดจัดการคำขอบนเว็บไซต์นี้' };
  }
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
