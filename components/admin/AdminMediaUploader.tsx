'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { completeManagedContentMediaUpload } from '../../app/admin/actions/media';
import { prepareManagedStorageUpload } from '../../app/admin/actions/storage';
import { createBrowserSupabaseClient } from '../../lib/supabase/client';
import { createBrowserId } from '../../src/browser-id';
import { broadcastContentUpdate } from '../../src/content-updates';
import { CONTENT_MEDIA_ACCEPT, CONTENT_MEDIA_BATCH_LIMIT, CONTENT_MEDIA_MAX_MB, contentMediaFileError, uploadMediaItem, type MediaUploadResult } from '../../src/content-media-batch';
import { CONTENT_MEDIA_BUCKET, CONTENT_MEDIA_NAME_LIMIT } from '../../src/content-media-names';
import { ADMIN_ACTION_SETTLED_EVENT } from './useAdminActionRefresh';

type QueueItem = { readonly id: string; readonly file: File; readonly displayName: string } & (
  | { readonly state: 'pending' }
  | { readonly state: 'invalid'; readonly message: string }
  | MediaUploadResult
);

export default function AdminMediaUploader() {
  const router = useRouter();
  const busy = useRef(false);
  const [queue, setQueue] = useState<readonly QueueItem[]>([]);
  const [status, setStatus] = useState('');
  const [selectionStatus, setSelectionStatus] = useState('');
  const [activeId, setActiveId] = useState<string>();
  const pending = queue.filter(({ state }) => state === 'pending');
  const failed = queue.filter(({ state }) => state === 'failed' || state === 'name-failed');
  const done = queue.filter(({ state }) => state === 'done');
  const uploading = activeId !== undefined;

  const addFiles = (files: readonly File[]): void => {
    if (!files.length || busy.current) return;
    const remaining = CONTENT_MEDIA_BATCH_LIMIT - queue.length;
    const additions = files.slice(0, remaining).map((file): QueueItem => {
      const id = createBrowserId();
      const message = contentMediaFileError(file);
      return message ? { id, file, displayName: '', state: 'invalid', message } : { id, file, displayName: '', state: 'pending' };
    });
    setQueue((current) => [...current, ...additions]);
    setSelectionStatus(files.length > remaining
      ? `คิวเต็ม: เพิ่ม ${additions.length} ไฟล์ เหลืออีก ${files.length - remaining} ไฟล์ที่ยังไม่ได้เลือก`
      : '');
  };

  const runBatch = async (items: readonly QueueItem[]): Promise<void> => {
    if (busy.current || !items.length) return;
    busy.current = true;
    let successCount = 0;
    let storageChanged = false;
    try {
      for (const [index, item] of items.entries()) {
        const { id, file, displayName } = item;
        const uploadedPath = item.state === 'name-failed' ? item.uploadedPath : undefined;
        setActiveId(id);
        setStatus(`กำลังดำเนินการ ${index + 1} จาก ${items.length} ไฟล์…`);
        const result = await uploadMediaItem(uploadedPath, async () => {
          const prepared = await prepareManagedStorageUpload({
            bucket: CONTENT_MEDIA_BUCKET, fileName: file.name, mimeType: file.type, bytes: file.size
          });
          if ('error' in prepared) return { error: prepared.error };
          if (!('token' in prepared)) return { error: 'ไม่สามารถเตรียมอัปโหลดรูปได้' };
          const supabase = createBrowserSupabaseClient();
          const { error } = await supabase.storage.from(CONTENT_MEDIA_BUCKET).uploadToSignedUrl(prepared.path, prepared.token, file, {
            cacheControl: prepared.cacheControl, contentType: file.type, upsert: false
          });
          if (error) {
            if (error.status === 413 || error.statusCode === '413' || error.statusCode === 'EntityTooLarge') {
              return { error: `Supabase ปฏิเสธขนาดไฟล์ กรุณาตรวจว่า content-media และขีดจำกัดรวมรองรับ ${CONTENT_MEDIA_MAX_MB} MB` };
            }
            throw error;
          }
          storageChanged = true;
          return { path: prepared.path };
        }, (path) => completeManagedContentMediaUpload(path, file.name, file.type, file.size, displayName.trim()));
        if (result.state === 'done') {
          successCount++;
          storageChanged = true;
        }
        setQueue((current) => current.map((entry) => entry.id === id ? { id, file, displayName, ...result } : entry));
      }
      const failureCount = items.length - successCount;
      setStatus(`สำเร็จ ${successCount} จาก ${items.length} ไฟล์${failureCount ? ` · ต้องลองใหม่ ${failureCount} ไฟล์` : ''}`);
      if (storageChanged) {
        window.dispatchEvent(new Event(ADMIN_ACTION_SETTLED_EVENT));
        broadcastContentUpdate({ scope: 'draft', kind: 'media' });
        router.refresh();
      }
    } finally {
      busy.current = false;
      setActiveId(undefined);
    }
  };

  return (
    <form className="admin-upload" onSubmit={(event) => { event.preventDefault(); void runBatch(pending); }}>
      <label htmlFor="admin-media-file"><strong>อัปโหลดหลายรูป</strong>
        <span>JPEG, PNG หรือ WebP · สูงสุด {CONTENT_MEDIA_MAX_MB} MB ต่อไฟล์ · คิวละไม่เกิน {CONTENT_MEDIA_BATCH_LIMIT} ไฟล์</span>
      </label>
      <input id="admin-media-file" type="file" accept={CONTENT_MEDIA_ACCEPT} multiple disabled={uploading} onChange={(event) => {
        addFiles(Array.from(event.currentTarget.files ?? []));
        event.currentTarget.value = '';
      }} />
      {selectionStatus && <p role="status">{selectionStatus}</p>}
      {queue.length > 0 && <ul className="admin-upload__queue" aria-label="คิวอัปโหลดรูป">
        {queue.map((item) => <li key={item.id} className="admin-upload__item">
          <div className="admin-upload__item-header">
            <p className="admin-upload__filename"><strong>ชื่อไฟล์เดิม: <bdi>{item.file.name}</bdi></strong></p>
            {item.state !== 'done' && <button className="admin-button admin-button--secondary" type="button" disabled={uploading}
              aria-label={`นำ ${item.file.name} ออกจากคิว`}
              onClick={() => { setQueue((current) => current.filter(({ id }) => id !== item.id)); setSelectionStatus(''); }}>
              นำออกจากคิว
            </button>}
          </div>
          {item.state !== 'invalid' && item.state !== 'done' && <label>
            <span>ชื่อแสดงผล (ไม่บังคับ · เว้นว่างเพื่อใช้ชื่อไฟล์เดิม)</span>
            <input type="text" value={item.displayName} maxLength={CONTENT_MEDIA_NAME_LIMIT} disabled={uploading}
              onChange={(event) => {
                const displayName = event.target.value;
                setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, displayName } : entry));
              }} />
          </label>}
          {activeId === item.id ? <p>{item.state === 'name-failed' ? 'กำลังลองบันทึกชื่ออีกครั้ง…' : 'กำลังอัปโหลดและบันทึกชื่อ…'}</p>
            : item.state === 'done' ? <p className="admin-upload__filename">อัปโหลดและบันทึกชื่อแล้ว: <bdi>{item.displayName.trim() || item.file.name}</bdi></p>
            : item.state === 'pending' ? <p>รออัปโหลด</p>
            : <p className="admin-action-message is-error">{item.state === 'name-failed' ? 'อัปโหลดไฟล์แล้ว แต่ยังบันทึกชื่อไม่ได้: ' : ''}{item.message}</p>}
        </li>)}
      </ul>}
      <div className="admin-upload__actions">
        <button className="admin-button" type="submit" disabled={uploading || !pending.length}>
          {uploading ? 'กำลังดำเนินการ…' : `อัปโหลดและบันทึกชื่อ${pending.length ? ` (${pending.length} ไฟล์)` : ''}`}
        </button>
        {failed.length > 0 && <button className="admin-button admin-button--secondary" type="button" disabled={uploading}
          onClick={() => { void runBatch(failed); }}>ลองใหม่เฉพาะที่ไม่สำเร็จ ({failed.length})</button>}
        {done.length > 0 && <button className="admin-button admin-button--secondary" type="button" disabled={uploading}
          onClick={() => { setQueue((current) => current.filter(({ state }) => state !== 'done')); setSelectionStatus(''); }}>ล้างรายการที่สำเร็จ</button>}
      </div>
      {status && <p role="status" className="admin-upload__filename">{status}</p>}
    </form>
  );
}
