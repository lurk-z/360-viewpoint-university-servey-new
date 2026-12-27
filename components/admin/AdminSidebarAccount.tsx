export default function AdminSidebarAccount({ name, logout }: {
  readonly name: string;
  readonly logout: () => Promise<void>;
}) {
  return <footer className="admin-sidebar-account">
    <div className="admin-sidebar-account__identity">
      <span title={name}>{name}</span>
      <strong>Admin</strong>
    </div>
    <div className="admin-sidebar-account__actions">
      <a href="/admin/change-password">เปลี่ยนรหัสผ่าน</a>
      <form action={logout}><button type="submit">ออกจากระบบ</button></form>
      <a className="admin-sidebar-account__tour" href="/?preview=admin" target="_blank" rel="noopener noreferrer">เปิดหน้าทัวร์แบบสด ↗</a>
    </div>
  </footer>;
}
