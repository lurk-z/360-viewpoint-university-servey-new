'use client';

import { useActionState } from 'react';
import { restoreTourRevisionAction } from '../../app/admin/actions/tour';
import type { AdminActionState } from '../../src/server/admin-action-shared';
import type { AdminTourRevision } from '../../src/server/tour-structure-repository';
import type { TourStructureData, TourStructureIssue } from '../../src/tour-structure';
import AdminTourRevisionChanges from './AdminTourRevisionChanges';
import { useAdminActionRefresh } from './useAdminActionRefresh';

const initialState: AdminActionState = { status: 'idle', message: '' };

function RestoreTourRevision({ revision, draftVersion, disabled }: {
  readonly revision: AdminTourRevision;
  readonly draftVersion: number;
  readonly disabled: boolean;
}) {
  const [state, action, pending] = useActionState(restoreTourRevisionAction, initialState);
  useAdminActionRefresh(state, { scope: 'draft', kind: 'tour', id: 'main' });
  return <form action={action} onSubmit={(event) => {
    if (!window.confirm('นำฉากและลูกศรของเวอร์ชันนี้มาแทนฉบับร่างปัจจุบันหรือไม่? เว็บจริงจะยังไม่เปลี่ยน')) event.preventDefault();
  }}>
    <input type="hidden" name="revisionId" value={revision.id} />
    <input type="hidden" name="draftVersion" value={draftVersion} />
    <button type="submit" disabled={pending || disabled}>{pending ? 'กำลังกู้คืน…' : 'กู้เป็นฉบับร่าง'}</button>
    {state.message ? <span className={`admin-action-message is-${state.status}`}>{state.message}</span> : null}
  </form>;
}

export function AdminTourValidation({ issues }: { readonly issues: readonly TourStructureIssue[] }) {
  return (
    <section className="admin-tour-validation">
      <header><strong>ผลตรวจโครงสร้าง</strong><span>{issues.filter((issue) => issue.severity === 'error').length} ข้อผิดพลาด · {issues.filter((issue) => issue.severity === 'warning').length} คำเตือน</span></header>
      {issues.length ? <ul>{issues.slice(0, 30).map((issue, index) => <li className={`is-${issue.severity}`} key={`${issue.code}-${index}`}>{issue.message}</li>)}</ul> : <p>โครงสร้างผ่านการตรวจสอบ</p>}
    </section>
  );
}

export function AdminTourActions({
  data,
  parsed,
  issues,
  draftVersion,
  publishedVersion,
  role,
  saveAction,
  saveState,
  saving,
  publishAction,
  publishState,
  publishing,
  dirty,
  versionConflict,
  onDiscard
}: {
  readonly data: TourStructureData;
  readonly parsed: boolean;
  readonly issues: readonly TourStructureIssue[];
  readonly draftVersion: number;
  readonly publishedVersion: number | null;
  readonly role: 'admin' | 'editor';
  readonly saveAction: (payload: FormData) => void;
  readonly saveState: AdminActionState;
  readonly saving: boolean;
  readonly publishAction: (payload: FormData) => void;
  readonly publishState: AdminActionState;
  readonly publishing: boolean;
  readonly dirty: boolean;
  readonly versionConflict: boolean;
  readonly onDiscard: () => void;
}) {
  return (
    <div className="admin-tour-actions">
      <form action={saveAction}><input type="hidden" name="structure" value={JSON.stringify(data)} /><input type="hidden" name="draftVersion" value={draftVersion} /><button className="admin-button" type="submit" disabled={saving || publishing || !parsed || !dirty || versionConflict}>{saving ? 'กำลังบันทึก…' : 'บันทึกฉบับร่าง'}</button>{saveState.message ? <p role="status" className={`admin-action-message is-${saveState.status}`}>{saveState.message}</p> : null}</form>
      {role === 'admin' ? <form action={publishAction}><input type="hidden" name="draftVersion" value={draftVersion} /><button className="admin-button admin-button--publish" type="submit" disabled={saving || publishing || dirty || issues.some((issue) => issue.severity === 'error')}>{publishing ? 'กำลังเผยแพร่…' : 'เผยแพร่โครงสร้างทัวร์'}</button>{publishState.message ? <p role="status" className={`admin-action-message is-${publishState.status}`}>{publishState.message}</p> : null}</form> : null}
      <a className="admin-button admin-button--secondary" href="/tour-preview" target="_blank" rel="noreferrer">ดูตัวอย่างฉบับร่างที่บันทึกแล้ว ↗</a>
      {dirty && <button type="button" disabled={saving || publishing} onClick={onDiscard}>ละทิ้งการแก้ไข</button>}
      {dirty && <p role="status">{versionConflict ? 'มีฉบับร่างใหม่จากหน้าต่างอื่น กรุณาโหลดข้อมูลล่าสุดก่อนแก้ไขต่อ' : 'บันทึกฉบับร่างก่อนเปิดดูการแก้ไขหรือเผยแพร่'}</p>}
      <span>ฉบับร่าง v{draftVersion} · เผยแพร่ v{publishedVersion ?? 'ยังไม่มี'}</span>
    </div>
  );
}

export function AdminTourRevisions({ revisions, role, draftVersion, disabled }: {
  readonly revisions: readonly AdminTourRevision[];
  readonly role: 'admin' | 'editor';
  readonly draftVersion: number;
  readonly disabled: boolean;
}) {
  const actions: Readonly<Record<string, string>> = {
    create: 'สร้างโครงสร้างเริ่มต้น',
    save: 'บันทึกฉบับร่าง',
    publish: 'เผยแพร่',
    restore: 'กู้คืนเป็นฉบับร่าง'
  };
  return (
    <details className="admin-tour-revisions">
      <summary>ประวัติโครงสร้างทัวร์</summary>
      <div>
        {revisions.length === 0 && <p>ยังไม่มีประวัติโครงสร้างทัวร์</p>}
        {revisions.map((revision) => (
          <article key={revision.id}>
            <div>
              <strong>v{revision.version} · {actions[revision.action] ?? revision.action}</strong>
              <time dateTime={revision.createdAt}>{new Date(revision.createdAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</time>
            </div>
            {role === 'admin' ? <RestoreTourRevision revision={revision} draftVersion={draftVersion} disabled={disabled} /> : null}
            <AdminTourRevisionChanges revisionId={revision.id} />
          </article>
        ))}
      </div>
    </details>
  );
}
