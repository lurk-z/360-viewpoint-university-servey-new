import { createAdminSupabaseClient } from '../../../../lib/supabase/admin';
import { requireAdmin } from '../../../../src/server/auth';
import { isAdminAccountManagementAvailable, isCmsAccountManager, isManagerHandoverAvailable, loadAccountManagerId, loadManagerHandover } from '../../../../src/server/admin-access';
import { isAdminAccessStatus, type AdminAccessRequest } from '../../../../src/admin-registration';
import AdminUserManagement from '../../../../components/admin/AdminUserManagement';

export default async function AdminUsersPage() {
  const session = await requireAdmin();
  const supabase = createAdminSupabaseClient();
  const [profiles, pending, revoked, recent, managementAvailable, accountManager, handoverAvailable] = await Promise.all([
    supabase.from('admin_profiles').select('user_id,display_name').eq('role', 'admin').order('created_at'),
    supabase.from('admin_access_requests').select('user_id,email,display_name,status,created_at,decided_at')
      .eq('status', 'pending').order('created_at'),
    supabase.from('admin_access_requests').select('user_id,email,display_name,status,created_at,decided_at')
      .eq('status', 'revoked').order('decided_at', { ascending: false }),
    supabase.from('admin_access_requests').select('user_id,email,display_name,status,created_at,decided_at')
      .in('status', ['approved', 'rejected']).order('decided_at', { ascending: false }).limit(20),
    isAdminAccountManagementAvailable(), isCmsAccountManager(session.userId), isManagerHandoverAvailable()
  ]);
  const admins = await Promise.all((profiles.data ?? []).map(async (profile) => {
    const { data } = await supabase.auth.admin.getUserById(profile.user_id);
    const user = data.user;
    return { userId: String(profile.user_id), displayName: String(profile.display_name), email: user?.email ?? '',
      eligibleForHandover: Boolean(user?.email && user.email_confirmed_at && !user.deleted_at && (!user.banned_until || Date.parse(user.banned_until) <= Date.now())) };
  }));
  const [handover, managerId] = await Promise.all(handoverAvailable
    ? [loadManagerHandover(session.userId), loadAccountManagerId(session.userId)] as const : [null, null] as const);
  const requests: AdminAccessRequest[] = [...(pending.data ?? []), ...(revoked.data ?? []), ...(recent.data ?? [])].flatMap((row) => isAdminAccessStatus(row.status) ? [{
    userId: String(row.user_id), email: String(row.email), displayName: String(row.display_name),
    status: row.status, createdAt: String(row.created_at), decidedAt: row.decided_at as string | null
  }] : []);

  return (
    <section className="admin-page">
      <header className="admin-page__header"><div><p>ACCESS CONTROL</p><h1>ผู้ใช้งานระบบ</h1><span>บัญชีที่ได้รับอนุมัติแล้วเท่านั้นจึงเข้าไปจัดการข้อมูลได้</span></div></header>
      {(profiles.error || pending.error || revoked.error || recent.error) && <p className="admin-alert" role="alert">โหลดข้อมูลผู้ใช้หรือคำขอไม่ครบ กรุณาตรวจ Migration และสถานะ Supabase</p>}
      <AdminUserManagement admins={admins} requests={requests} managementAvailable={managementAvailable} accountManager={accountManager} currentUserId={session.userId} managerId={managerId} handoverAvailable={handoverAvailable} handover={handover} />
    </section>
  );
}
