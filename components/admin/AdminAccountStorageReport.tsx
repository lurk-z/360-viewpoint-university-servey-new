'use client';

import { useState } from 'react';
import { inspectAccountStorage } from '../../app/admin/actions/storage';
import { ACCOUNT_STORAGE_PAGE_SIZE, type AccountStorageReport } from '../../src/managed-storage';

export default function AdminAccountStorageReport({ userId }: { readonly userId: string }) {
  const [report, setReport] = useState<AccountStorageReport | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function load(page: number) {
    setLoading(true);
    setMessage('');
    try {
      const result = await inspectAccountStorage(userId, page);
      if ('error' in result) setMessage(result.error);
      else setReport(result.report);
    } catch { setMessage('ตรวจรายการไม่สำเร็จ กรุณาเข้าสู่ระบบใหม่หรือลองอีกครั้ง'); }
    finally { setLoading(false); }
  }

  return <details className="admin-account-storage-report">
    <summary>ตรวจไฟล์ที่บัญชีเป็นเจ้าของ</summary>
    <p>อ่านข้อมูลเท่านั้น ไม่ย้ายเจ้าของ ไม่ลบไฟล์ และไม่ลบบัญชี</p>
    <button className="admin-button admin-button--secondary" type="button" disabled={loading} onClick={() => void load(0)}>
      {loading ? 'กำลังตรวจ…' : report ? 'ตรวจอีกครั้ง' : 'ตรวจรายการไฟล์'}
    </button>
    {message && <p className="admin-form-error" role="alert">{message}</p>}
    {report && <>
      <p role="status">พบ {report.totalFiles} ไฟล์ และ {report.totalBuckets} คลังที่บัญชีเป็นเจ้าของ</p>
      {report.buckets.length > 0 && <p>คลังที่เป็นเจ้าของ: {report.buckets.join(', ')}{report.totalBuckets > report.buckets.length ? ' …' : ''}</p>}
      {report.files.length > 0 && <ul>
        {report.files.map((file) => <li key={file.id}>
          <strong>{file.name}</strong><br /><code>{file.bucket}/{file.path}</code>
          {file.references.length > 0 && <ul>{file.references.map((reference, index) => <li key={`${reference}-${index}`}>{reference}</li>)}</ul>}
          {!file.referencesChecked ? <p>ยังตรวจการอ้างอิงปัจจุบันได้ไม่ครบ</p>
            : file.references.length === 0 && <p>ไม่พบการอ้างอิงในข้อมูลปัจจุบันที่ตรวจ ไม่รวมประวัติและลิงก์ภายนอก</p>}
        </li>)}
      </ul>}
      {report.totalFiles > ACCOUNT_STORAGE_PAGE_SIZE && <div className="admin-inline-actions">
        <button className="admin-button admin-button--secondary" type="button" disabled={loading || report.page === 0} onClick={() => void load(report.page - 1)}>ก่อนหน้า</button>
        <button className="admin-button admin-button--secondary" type="button" disabled={loading || (report.page + 1) * ACCOUNT_STORAGE_PAGE_SIZE >= report.totalFiles} onClick={() => void load(report.page + 1)}>ถัดไป</button>
      </div>}
      {(report.totalFiles > 0 || report.totalBuckets > 0) && <p>ระบบจะยังไม่ลบบัญชีนี้ ตราบใดที่ยังมีไฟล์หรือคลังอยู่ในชื่อบัญชี</p>}
    </>}
  </details>;
}
