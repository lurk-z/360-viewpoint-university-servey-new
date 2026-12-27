'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../../lib/supabase/admin';
import { CONTENT_MEDIA_BUCKET, CONTENT_MEDIA_NAME_LIMIT } from '../../../src/content-media-names';
import { managedUploadPathSchema, managedUploadSchema } from '../../../src/managed-storage';
import { requireAdmin } from '../../../src/server/auth';
import { getMediaUsageIndex } from '../../../src/server/media-usage';
import { writeAdminAuditLog } from '../../../src/server/tour-structure-repository';
import {
  AdminActionError,
  actionFailure,
  actionSuccess,
  formText,
  type AdminActionState
} from '../../../src/server/admin-action-shared';

const mediaIdentitySchema = z.object({
  objectId: z.uuid(),
  path: z.string().min(1).max(1024).regex(/^[^/\\?#%\p{Cc}]+$/u).refine((path) => path !== '.' && path !== '..')
});
const originalNameSchema = z.string().min(1).max(CONTENT_MEDIA_NAME_LIMIT)
  .regex(/^[^/\\\p{Cc}]+$/u).refine((name) => name.trim().length > 0);
const displayNameSchema = z.string().trim().max(CONTENT_MEDIA_NAME_LIMIT).regex(/^[^\p{Cc}]*$/u);

function mediaIdentity(formData: FormData) {
  const identity = mediaIdentitySchema.safeParse({ objectId: formData.get('objectId'), path: formData.get('path') });
  if (!identity.success) throw new AdminActionError('ไม่พบข้อมูลไฟล์ที่ถูกต้อง กรุณาโหลดคลังรูปใหม่');
  return identity.data;
}

type MediaNameFields = {
  readonly original_file_name?: string;
  readonly display_name?: string | null;
};

async function saveVerifiedMediaName(identity: ReturnType<typeof mediaIdentity>, fields: MediaNameFields): Promise<void> {
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from('content_media_names').upsert({
    object_id: identity.objectId,
    storage_path: identity.path,
    ...fields
  }, { onConflict: 'object_id', defaultToNull: false });
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new AdminActionError('โปรเจกต์นี้ยังไม่ได้ใช้ Migration สำหรับบันทึกชื่อรูป');
    }
    throw new AdminActionError('ไม่สามารถบันทึกชื่อรูปได้ กรุณาลองใหม่');
  }
  revalidatePath('/admin', 'layout');
}

async function saveMediaName(identity: ReturnType<typeof mediaIdentity>, fields: MediaNameFields): Promise<void> {
  const { data, error } = await createAdminSupabaseClient().storage.from(CONTENT_MEDIA_BUCKET).info(identity.path);
  if (error || data?.id !== identity.objectId) throw new AdminActionError('ไม่พบไฟล์นี้ในคลังรูป กรุณาโหลดหน้าใหม่');
  await saveVerifiedMediaName(identity, fields);
}

export async function recordMediaOriginalNameAction(formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  try {
    const identity = mediaIdentity(formData);
    const name = originalNameSchema.safeParse(formData.get('originalName'));
    if (!name.success) throw new AdminActionError('ชื่อไฟล์เดิมไม่ถูกต้องหรือยาวเกินไป');
    await saveMediaName(identity, { original_file_name: name.data });
    return actionSuccess('บันทึกชื่อไฟล์เดิมแล้ว');
  } catch (error) {
    return actionFailure(error, 'ไม่สามารถบันทึกชื่อไฟล์เดิมได้');
  }
}

export async function completeManagedContentMediaUpload(path: string, originalName: string, mimeType: string, bytes: number, displayName?: string): Promise<AdminActionState> {
  const session = await requireAdmin();
  try {
    if (!managedUploadPathSchema.safeParse(path).success || !managedUploadSchema.safeParse({
      bucket: CONTENT_MEDIA_BUCKET, fileName: originalName, mimeType, bytes
    }).success) throw new AdminActionError('ข้อมูลรอบอัปโหลดไม่ถูกต้อง');
    const name = displayNameSchema.optional().safeParse(displayName);
    if (!name.success) throw new AdminActionError('ชื่อแสดงผลไม่ถูกต้องหรือยาวเกินไป');
    const { data, error } = await createAdminSupabaseClient().storage.from(CONTENT_MEDIA_BUCKET).info(path);
    if (error || !data?.id || data.size !== bytes || data.contentType !== mimeType) {
      throw new AdminActionError('ไม่พบไฟล์ที่ตรงกับชนิดและขนาดที่แจ้งไว้');
    }
    await writeAdminAuditLog({ actorId: session.userId, action: 'upload-content-media', entityKind: 'media', entityId: path });
    await saveVerifiedMediaName({ path, objectId: data.id }, {
      original_file_name: originalName,
      ...(name.data ? { display_name: name.data } : {})
    });
    return actionSuccess('บันทึกชื่อไฟล์และผู้ดำเนินการแล้ว');
  } catch (error) {
    return actionFailure(error, 'ยืนยันไฟล์ที่อัปโหลดไม่สำเร็จ');
  }
}

export async function setMediaDisplayNameAction(formData: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  try {
    const identity = mediaIdentity(formData);
    const name = displayNameSchema.safeParse(formData.get('displayName'));
    if (!name.success) throw new AdminActionError(`กรอกชื่อที่ไม่มีอักขระควบคุมและยาวไม่เกิน ${CONTENT_MEDIA_NAME_LIMIT} ตัวอักษร`);
    await saveMediaName(identity, { display_name: name.data || null });
    await writeAdminAuditLog({ actorId: session.userId, action: 'set-media-display-name', entityKind: 'media', entityId: identity.path });
    return actionSuccess(name.data ? 'บันทึกชื่อแสดงผลแล้ว' : 'กลับไปใช้ชื่อไฟล์เดิมแล้ว');
  } catch (error) {
    return actionFailure(error, 'ไม่สามารถบันทึกชื่อแสดงผลได้');
  }
}

export async function deleteMediaAction(formData: FormData): Promise<AdminActionState> {
  const session = await requireAdmin();
  try {
    const path = formText(formData, 'path');
    if (!path || path.includes('..')) throw new AdminActionError('ชื่อไฟล์ไม่ถูกต้อง');
    const admin = createAdminSupabaseClient();
    const publicUrl = admin.storage.from('content-media').getPublicUrl(path).data.publicUrl;
    const usage = (await getMediaUsageIndex([{ path, publicUrl }]))[path] ?? [];
    if (usage.length) throw new AdminActionError(`ยังลบรูปไม่ได้ เนื่องจากมีข้อมูลอ้างอิงรูปนี้อยู่ ${usage.length} รายการ`);
    const { error } = await admin.storage.from('content-media').remove([path]);
    if (error) throw error;
    await writeAdminAuditLog({ actorId: session.userId, action: 'delete-media', entityKind: 'media', entityId: path });
    revalidatePath('/admin/media');
    return actionSuccess('ลบรูปแล้ว');
  } catch (error) {
    return actionFailure(error, 'ไม่สามารถลบรูปได้ กรุณาลองอีกครั้ง');
  }
}
