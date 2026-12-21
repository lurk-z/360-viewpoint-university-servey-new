'use client';

import { useId, useState } from 'react';
import type { TourChangeCategory, TourRevisionComparison } from '../../src/tour-revision-diff';

const categories: Readonly<Record<TourChangeCategory, string>> = {
  structure: 'การตั้งค่าทัวร์',
  scene: 'ฉาก',
  arrow: 'ลูกศร',
  info: 'จุด Info'
};

export default function AdminTourRevisionChanges({ revisionId }: { readonly revisionId: string }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [comparison, setComparison] = useState<TourRevisionComparison>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load(offset: number): Promise<void> {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ id: revisionId, offset: String(offset) });
      const response = await fetch(`/api/admin/tour-revisions?${query}`, { cache: 'no-store' });
      if (response.status === 401) {
        setError('เซสชันหมดอายุ กรุณาโหลดหน้าและเข้าสู่ระบบใหม่');
        return;
      }
      if (!response.ok) throw new Error('Revision comparison failed');
      const result = await response.json() as TourRevisionComparison;
      setComparison((previous) => offset > 0 && previous?.status === 'compared' && result.status === 'compared'
        ? { ...result, changes: [...previous.changes, ...result.changes] }
        : result);
    } catch {
      setError('โหลดรายละเอียดการแก้ไขไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  }

  const nextOffset = comparison?.status === 'compared' ? comparison.nextOffset : null;
  const counts = comparison?.status === 'compared' ? Object.entries(comparison.counts) as [TourChangeCategory, number][] : [];
  const summary = counts.filter(([, count]) => count > 0).map(([category, count]) => `${categories[category]} ${count} รายการ`);

  return (
    <div className="admin-tour-revision-changes">
      <div>
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => {
          setOpen(!open);
          if (!open && !comparison && !loading) void load(0);
        }}>
          {open ? 'ซ่อนรายละเอียดการแก้ไข' : 'ดูว่าแก้อะไรบ้าง'}
        </button>
      </div>
      <div id={panelId} className="admin-tour-revision-changes__content" hidden={!open}>
        {loading && <p role="status">กำลังโหลดรายละเอียด…</p>}
        {error && <p role="alert" className="admin-action-message is-error">{error}</p>}
        {comparison?.status === 'initial' && <p>โครงสร้างเริ่มต้น ยังไม่มีเวอร์ชันก่อนหน้าให้เปรียบเทียบ</p>}
        {comparison?.status === 'no-baseline' && <p>ไม่มีข้อมูลเวอร์ชันก่อนหน้าที่ใช้เปรียบเทียบได้</p>}
        {comparison?.status === 'unavailable' && <p>รายละเอียดบางส่วนของเวอร์ชันนี้ไม่อยู่ในรูปแบบที่เปรียบเทียบได้</p>}
        {comparison?.status === 'compared' && <>
          <p>เทียบกับ{comparison.scope === 'published' ? 'ฉบับเผยแพร่' : 'ฉบับร่าง'} v{comparison.baseVersion}</p>
          {comparison.draftGap && <p>บันทึกระหว่างเวอร์ชันไม่ครบ รายการนี้เป็นผลรวมเทียบกับฉบับล่าสุดที่หาได้</p>}
          {summary.length ? <>
            <p><strong>{summary.join(' · ')}</strong></p>
            <ul className="admin-tour-revision-changes__list">
              {comparison.changes.map((change) => (
                <li key={change.id}>
                  <strong>{change.label}</strong>
                  {change.details.length > 0 && <ul>{change.details.map((detail) => (
                    <li key={detail.label}>
                      {detail.label}
                      {detail.before !== undefined ? <> · ก่อน: {detail.before}</> : null}
                      {detail.after !== undefined ? <> · หลัง: {detail.after}</> : null}
                    </li>
                  ))}</ul>}
                </li>
              ))}
            </ul>
          </> : <p>ไม่มีการเปลี่ยนแปลงจากฉบับที่ใช้เปรียบเทียบ</p>}
        </>}
        {(error || nextOffset !== null) && <button type="button" disabled={loading} onClick={() => void load(nextOffset ?? 0)}>
          {error ? 'ลองใหม่' : 'แสดงเพิ่ม'}
        </button>}
      </div>
    </div>
  );
}
