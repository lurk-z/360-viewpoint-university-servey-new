import { AdminPasswordRecoveryForm } from '../../../../components/admin/AdminPasswordForms';
import { isAdminAuthOriginAllowed } from '../../../../src/server/admin-access';

export const dynamic = 'force-dynamic';

export default async function AdminForgotPasswordPage() {
  return <main className="admin-login"><section className="admin-login__card">
    <p>CONTENT MANAGEMENT SYSTEM</p><h1>ลืมรหัสผ่าน</h1>
    <span>ขอรหัส 6 หลักทางอีเมล แล้วนำมากรอกในหน้านี้เพื่อตั้งรหัสผ่านใหม่</span>
    {await isAdminAuthOriginAllowed() ? <AdminPasswordRecoveryForm /> : <p className="admin-auth-note">ยังไม่เปิดกู้รหัสผ่านบนเว็บไซต์นี้ กรุณาติดต่อผู้ดูแล</p>}
    <a href="/admin/login">← กลับไปเข้าสู่ระบบ</a>
  </section></main>;
}
