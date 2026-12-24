'use client';

import { useActionState } from 'react';
import { changeAdminPasswordAction, recoverAdminPasswordAction } from '../../app/admin/actions/password';

function PasswordFields() {
  return <>
    <label><span>รหัสผ่านใหม่</span><input type="password" name="newPassword" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    <label><span>ยืนยันรหัสผ่านใหม่</span><input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
  </>;
}

function PasswordCodeField() {
  return <label><span>รหัสยืนยัน 6 หลักจากอีเมล</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></label>;
}

export function AdminPasswordRecoveryForm() {
  const [state, action, pending] = useActionState(recoverAdminPasswordAction, {});
  return <>
    <form key={state.email ?? 'request'} action={action} className="admin-login__form">
      <label><span>อีเมล</span><input type="email" name="email" autoComplete="username" maxLength={254} defaultValue={state.email} readOnly={!!state.email} required /></label>
      {state.email ? <>
        <PasswordCodeField />
        <PasswordFields />
        <button name="intent" value="reset" type="submit" disabled={pending}>ตั้งรหัสผ่านใหม่</button>
      </> : <button name="intent" value="request" type="submit" disabled={pending}>ขอรหัสกู้รหัสผ่าน</button>}
      {pending && <p role="status">กำลังดำเนินการ…</p>}
      {state.message && <p className={state.error ? 'admin-form-error' : 'admin-auth-note'} role={state.error ? 'alert' : 'status'}>{state.message}</p>}
    </form>
    {state.email && <>
      <form action={action} className="admin-login__form">
        <input type="hidden" name="email" value={state.email} />
        <button name="intent" value="request" type="submit" disabled={pending}>ส่งรหัสใหม่</button>
      </form>
      <a href="/admin/forgot-password">ใช้อีเมลอื่น</a>
    </>}
  </>;
}

export function AdminChangePasswordForm() {
  const [state, action, pending] = useActionState(changeAdminPasswordAction, {});
  return <>
    {state.email && <form action={action} className="admin-login__form">
      <input type="hidden" name="intent" value="change" />
      <PasswordCodeField />
      <label><span>รหัสผ่านปัจจุบัน</span><input type="password" name="currentPassword" autoComplete="current-password" maxLength={72} required /></label>
      <PasswordFields />
      <button type="submit" disabled={pending}>เปลี่ยนรหัสผ่าน</button>
    </form>}
    <form action={action} className="admin-login__form">
      <input type="hidden" name="intent" value="request" />
      <button type="submit" disabled={pending}>{state.email ? 'ส่งรหัสใหม่' : 'ส่งรหัสยืนยันไปยังอีเมลของบัญชี'}</button>
    </form>
    {pending && <p role="status">กำลังดำเนินการ…</p>}
    {state.message && <p className={state.error ? 'admin-form-error' : 'admin-auth-note'} role={state.error ? 'alert' : 'status'}>{state.message}</p>}
  </>;
}
