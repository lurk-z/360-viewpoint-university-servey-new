'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../../lib/supabase/admin';
import { closeAuthSession, verifyCurrentPassword } from '../../../src/server/account-password';
import { isCmsAccountManager, isManagerHandoverAvailable, loadManagerHandover } from '../../../src/server/admin-access';
import type { AdminActionState } from '../../../src/server/admin-action-shared';
import { requireAdmin } from '../../../src/server/auth';

const input = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('offer'), recipientId: z.uuid(), password: z.string().min(1).max(72) }),
  z.object({ operation: z.literal('accept'), offerId: z.uuid(), password: z.string().min(1).max(72) }),
  z.object({ operation: z.literal('cancel'), offerId: z.uuid() }),
  z.object({ operation: z.literal('decline'), offerId: z.uuid() })
]);
const success: Readonly<Record<string, string>> = {
  offered: 'ส่งคำขอแล้ว ผู้รับต้องเข้าเมนูผู้ใช้งานและกดยอมรับภายใน 24 ชั่วโมง',
  transferred: 'รับสิทธิ์ผู้จัดการบัญชีแล้ว ผู้จัดการเดิมยังเป็น Admin ทั่วไป',
  cancelled: 'ยกเลิกคำขอส่งมอบแล้ว', declined: 'ปฏิเสธคำขอส่งมอบแล้ว'
};
const failures: Readonly<Record<string, string>> = {
  'no-pending': 'ไม่พบคำขอนี้แล้ว หรือคำขอหมดอายุ', 'invalid-recipient': 'ผู้รับต้องเป็น Admin ที่ยังใช้งานได้และยืนยันอีเมลแล้ว',
  'already-pending': 'มีคำขอรออยู่ กรุณายกเลิกคำขอเดิมก่อน', self: 'ไม่สามารถส่งมอบสิทธิ์ให้ตัวเอง',
  forbidden: 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการ', 'storage-maintenance': 'ขณะนี้มีการโอนไฟล์อยู่ กรุณารอให้เสร็จก่อนรับสิทธิ์'
};
const fail = (message: string): AdminActionState => ({ status: 'error', message });

export async function manageManagerHandoverAction(_previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  if (!await isManagerHandoverAvailable(true)) return fail('ยังไม่เปิดระบบส่งมอบบนเว็บไซต์นี้ กรุณาตรวจ Migration และโดเมน HTTPS');
  const parsed = input.safeParse({ operation: form.get('operation'), recipientId: form.get('recipientId'), offerId: form.get('offerId'), password: form.get('currentPassword') });
  if (!parsed.success) return fail('กรุณาตรวจข้อมูลที่กรอก');
  const data = parsed.data;
  try {
    if (data.operation === 'offer') {
      if (data.recipientId === session.userId || !await isCmsAccountManager(session.userId)) return fail(failures.forbidden!);
    } else {
      const offer = await loadManagerHandover(session.userId);
      const actor = data.operation === 'cancel' ? offer?.senderId : offer?.recipientId;
      if (actor !== session.userId || offer?.id !== data.offerId) return fail(failures['no-pending']!);
    }

    if ('password' in data) {
      const verified = await verifyCurrentPassword(session.userId, session.email, data.password);
      if (!verified) return fail('รหัสผ่านปัจจุบันไม่ถูกต้อง หรือยืนยันตัวตนไม่สำเร็จ');
      await closeAuthSession(verified, 'local');
    }

    const { data: result, error } = await createAdminSupabaseClient().rpc('manage_cms_manager_handover', {
      p_actor_id: session.userId, p_operation: data.operation,
      p_recipient_id: 'recipientId' in data ? data.recipientId : null, p_offer_id: 'offerId' in data ? data.offerId : null
    });
    if (!error && typeof result === 'string') {
      if (Object.hasOwn(success, result)) {
        revalidatePath('/admin/users');
        revalidatePath('/admin/audit');
        return { status: 'success', message: success[result]! };
      }
      if (Object.hasOwn(failures, result)) return fail(failures[result]!);
    }
    return fail('ดำเนินการไม่สำเร็จ กรุณาโหลดหน้าผู้ใช้งานแล้วตรวจสถานะอีกครั้ง');
  } catch { return fail('ดำเนินการไม่สำเร็จ กรุณาโหลดหน้าผู้ใช้งานแล้วตรวจสถานะอีกครั้ง'); }
}
