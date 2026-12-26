'use client';

import { useActionState } from 'react';
import { manageManagerHandoverAction } from '../../app/admin/actions/manager-handover';
import type { ManagerHandover } from '../../src/server/admin-access';
import type { AdminActionState } from '../../src/server/admin-action-shared';

const initialState: AdminActionState = { status: 'idle', message: '' };
const dateFormat = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

export interface AdminHandoverCandidate { readonly userId: string; readonly email: string; readonly displayName: string; readonly eligibleForHandover: boolean }

export function AdminManagerHandover({ admins, offer, currentUserId }: {
  readonly admins: readonly AdminHandoverCandidate[]; readonly offer: ManagerHandover | null; readonly currentUserId: string;
}) {
  const [state, action, pending] = useActionState(manageManagerHandoverAction, initialState);
  const candidates = admins.filter((admin) => admin.userId !== currentUserId && admin.eligibleForHandover);
  const incoming = offer?.recipientId === currentUserId;
  const partyId = incoming ? offer?.senderId : offer?.recipientId;
  const party = admins.find((admin) => admin.userId === partyId);
  const partyLabel = party?.email || party?.displayName || 'บัญชีที่ระบุในคำขอ';
  const password = <label><span>รหัสผ่านปัจจุบันของคุณ</span><input type="password" name="currentPassword" autoComplete="current-password" maxLength={72} required /></label>;
  return <details className="admin-manager-handover" open={offer ? true : undefined}>
    <summary>{incoming ? 'มีคำขอส่งมอบสิทธิ์ถึงคุณ' : 'ส่งมอบสิทธิ์ผู้จัดการบัญชี'}</summary>
    {offer ? <>
      <p>{incoming ? 'ส่งจาก' : 'รอการยอมรับจาก'} <strong>{partyLabel}</strong> ถึง <time dateTime={offer.expiresAt}>{dateFormat.format(new Date(offer.expiresAt))}</time></p>
      {incoming && <form action={action} className="admin-manager-handover__form">
        <p>เมื่อยอมรับ คุณจะจัดการบัญชีได้ และผู้ส่งจะกลับเป็น Admin ทั่วไป ไฟล์และเนื้อหาไม่เปลี่ยน</p>
        <input type="hidden" name="operation" value="accept" /><input type="hidden" name="offerId" value={offer.id} />
        {password}<button className="admin-button" disabled={pending}>ยอมรับสิทธิ์ผู้จัดการบัญชี</button>
      </form>}
      <form action={action} className="admin-manager-handover__form">
        <input type="hidden" name="operation" value={incoming ? 'decline' : 'cancel'} /><input type="hidden" name="offerId" value={offer.id} />
        <button className="admin-button admin-button--secondary" disabled={pending}>{incoming ? 'ปฏิเสธการส่งมอบ' : 'ยกเลิกคำขอส่งมอบ'}</button>
      </form>
    </> : candidates.length > 0 ? <form action={action} className="admin-manager-handover__form">
      <p>ผู้รับต้องกดยอมรับในหน้านี้ภายใน 24 ชั่วโมง ระหว่างรอคุณยังเป็นผู้จัดการบัญชี</p>
      <input type="hidden" name="operation" value="offer" />
      <label><span>เลือก Admin ผู้รับสิทธิ์</span><select name="recipientId" defaultValue="" required>
        <option value="" disabled>เลือกบัญชี</option>
        {candidates.map(({ userId, email, displayName }) => <option key={userId} value={userId}>{displayName} ({email})</option>)}
      </select></label>
      {password}<button className="admin-button" disabled={pending}>ส่งคำขอส่งมอบ</button>
    </form> : <p>ยังไม่มี Admin คนอื่นที่ใช้งานได้และยืนยันอีเมลแล้ว</p>}
    {pending && <p role="status">กำลังดำเนินการ…</p>}
    {state.message && <p className={`admin-action-message is-${state.status}`} role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
  </details>;
}
