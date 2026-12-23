import { redirect } from 'next/navigation';
import { AdminRegistrationForm } from '../../../../components/admin/AdminRegistrationForm';
import { isAdminRegistrationAvailable } from '../../../../src/server/admin-access';
import { getAuthenticatedUserId } from '../../../../src/server/auth';

export const dynamic = 'force-dynamic';

export default async function AdminRegisterPage() {
  if (await getAuthenticatedUserId()) redirect('/admin/account');
  const available = await isAdminRegistrationAvailable();
  return (
    <main className="admin-login">
      <section className="admin-login__card">
        <p>CONTENT MANAGEMENT SYSTEM</p>
        <h1>สมัครเป็นผู้ดูแล</h1>
        <span>ยืนยันอีเมลและรอ Admin อนุมัติก่อน จึงจะเข้าไปจัดการข้อมูลได้</span>
        {available ? <AdminRegistrationForm /> : <p className="admin-auth-note">ขณะนี้ยังไม่เปิดรับสมัครบนเว็บไซต์นี้</p>}
        <a href="/admin/login">← กลับไปเข้าสู่ระบบ</a>
      </section>
    </main>
  );
}
