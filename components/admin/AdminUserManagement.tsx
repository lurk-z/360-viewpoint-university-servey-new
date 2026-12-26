'use client';

import { useActionState } from 'react';
import { decideAdminAccessAction, manageCmsAccountAction } from '../../app/admin/actions/users';
import type { AdminAccessRequest } from '../../src/admin-registration';
import type { ManagerHandover } from '../../src/server/admin-access';
import type { AdminActionState } from '../../src/server/admin-action-shared';
import AdminAccountStorageReport from './AdminAccountStorageReport';
import { AdminManagerHandover, type AdminHandoverCandidate } from './AdminManagerHandover';

const initialState: AdminActionState = { status: 'idle', message: '' };
const labels = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ไม่อนุมัติ', revoked: 'ถูกถอนสิทธิ์' } as const;
const dateFormat = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

function AccountOperation({ userId, operation, email }: {
  readonly userId: string;
  readonly operation: 'revoke' | 'restore' | 'delete';
  readonly email: string;
}) {
  const [state, action, pending] = useActionState(manageCmsAccountAction, initialState);
  const label = operation === 'revoke' ? 'ถอนสิทธิ์ Admin' : operation === 'restore' ? 'คืนสิทธิ์ Admin' : 'ลบบัญชีถาวร';
  const form = <form action={action} onSubmit={(event) => {
    if (operation !== 'delete' && !window.confirm(`${label} สำหรับ ${email || 'บัญชีนี้'} หรือไม่?`)) event.preventDefault();
  }}>
    <input type="hidden" name="userId" value={userId} />
    {operation === 'delete' && <>
      <p>ลบแล้วกู้บัญชีเดิมไม่ได้ ไฟล์และเนื้อหาทัวร์จะไม่ถูกลบ</p>
      <label><span>พิมพ์อีเมลบัญชีที่จะลบ ({email})</span><input type="email" name="confirmEmail" autoComplete="off" maxLength={254} required /></label>
      <label><span>รหัสผ่านของคุณ (ผู้ดำเนินการ)</span><input type="password" name="currentPassword" autoComplete="current-password" maxLength={72} required /></label>
    </>}
    <button type="submit" className={`admin-button${operation === 'restore' ? '' : ' admin-button--danger'}`} name="operation" value={operation} disabled={pending}>
      {pending ? 'กำลังดำเนินการ…' : label}
    </button>
    {state.message && <p className={`admin-action-message is-${state.status}`} role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
  </form>;
  return operation === 'delete' ? <details className="admin-account-delete"><summary>{label}</summary>{form}</details> : form;
}

function AccessRequestRow({ request, canDecide, canManage }: { readonly request: AdminAccessRequest; readonly canDecide: boolean; readonly canManage: boolean }) {
  const [state, action, pending] = useActionState(decideAdminAccessAction, initialState);
  const time = request.decidedAt ?? request.createdAt;
  return (
    <article>
      <div><strong>{request.displayName}</strong><span>{request.email}</span><span>{labels[request.status]} · <time dateTime={time}>{dateFormat.format(new Date(time))}</time></span></div>
      {request.status === 'pending' && canDecide && (
        <form action={action} onSubmit={(event) => {
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          if (submitter?.value === 'approve' && !window.confirm('อนุมัติให้บัญชีนี้เป็น Admin สำหรับจัดการเนื้อหาและทัวร์หรือไม่?')) event.preventDefault();
        }}>
          <input type="hidden" name="userId" value={request.userId} />
          <button className="admin-button" name="decision" value="approve" disabled={pending}>อนุมัติให้เป็น Admin</button>
          <button className="admin-button admin-button--secondary" name="decision" value="reject" disabled={pending}>ปฏิเสธคำขอ</button>
          {pending && <span role="status">กำลังบันทึก…</span>}
          {state.message && <p className={`admin-action-message is-${state.status}`} role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
        </form>
      )}
      {canManage && request.status !== 'approved' && <div className="admin-account-operations">
        {request.status === 'revoked' && <AccountOperation userId={request.userId} operation="restore" email={request.email} />}
        <AdminAccountStorageReport userId={request.userId} />
        <AccountOperation userId={request.userId} operation="delete" email={request.email} />
      </div>}
    </article>
  );
}

export default function AdminUserManagement({ admins, requests, managementAvailable, accountManager, currentUserId, managerId, handoverAvailable, handover }: {
  readonly admins: readonly AdminHandoverCandidate[];
  readonly requests: readonly AdminAccessRequest[];
  readonly managementAvailable: boolean;
  readonly accountManager: boolean;
  readonly currentUserId: string;
  readonly managerId: string | null;
  readonly handoverAvailable: boolean;
  readonly handover: ManagerHandover | null;
}) {
  const canManage = managementAvailable && accountManager;
  const pending = requests.filter((request) => request.status === 'pending');
  const revoked = requests.filter((request) => request.status === 'revoked');
  const decided = requests.filter((request) => request.status === 'approved' || request.status === 'rejected');
  return (
    <div className="admin-user-management">
      <section aria-labelledby="pending-admin-requests">
        <h2 id="pending-admin-requests">คำขอเป็นผู้ดูแล ({pending.length})</h2>
        {!managementAvailable ? <p className="admin-alert">ยังจัดการบัญชีบนเว็บนี้ไม่ได้ กรุณาตรวจโดเมน HTTPS และ Migration ผู้จัดการบัญชีในหน้าสถานะระบบ</p>
          : !accountManager ? <p className="admin-auth-note">หน้านี้อ่านได้อย่างเดียว เฉพาะผู้จัดการบัญชีที่ตั้งไว้จึงจะอนุมัติ ถอนสิทธิ์ คืนสิทธิ์ หรือลบบัญชีได้</p>
          : <p className="admin-auth-note">คุณกำลังใช้งานในฐานะผู้จัดการบัญชี</p>}
        <div className="admin-user-list">
          {pending.length ? pending.map((request) => <AccessRequestRow key={request.userId} request={request} canDecide={canManage && request.userId !== currentUserId} canManage={canManage && request.userId !== currentUserId} />) : <p>ไม่มีคำขอรออนุมัติ</p>}
        </div>
      </section>
      <section aria-labelledby="current-admins">
        <h2 id="current-admins">บัญชี Admin</h2>
        {handoverAvailable && (canManage || handover) && <AdminManagerHandover admins={admins} offer={handover} currentUserId={currentUserId} />}
        {canManage && !handoverAvailable && <p className="admin-auth-note">การส่งมอบสิทธิ์ยังไม่พร้อม กรุณาตรวจ Migration ในหน้าสถานะระบบ</p>}
        <div className="admin-user-list">{admins.map((admin) => (
          <article key={admin.userId}><div><strong>{admin.displayName || admin.email || 'ไม่ระบุชื่อ'}</strong><span>{admin.email}</span>{managerId === admin.userId && <strong>ผู้จัดการบัญชี</strong>}</div>
            {admin.userId === currentUserId ? <strong>{accountManager ? 'บัญชีผู้จัดการของคุณ' : 'บัญชีของคุณ'}</strong> : canManage && <div className="admin-account-operations">
              <AdminAccountStorageReport userId={admin.userId} />
              <AccountOperation userId={admin.userId} operation="revoke" email={admin.email} />
            </div>}
          </article>
        ))}</div>
      </section>
      {revoked.length > 0 && <section aria-labelledby="revoked-admins">
        <h2 id="revoked-admins">บัญชีที่ถูกถอนสิทธิ์</h2>
        <div className="admin-user-list">{revoked.map((request) => <AccessRequestRow key={request.userId} request={request} canDecide={false} canManage={canManage && request.userId !== currentUserId} />)}</div>
      </section>}
      {decided.length > 0 && <details>
        <summary>ผลคำขอล่าสุด</summary>
        <div className="admin-user-list">{decided.map((request) => <AccessRequestRow key={request.userId} request={request} canDecide={false} canManage={canManage && request.userId !== currentUserId} />)}</div>
      </details>}
    </div>
  );
}
