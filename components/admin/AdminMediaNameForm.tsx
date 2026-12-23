'use client';

import { useActionState, useState } from 'react';
import { setMediaDisplayNameAction } from '../../app/admin/actions/media';
import { CONTENT_MEDIA_NAME_LIMIT, type ContentMediaFile } from '../../src/content-media-names';
import type { AdminActionState } from '../../src/server/admin-action-shared';
import { useAdminActionRefresh } from './useAdminActionRefresh';

export default function AdminMediaNameForm({ item }: { readonly item: ContentMediaFile }) {
  const [name, setName] = useState(item.displayName ?? '');
  const initial: AdminActionState = { status: 'idle', message: '' };
  const [state, action, pending] = useActionState(
    async (_state: AdminActionState, data: FormData) => setMediaDisplayNameAction(data),
    initial
  );
  useAdminActionRefresh(state, { scope: 'draft', kind: 'media', id: item.path });

  return <details className="admin-media-name-editor" onToggle={(event) => {
    if (event.currentTarget.open) setName(item.displayName ?? '');
  }}>
    <summary>ตั้งชื่อแสดงผล</summary>
    <form action={action}>
      <input type="hidden" name="objectId" value={item.objectId} />
      <input type="hidden" name="path" value={item.path} />
      <label>
        <span>ชื่อสำหรับค้นหารูป</span>
        <input type="text" name="displayName" value={name} onChange={(event) => setName(event.target.value)}
          maxLength={CONTENT_MEDIA_NAME_LIMIT} placeholder="เว้นว่างเพื่อใช้ชื่อเดิม" />
      </label>
      <button className="admin-button admin-button--secondary" type="submit" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึกชื่อ'}</button>
      {state.status !== 'idle' && <p className={`admin-action-message is-${state.status}`} role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
    </form>
  </details>;
}
