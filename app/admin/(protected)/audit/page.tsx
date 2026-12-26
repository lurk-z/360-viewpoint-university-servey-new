import { listAdminAuditLog } from '../../../../src/server/admin-repository';
import { requireAdmin } from '../../../../src/server/auth';

const managerActionLabels: Readonly<Record<string, string>> = {
  'offer-account-manager': 'ส่งคำขอส่งมอบผู้จัดการบัญชี',
  'accept-account-manager-handover': 'ยอมรับการส่งมอบผู้จัดการบัญชี',
  'decline-account-manager-handover': 'ปฏิเสธการส่งมอบผู้จัดการบัญชี',
  'cancel-account-manager-handover': 'ยกเลิกคำขอส่งมอบผู้จัดการบัญชี',
  'recover-account-manager': 'กู้คืนสิทธิ์ผู้จัดการบัญชีโดยฝ่ายดูแลฐานข้อมูล'
};

export default async function AdminAuditPage() {
  await requireAdmin();
  const rows = await listAdminAuditLog();
  return <section className="admin-page"><header className="admin-page__header"><div><p>AUDIT LOG</p><h1>ประวัติการทำงานของระบบ</h1><span>แสดงชนิดงาน เวลา และรายการที่เกี่ยวข้อง โดยไม่เก็บข้อความสนทนาหรือ Secret</span></div></header>
    <div className="admin-audit-list">{rows.length ? rows.map((row) => <article key={row.id}><time>{new Date(row.createdAt).toLocaleString('th-TH')}</time><strong>{Object.hasOwn(managerActionLabels, row.action) ? managerActionLabels[row.action] : row.action}</strong><span>{row.entityKind}{row.entityId ? ` · ${row.entityId}` : ''}</span><details><summary>รายละเอียด</summary><pre>{JSON.stringify(row.summary, null, 2)}</pre></details></article>) : <p>ยังไม่มีประวัติ หรือยังไม่ได้รัน Migration ล่าสุด</p>}</div>
  </section>;
}
