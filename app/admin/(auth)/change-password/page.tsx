import { redirect } from 'next/navigation';
import { AdminChangePasswordForm } from '../../../../components/admin/AdminPasswordForms';
import { createServerSupabaseClient } from '../../../../lib/supabase/server';
import { isAdminAuthOriginAllowed } from '../../../../src/server/admin-access';
import { getAdminSession } from '../../../../src/server/auth';

export const dynamic = 'force-dynamic';

export default async function AdminChangePasswordPage() {
  const auth = await createServerSupabaseClient().then((client) => client.auth.getUser()).catch(() => null);
  if (!auth?.data.user || auth.error) redirect('/admin/login');
  const [admin, available] = await Promise.all([getAdminSession(), isAdminAuthOriginAllowed()]);
  return <main className="admin-login"><section className="admin-login__card">
    <p>CONTENT MANAGEMENT SYSTEM</p><h1>เปลี่ยนรหัสผ่าน</h1>
    <span>ขอรหัส 6 หลักจากอีเมลของบัญชี แล้วกรอกพร้อมรหัสผ่านเดิมและรหัสผ่านใหม่ เมื่อเปลี่ยนสำเร็จให้เข้าสู่ระบบใหม่</span>
    {available && auth.data.user.email_confirmed_at ? <AdminChangePasswordForm /> : <p className="admin-auth-note">ไม่สามารถเปลี่ยนรหัสผ่านบนเว็บไซต์นี้ได้ กรุณาตรวจการยืนยันอีเมลหรือติดต่อผู้ดูแล</p>}
    <a href={admin ? '/admin' : '/admin/account'}>← กลับหน้าบัญชี</a>
  </section></main>;
}
