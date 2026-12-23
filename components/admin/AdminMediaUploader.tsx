'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { recordMediaOriginalNameAction } from '../../app/admin/actions/media';
import { createBrowserSupabaseClient } from '../../lib/supabase/client';
import { broadcastContentUpdate } from '../../src/content-updates';
import { CONTENT_MEDIA_BUCKET } from '../../src/content-media-names';
import { ADMIN_ACTION_SETTLED_EVENT } from './useAdminActionRefresh';
import { createBrowserId } from '../../src/browser-id';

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
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
      const path = `${Date.now()}-${createBrowserId()}-${safeName}`;
      const supabase = createBrowserSupabaseClient();
      const { data, error } = await supabase.storage.from(CONTENT_MEDIA_BUCKET).upload(path, file, {
        cacheControl: '3600',
        upsert: false
      });
      if (error) throw error;
      const nameForm = new FormData();
      nameForm.set('objectId', data.id);
      nameForm.set('path', data.path);
      nameForm.set('originalName', file.name);
      const savedName = await recordMediaOriginalNameAction(nameForm).catch(() => null);
      setStatus(savedName?.status === 'success'
        ? 'อัปโหลดและบันทึกชื่อไฟล์แล้ว'
        : 'อัปโหลดสำเร็จ แต่ยังบันทึกชื่อไฟล์เดิมไม่ได้ สามารถตั้งชื่อแสดงผลภายหลังโดยไม่ต้องอัปโหลดซ้ำ');
      window.dispatchEvent(new Event(ADMIN_ACTION_SETTLED_EVENT));
      broadcastContentUpdate({ scope: 'draft', kind: 'media', id: data.path });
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
