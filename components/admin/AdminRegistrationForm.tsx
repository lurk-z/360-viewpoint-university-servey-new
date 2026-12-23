'use client';

import { useActionState } from 'react';
import { registerAdminAction, requestAdminAccessAction } from '../../app/admin/actions/registration';
import type { AdminActionState } from '../../src/server/admin-action-shared';

const requestState: AdminActionState = { status: 'idle', message: '' };

export function AdminRegistrationForm() {
  const [state, action, pending] = useActionState(registerAdminAction, {});
  return (
    <form action={action} className="admin-login__form">
      {state.message && <p role={state.error ? 'alert' : 'status'} className={state.error ? 'admin-form-error' : 'admin-auth-note'}>{state.message}</p>}
      {state.email ? <>
        <p className="admin-auth-note">อีเมล: <strong>{state.email}</strong></p>
        <input type="hidden" name="email" value={state.email} />
        <label><span>รหัสยืนยันจากอีเมล</span><input name="code" inputMode="numeric" maxLength={10} autoComplete="one-time-code" required /></label>
        <button name="intent" value="verify" disabled={pending}>ยืนยันอีเมลและส่งคำขอ</button>
        <button className="admin-button admin-button--secondary" name="intent" value="resend" formNoValidate disabled={pending}>ส่งรหัสอีกครั้ง</button>
      </> : <>
        <label><span>ชื่อที่แสดง</span><input name="displayName" autoComplete="name" maxLength={100} required /></label>
        <label><span>อีเมล</span><input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label><span>รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</span><input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        <label><span>ยืนยันรหัสผ่าน</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        <button name="intent" value="register" disabled={pending}>ส่งรหัสยืนยันอีเมล</button>
      </>}
      {pending && <p className="admin-auth-note" role="status">กำลังดำเนินการ…</p>}
    </form>
  );
}

export function ExistingAdminAccessRequestForm() {
  const [state, action, pending] = useActionState(requestAdminAccessAction, requestState);
  return (
    <form action={action} className="admin-login__form">
      <label><span>ชื่อที่แสดง</span><input name="displayName" autoComplete="name" maxLength={100} required /></label>
      <button type="submit" disabled={pending}>{pending ? 'กำลังส่งคำขอ…' : 'ส่งคำขอเป็น Admin'}</button>
      {state.message && <p className="admin-form-error" role="alert">{state.message}</p>}
    </form>
  );
}
