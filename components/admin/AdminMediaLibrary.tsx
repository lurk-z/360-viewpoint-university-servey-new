'use client';

import { useMemo, useState } from 'react';
import { contentMediaNameLabels, contentMediaSearchKey, matchesContentMediaName, type ContentMediaFile } from '../../src/content-media-names';
import type { MediaUsage } from '../../src/media-usage';
import AdminMediaDeleteForm from './AdminMediaDeleteForm';
import AdminMediaNameForm from './AdminMediaNameForm';

export interface AdminMediaItem extends ContentMediaFile {
  readonly usage: readonly MediaUsage[];
}

const kindLabels: Record<MediaUsage['kind'], string> = {
  faculties: 'คณะ',
  programs: 'หลักสูตร',
  activities: 'กิจกรรม',
  hotspot_contents: 'สถานที่สำคัญ'
};

export default function AdminMediaLibrary({ items, canDelete, canRename }: {
  readonly items: readonly AdminMediaItem[];
  readonly canDelete: boolean;
  readonly canRename: boolean;
}) {
  const [query, setQuery] = useState('');
  const [usageFilter, setUsageFilter] = useState<'all' | 'used' | 'unused'>('all');
  const labels = useMemo(() => contentMediaNameLabels(items), [items]);
  const filtered = useMemo(() => {
    const keyword = contentMediaSearchKey(query);
    return items.filter((item) => {
      if (usageFilter === 'used' && !item.usage.length) return false;
      if (usageFilter === 'unused' && item.usage.length) return false;
      return !keyword || matchesContentMediaName(item, keyword)
        || item.usage.some((usage) => contentMediaSearchKey(usage.label).includes(keyword));
    });
  }, [items, query, usageFilter]);

  return <>
    <div className="admin-search-tools">
      <label><span>ค้นหารูปหรือข้อมูลที่ใช้งาน</span><input type="search" value={query} placeholder="ชื่อไฟล์เดิม ชื่อแสดงผล หรือชื่อเนื้อหา" onChange={(event) => setQuery(event.target.value)} /></label>
      <label><span>สถานะการใช้งาน</span><select value={usageFilter} onChange={(event) => setUsageFilter(event.target.value as typeof usageFilter)}><option value="all">ทั้งหมด</option><option value="used">กำลังใช้งาน</option><option value="unused">ไม่ได้ใช้งาน</option></select></label>
      <span>แสดง {filtered.length} จาก {items.length} รูป</span>
      {(query || usageFilter !== 'all') ? <button type="button" onClick={() => { setQuery(''); setUsageFilter('all'); }}>ล้างตัวกรอง</button> : null}
    </div>
    <div className="admin-media-grid">
      {filtered.map((item) => (
        <article key={item.objectId}>
          <img src={item.publicUrl} alt={item.name} loading="lazy" decoding="async" />
          <strong className="admin-media-name">{labels.get(item.objectId)}</strong>
          {item.originalName && item.originalName !== item.name && <small className="admin-media-original">ชื่อไฟล์เดิม: {item.originalName}</small>}
          {canRename && <AdminMediaNameForm item={item} />}
          <input aria-label={`URL ${item.name}`} value={item.publicUrl} readOnly onFocus={(event) => event.currentTarget.select()} />
          <div className={`admin-media-usage${item.usage.length ? ' is-used' : ''}`}>
            <strong>{item.usage.length ? `กำลังใช้ใน ${item.usage.length} รายการ` : 'ยังไม่มีข้อมูลอ้างอิงรูปนี้'}</strong>
            {item.usage.map((usage) => (
              <a href={usage.href} key={`${usage.kind}-${usage.id}`}>
                {kindLabels[usage.kind]}: {usage.label} · {usage.scopes.map((scope) => scope === 'draft' ? 'ฉบับร่าง' : 'เผยแพร่').join('/')} {usage.archived ? '(เก็บในคลัง)' : ''}
              </a>
            ))}
          </div>
          {canDelete ? <AdminMediaDeleteForm path={item.path} usageCount={item.usage.length} /> : null}
        </article>
      ))}
      {!filtered.length ? <div className="admin-empty">ไม่พบรูปตามตัวกรอง</div> : null}
    </div>
  </>;
}
