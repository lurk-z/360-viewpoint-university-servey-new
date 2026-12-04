'use client';

import { useState } from 'react';

interface PreviewResult {
  readonly result: Record<string, { ready: number; conflicts: number; invalid: number; inserted: number }>;
  readonly tourResult: string;
}

export default function AdminBackupManager() {
  const [backup, setBackup] = useState<unknown>();
  const [preview, setPreview] = useState<PreviewResult>();
  const [status, setStatus] = useState('');
  const [replaceTourDraft, setReplaceTourDraft] = useState(false);
  const [busy, setBusy] = useState(false);

  const request = async (commit: boolean): Promise<void> => {
    if (!backup) return;
    setBusy(true);
    if (!commit) setPreview(undefined);
    setStatus(commit ? 'กำลังนำเข้าเป็นฉบับร่าง…' : 'กำลังตรวจไฟล์…');
    try {
      const response = await fetch(`/api/admin/backup/import?commit=${commit ? '1' : '0'}&replaceTourDraft=${replaceTourDraft ? '1' : '0'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(backup)
      });
      const body = await response.json() as PreviewResult & { error?: string };
      if (!response.ok) throw new Error(body.error || 'ดำเนินการไม่สำเร็จ');
      setPreview(body);
      setStatus(commit
        ? body.tourResult === 'imported' ? 'นำเข้าแล้ว รวมถึงฉากและลูกศรในฉบับร่าง เว็บจริงยังไม่เปลี่ยน' : 'นำเข้ารายการที่ไม่ชนกันเป็นฉบับร่างแล้ว'
        : 'ตรวจไฟล์เสร็จแล้ว กรุณาดูผลก่อนนำเข้า');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'ดำเนินการไม่สำเร็จ');
    } finally { setBusy(false); }
  };

  return <div className="admin-backup-manager">
    <section><h2>ส่งออกข้อมูลสำรอง</h2><p>JSON ใช้กู้ข้อมูลกลับเข้าระบบ ส่วน CSV ใช้เปิดดูหรือทำรายงาน</p><div><a className="admin-button" href="/api/admin/backup">ดาวน์โหลด JSON</a><a className="admin-button admin-button--secondary" href="/api/admin/backup?format=csv">ดาวน์โหลด CSV</a></div></section>
    <section><h2>นำเข้าข้อมูลอย่างปลอดภัย</h2><p>ระบบตรวจไฟล์ก่อนเสมอ รายการที่ ID หรือ Slug ชนจะถูกข้าม และข้อมูลเข้าเป็นฉบับร่างเท่านั้น</p>
      <input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setBusy(true);
        setBackup(undefined);
        setPreview(undefined);
        void file.text()
          .then((value) => { setBackup(JSON.parse(value)); setStatus('เลือกไฟล์แล้ว กดตรวจไฟล์ก่อนนำเข้า'); })
          .catch(() => setStatus('อ่านไฟล์ JSON ไม่สำเร็จ'))
          .finally(() => setBusy(false));
      }} />
      <label className="admin-checkbox"><input type="checkbox" checked={replaceTourDraft} disabled={busy} onChange={(event) => {
        setReplaceTourDraft(event.target.checked);
        setPreview(undefined);
        setStatus(backup ? 'เปลี่ยนตัวเลือกแล้ว กรุณาตรวจไฟล์อีกครั้งก่อนนำเข้า' : '');
      }} /> แทนที่ฉากและลูกศรในโครงสร้างทัวร์ฉบับร่าง (ข้อมูลที่เผยแพร่ไม่เปลี่ยน)</label>
      <div><button className="admin-button admin-button--secondary" disabled={!backup || busy} type="button" onClick={() => void request(false)}>ตรวจตัวอย่าง</button><button className="admin-button" disabled={!preview || busy || preview.tourResult === 'imported'} type="button" onClick={() => {
        const prompt = replaceTourDraft
          ? 'นำเข้าข้อมูลและแทนที่ฉากกับลูกศรในฉบับร่างด้วยไฟล์นี้หรือไม่? เว็บจริงยังไม่เปลี่ยน'
          : 'นำเข้ารายการที่ไม่ชนเป็นฉบับร่างใช่หรือไม่?';
        if (window.confirm(prompt)) void request(true);
      }}>ยืนยันนำเข้า</button></div>
      {preview ? <div className="admin-import-preview">{Object.entries(preview.result).map(([kind, value]) => <article key={kind}><strong>{kind}</strong><span>พร้อม {value.ready}</span><span>ชน {value.conflicts}</span><span>ไม่ผ่าน {value.invalid}</span></article>)}<p>โครงสร้างทัวร์: {preview.tourResult}</p></div> : null}
      {status ? <p role="status">{status}</p> : null}
    </section>
  </div>;
}
