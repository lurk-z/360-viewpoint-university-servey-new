import AdminMediaUploader from '../../../../components/admin/AdminMediaUploader';
import AdminMediaLibrary from '../../../../components/admin/AdminMediaLibrary';
import { loadContentMediaLibrary } from '../../../../src/server/content-media-library';
import { getMediaUsageIndex } from '../../../../src/server/media-usage';

export default async function AdminMediaPage() {
  const { items, storageError, namesAvailable } = await loadContentMediaLibrary();
  const usageResult = storageError
    ? { index: {}, failed: true }
    : await getMediaUsageIndex(items)
      .then((index) => ({ index, failed: false }))
      .catch(() => ({ index: {}, failed: true }));

  return (
    <section className="admin-page">
      <header className="admin-page__header"><div><p>MEDIA LIBRARY</p><h1>คลังรูปภาพ</h1><span>รูปสำหรับคณะ หลักสูตร กิจกรรม และสถานที่สำคัญเท่านั้น</span></div></header>
      <AdminMediaUploader />
      {storageError ? <p className="admin-form-error">ไม่สามารถอ่าน Storage: {storageError}</p> : null}
      {!storageError && !namesAvailable ? <p className="admin-form-error">ยังอ่านชื่อรูปที่บันทึกไว้ไม่ได้ แสดงชื่อเท่าที่กู้ได้จากชื่อเดิมใน Storage กรุณาตรวจ Migration และการเชื่อมต่อ</p> : null}
      {usageResult.failed && !storageError ? <p className="admin-form-error">ไม่สามารถตรวจสอบว่ารูปถูกใช้งานที่ใด จึงปิดการลบรูปชั่วคราวเพื่อป้องกันข้อมูลเสียหาย</p> : null}
      <AdminMediaLibrary
        canDelete={!usageResult.failed}
        canRename={namesAvailable}
        items={items.map((item) => ({ ...item, usage: usageResult.index[item.path] ?? [] }))}
      />
    </section>
  );
}
