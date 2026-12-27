'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { completeManagedContentMediaUpload } from '../../app/admin/actions/media';
import { prepareManagedStorageUpload } from '../../app/admin/actions/storage';
import { createBrowserSupabaseClient } from '../../lib/supabase/client';
import { broadcastContentUpdate } from '../../src/content-updates';
import { CONTENT_MEDIA_BUCKET, CONTENT_MEDIA_NAME_LIMIT } from '../../src/content-media-names';
import { ADMIN_ACTION_SETTLED_EVENT } from './useAdminActionRefresh';

export default function AdminMediaUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File>();
  const [displayName, setDisplayName] = useState('');
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File, label: string): Promise<void> => {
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
      const savedName = await completeManagedContentMediaUpload(prepared.path, file.name, file.type, file.size, label).catch(() => null);
      setStatus(savedName?.status === 'success'
        ? `อัปโหลดแล้ว: ${label || file.name}`
        : `อัปโหลดไฟล์แล้ว แต่ยังบันทึกชื่อไม่ได้${savedName?.message ? `: ${savedName.message}` : ''} ไม่ต้องอัปโหลดซ้ำ`);
      setSelectedFile(undefined);
      setDisplayName('');
      if (inputRef.current) inputRef.current.value = '';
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
    <form className="admin-upload" onSubmit={(event) => {
      event.preventDefault();
      if (selectedFile && !uploading) void upload(selectedFile, displayName.trim());
    }}>
      <label htmlFor="admin-media-file"><strong>อัปโหลดรูป</strong><span>JPEG, PNG หรือ WebP · สูงสุด 5 MB</span></label>
      <input ref={inputRef} id="admin-media-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => {
        setSelectedFile(event.currentTarget.files?.[0]);
        setStatus('');
      }} />
      {selectedFile && <p className="admin-upload__filename">ชื่อไฟล์เดิม: <bdi>{selectedFile.name}</bdi></p>}
      <label><strong>ชื่อแสดงผลในคลังรูป (ไม่บังคับ)</strong><span>ใช้ภาษาไทยได้ · เว้นว่างเพื่อใช้ชื่อไฟล์เดิม</span>
        <input type="text" value={displayName} maxLength={CONTENT_MEDIA_NAME_LIMIT} disabled={uploading}
          placeholder="เช่น อาคารคณะเทคโนโลยีฯ มุมด้านหน้า" onChange={(event) => setDisplayName(event.target.value)} />
      </label>
      <button className="admin-button" type="submit" disabled={uploading || !selectedFile}>{uploading ? 'กำลังอัปโหลด…' : 'อัปโหลดและบันทึกชื่อ'}</button>
      {status && <p role="status" className="admin-upload__filename">{status}</p>}
    </form>
  );
}
