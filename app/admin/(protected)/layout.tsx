import type { ReactNode } from 'react';
import { requireAdmin } from '../../../src/server/auth';
import { logoutAction } from '../actions/auth';
import AdminLiveRefresh from '../../../components/admin/AdminLiveRefresh';
import AdminNavigation from '../../../components/admin/AdminNavigation';
import AdminToastRegion from '../../../components/admin/AdminToastRegion';

export const dynamic = 'force-dynamic';

const links = [
  ['ภาพรวม', '/admin'],
  ['คณะ', '/admin/faculties'],
  ['หลักสูตร', '/admin/programs'],
  ['กิจกรรม', '/admin/activities'],
  ['สถานที่สำคัญ', '/admin/places'],
  ['โครงสร้างทัวร์', '/admin/tour'],
  ['Media', '/admin/media'],
  ['สถานะระบบ', '/admin/system'],
  ['คู่มือ', '/admin/help'],
  ['สำรองข้อมูล', '/admin/backup'],
  ['ประวัติระบบ', '/admin/audit'],
  ['ผู้ใช้งาน', '/admin/users']
] as const;

export default async function ProtectedAdminLayout({ children }: { readonly children: ReactNode }) {
  const session = await requireAdmin();
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/admin"><img src="/mainimages/Logo_FitM/FITM_LOGO.png" alt="FITM" width={200} height={117} /><span>Tour CMS</span></a>
        <AdminNavigation links={links} />
        <footer>
          <span>{session.displayName || session.email}</span>
          <strong>Admin</strong>
          <a href="/admin/change-password">เปลี่ยนรหัสผ่าน</a>
          <form action={logoutAction}><button type="submit">ออกจากระบบ</button></form>
          <a href="/?preview=admin" target="_blank">เปิดหน้าทัวร์แบบสด ↗</a>
        </footer>
      </aside>
      <main className="admin-main"><AdminLiveRefresh>{children}</AdminLiveRefresh><AdminToastRegion /></main>
    </div>
  );
}
