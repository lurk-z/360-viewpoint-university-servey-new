'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { completeManagedContentMediaUpload } from '../../app/admin/actions/media';
import { prepareManagedStorageUpload } from '../../app/admin/actions/storage';
import { createBrowserSupabaseClient } from '../../lib/supabase/client';
import { broadcastContentUpdate } from '../../src/content-updates';
import { CONTENT_MEDIA_BUCKET } from '../../src/content-media-names';
import { ADMIN_ACTION_SETTLED_EVENT } from './useAdminActionRefresh';

export default function AdminMediaUploader() {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File): Promise<void> => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setStatus('รองรับ JPEG, PNG หรือ WebP ขนาดไม่เกิน 5 MB');
      return;
    }
    setUploading(true);
    setStatus('กำลังอัปโหลด…');
    try {
      const prepared = await prepareManagedStorageUpload({ bucket: CONTENT_MEDIA_BUCKET, fileName: file.name, mimeType: file.type, bytes: file.size });
      if ('error' in prepared) { setStatus(prepared.error); return; }
      if (!('token' in prepared)) { setStatus('ไม่สามารถเตรียมอัปโหลดรูปได้'); return; }
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.storage.from(CONTENT_MEDIA_BUCKET).uploadToSignedUrl(prepared.path, prepared.token, file, {
        cacheControl: prepared.cacheControl, contentType: file.type, upsert: false
      });
      if (error) throw error;
      const savedName = await completeManagedContentMediaUpload(prepared.path, file.name, file.type, file.size).catch(() => null);
      setStatus(savedName?.status === 'success'
        ? 'อัปโหลดและบันทึกชื่อไฟล์แล้ว'
        : 'อัปโหลดสำเร็จ แต่ยังบันทึกชื่อไฟล์เดิมไม่ได้ สามารถตั้งชื่อแสดงผลภายหลังโดยไม่ต้องอัปโหลดซ้ำ');
      window.dispatchEvent(new Event(ADMIN_ACTION_SETTLED_EVENT));
      broadcastContentUpdate({ scope: 'draft', kind: 'media', id: prepared.path });
      router.refresh();
    } catch {
      setStatus('อัปโหลดไม่สำเร็จ กรุณาตรวจสิทธิ์และการเชื่อมต่อ');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="admin-upload">
      <label htmlFor="admin-media-file"><strong>อัปโหลดรูป</strong><span>JPEG, PNG หรือ WebP · สูงสุด 5 MB</span></label>
      <input id="admin-media-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void upload(file);
      }} />
      <p role="status">{status}</p>
    </div>
  );
}
