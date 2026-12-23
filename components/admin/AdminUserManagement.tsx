'use client';

import { useActionState } from 'react';
import { decideAdminAccessAction } from '../../app/admin/actions/users';
import type { AdminAccessRequest } from '../../src/admin-registration';
import type { AdminActionState } from '../../src/server/admin-action-shared';

const initialState: AdminActionState = { status: 'idle', message: '' };
const labels = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ไม่อนุมัติ' } as const;
const dateFormat = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

function AccessRequestRow({ request, canDecide }: { readonly request: AdminAccessRequest; readonly canDecide: boolean }) {
  const [state, action, pending] = useActionState(decideAdminAccessAction, initialState);
  const time = request.decidedAt ?? request.createdAt;
  return (
    <article>
      <div><strong>{request.displayName}</strong><span>{request.email}</span><span>{labels[request.status]} · <time dateTime={time}>{dateFormat.format(new Date(time))}</time></span></div>
      {request.status === 'pending' && canDecide && (
        <form action={action} onSubmit={(event) => {
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          if (submitter?.value === 'approve' && !window.confirm('อนุมัติให้บัญชีนี้มีสิทธิ์ Admin ทุกเมนูหรือไม่?')) event.preventDefault();
        }}>
          <input type="hidden" name="userId" value={request.userId} />
          <button className="admin-button" name="decision" value="approve" disabled={pending}>อนุมัติให้เป็น Admin</button>
          <button className="admin-button admin-button--secondary" name="decision" value="reject" disabled={pending}>ปฏิเสธคำขอ</button>
          {pending && <span role="status">กำลังบันทึก…</span>}
          {state.message && <p className={`admin-action-message is-${state.status}`} role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
        </form>
      )}
    </article>
  );
}

export default function AdminUserManagement({ admins, requests, canDecide }: {
  readonly admins: readonly { userId: string; email: string; displayName: string }[];
  readonly requests: readonly AdminAccessRequest[];
  readonly canDecide: boolean;
}) {
  const pending = requests.filter((request) => request.status === 'pending');
  const decided = requests.filter((request) => request.status !== 'pending');
  return (
    <div className="admin-user-management">
      <section aria-labelledby="pending-admin-requests">
        <h2 id="pending-admin-requests">คำขอเป็นผู้ดูแล ({pending.length})</h2>
        {!canDecide && <p className="admin-alert">ยังไม่เปิดรับสมัครและจัดการคำขอบนโดเมนนี้ ให้ตรวจ Migration, HTTPS และการตั้งค่าระบบสมัครก่อน</p>}
        <div className="admin-user-list">
          {pending.length ? pending.map((request) => <AccessRequestRow key={request.userId} request={request} canDecide={canDecide} />) : <p>ไม่มีคำขอรออนุมัติ</p>}
        </div>
      </section>
      <section aria-labelledby="current-admins">
        <h2 id="current-admins">บัญชี Admin</h2>
        <div className="admin-user-list">{admins.map((admin) => (
          <article key={admin.userId}><div><strong>{admin.displayName || admin.email || 'ไม่ระบุชื่อ'}</strong><span>{admin.email}</span></div><strong>Admin</strong></article>
        ))}</div>
      </section>
      {decided.length > 0 && <details>
        <summary>ผลคำขอล่าสุด</summary>
        <div className="admin-user-list">{decided.map((request) => <AccessRequestRow key={request.userId} request={request} canDecide={false} />)}</div>
      </details>}
    </div>
  );
}
