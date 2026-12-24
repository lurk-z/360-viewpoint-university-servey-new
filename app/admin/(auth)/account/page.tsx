import { redirect } from 'next/navigation';
import { logoutAction } from '../../actions/auth';
import { ExistingAdminAccessRequestForm } from '../../../../components/admin/AdminRegistrationForm';
import { getOwnAdminAccessStatus, isAdminRegistrationAvailable } from '../../../../src/server/admin-access';
import { getAdminSession, getAuthenticatedUserId } from '../../../../src/server/auth';
import { createServerSupabaseClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminAccountPage() {
  const userId = await getAuthenticatedUserId();
  if (!userId) redirect('/admin/login');
  if (await getAdminSession()) redirect('/admin');
  const auth = await createServerSupabaseClient().then((client) => client.auth.getUser()).catch(() => null);
  if (!auth?.data.user || auth.error || auth.data.user.id !== userId) redirect('/admin/login');
  const [status, available] = await Promise.all([
    getOwnAdminAccessStatus(userId).catch(() => 'unavailable' as const),
    isAdminRegistrationAvailable()
  ]);
  return (
    <main className="admin-login">
      <section className="admin-login__card">
        <p>CONTENT MANAGEMENT SYSTEM</p>
        <h1>สถานะคำขอเป็นผู้ดูแล</h1>
        {status === 'pending' && <span>รอ Admin อนุมัติ คุณยังไม่สามารถเข้าหน้าจัดการข้อมูลได้</span>}
        {status === 'rejected' && <span>คำขอไม่ได้รับอนุมัติ หากมีข้อสงสัยกรุณาติดต่อ Admin</span>}
        {status === 'revoked' && <span>บัญชีนี้ถูกถอนสิทธิ์ Admin คุณยังจัดการรหัสผ่านได้ หากต้องการกลับมาจัดการระบบ กรุณาติดต่อ Admin เพื่อคืนสิทธิ์</span>}
        {status === 'approved' && <span>มีผลอนุมัติแล้ว แต่ยังตรวจสิทธิ์ไม่สำเร็จ กรุณาเข้าสู่ระบบอีกครั้งหรือติดต่อ Admin</span>}
        {status === 'unavailable' && <span>ยังตรวจสถานะไม่ได้ กรุณาลองใหม่ภายหลังหรือติดต่อ Admin</span>}
        {status === null && (available ? <>
          <span>ยังไม่มีคำขอสำหรับบัญชีนี้ ส่งคำขอใหม่โดยไม่ต้องสมัครบัญชีซ้ำ</span>
          <ExistingAdminAccessRequestForm />
        </> : <span>บัญชีนี้ยังไม่มีสิทธิ์ Admin และขณะนี้ยังไม่เปิดรับคำขอ</span>)}
        {status === 'pending' && <a href="/admin/account">ตรวจสถานะอีกครั้ง</a>}
        <a href="/admin/change-password">เปลี่ยนรหัสผ่าน</a>
        <form action={logoutAction} className="admin-login__form"><button type="submit">ออกจากระบบ</button></form>
        <a href="/">← กลับไปหน้าทัวร์</a>
      </section>
    </main>
  );
}
