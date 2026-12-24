'use server';

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { createAdminSupabaseClient } from '../../../lib/supabase/admin';
import { CMS_STORAGE_UPLOAD_RULES, createManagedStoragePath, managedUploadSchema, type AccountStorageReport, type CmsStorageBucket } from '../../../src/managed-storage';
import { requireAdmin } from '../../../src/server/auth';
import { isCmsAccountManager } from '../../../src/server/admin-access';
import { loadAccountStorageInventory } from '../../../src/server/account-storage-inventory';
import type { AdminTourAsset } from '../../../src/server/tour-structure-repository';

type UploadResult = { readonly error: string } | { readonly existingAsset: AdminTourAsset } | {
  readonly bucket: CmsStorageBucket; readonly path: string; readonly token: string; readonly cacheControl: string;
};

export async function prepareManagedStorageUpload(input: unknown): Promise<UploadResult> {
  await requireAdmin();
  const parsed = managedUploadSchema.safeParse(input);
  if (!parsed.success) return { error: 'ชนิดไฟล์ ชื่อ หรือขนาดไฟล์ไม่ตรงตามที่คลังนี้รองรับ' };

  const { bucket, fileName, checksum } = parsed.data;
  const path = createManagedStoragePath(fileName, randomUUID(), Date.now());
  try {
    // The signer's project service client has no user JWT. The browser only receives
    // a scoped upload token and never receives service credentials or an overwrite grant.
    const admin = createAdminSupabaseClient();
    if (bucket === 'tour-panoramas' && checksum) {
      const { data: existing, error: lookupError } = await admin.from('tour_assets')
        .select('id,public_url,file_name,width,height,byte_size,created_at').eq('checksum', checksum).maybeSingle();
      if (lookupError) return { error: 'ตรวจสอบไฟล์ Panorama เดิมไม่สำเร็จ' };
      if (existing) return { existingAsset: {
        id: String(existing.id), publicUrl: String(existing.public_url), fileName: String(existing.file_name),
        width: Number(existing.width), height: Number(existing.height), byteSize: Number(existing.byte_size), createdAt: String(existing.created_at)
      } };
    }
    const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
    if (error || !data?.token) return { error: 'เตรียมอัปโหลดในนามระบบไม่สำเร็จ กรุณาตรวจการเชื่อมต่อ Storage' };
    return { bucket, path, token: data.token, cacheControl: CMS_STORAGE_UPLOAD_RULES[bucket].cacheControl };
  } catch {
    return { error: 'เตรียมอัปโหลดในนามระบบไม่สำเร็จ กรุณาตรวจการตั้งค่า Storage' };
  }
}

export async function inspectAccountStorage(userId: string, page: number): Promise<{ readonly report: AccountStorageReport } | { readonly error: string }> {
  const session = await requireAdmin();
  if (!await isCmsAccountManager(session.userId)) return { error: 'เฉพาะผู้จัดการบัญชีเท่านั้นที่ตรวจความเป็นเจ้าของไฟล์ของบัญชีอื่นได้' };
  if (!z.uuid().safeParse(userId).success || !z.number().int().min(0).max(10_000).safeParse(page).success) {
    return { error: 'ข้อมูลบัญชีหรือเลขหน้าไม่ถูกต้อง' };
  }
  try {
    return { report: await loadAccountStorageInventory(session.userId, userId, page) };
  } catch {
    return { error: 'อ่านรายการไฟล์ไม่ได้ กรุณาตรวจ Migration 202612240003 และสถานะ Supabase ยังไม่มีไฟล์ใดถูกเปลี่ยน' };
  }
}
