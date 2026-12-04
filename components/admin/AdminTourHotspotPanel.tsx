'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { createBrowserId } from '../../src/browser-id';
import type { HotspotPosition, TourHotspot } from '../../src/admin-tour-draft';
import type { TourStructureScene } from '../../src/tour-structure';
import type { AdminTourInfoContentStatus } from './AdminTourEditor';

const AdminPanoramaPlacement = dynamic(() => import('./AdminPanoramaPlacement'), { ssr: false });

export default function AdminTourHotspotPanel({
  scene,
  scenes,
  infoContentStatuses,
  savedDraftInfoIds,
  publishedInfoIds,
  dirtyInfoHotspotIds,
  busy,
  onAdd,
  onUpdate,
  onDelete
}: {
  readonly scene: TourStructureScene;
  readonly scenes: readonly TourStructureScene[];
  readonly infoContentStatuses: Readonly<Record<string, AdminTourInfoContentStatus>>;
  readonly savedDraftInfoIds: ReadonlySet<string>;
  readonly publishedInfoIds: ReadonlySet<string>;
  readonly dirtyInfoHotspotIds: ReadonlySet<string>;
  readonly busy: boolean;
  readonly onAdd: (hotspot: TourHotspot) => void;
  readonly onUpdate: (hotspot: TourHotspot) => void;
  readonly onDelete: (id: string) => void;
}) {
  const [mode, setMode] = useState<'inspect' | 'info' | 'arrow' | 'move'>('inspect');
  const [selectedId, setSelectedId] = useState<string>();
  const [targetId, setTargetId] = useState('');
  const targets = scenes.filter((item) => !item.archived && item.id !== scene.id);
  const selected = scene.hotspots.find((hotspot) => hotspot.id === selectedId);
  const canAdd = !scene.archived && scene.hotspots.length < 80;
  const selectHotspot = (id: string): void => {
    setMode('inspect');
    setSelectedId(id);
  };
  const placeOnPanorama = (position: HotspotPosition): void => {
    if (busy || scene.archived) return;
    if (mode === 'move' && selected) {
      onUpdate({ ...selected, ...position });
    } else if (canAdd && (mode === 'info' || (mode === 'arrow' && targets.some((item) => item.id === targetId)))) {
      const id = `${scene.id.slice(0, 70)}-${mode}-${createBrowserId()}`;
      onAdd(mode === 'info' ? { id, type: 'info', ...position } : { id, type: 'scene', target: targetId, ...position });
      setSelectedId(id);
    } else return;
    setMode('inspect');
  };
  const positionInput = (hotspot: TourHotspot, key: 'yaw' | 'pitch') => (
    <label key={key}><span>{key === 'yaw' ? 'yaw (แนวนอน)' : 'pitch (แนวตั้ง)'}</span><input type="number" step="any"
      min={key === 'yaw' ? -360 : -90} max={key === 'yaw' ? 360 : 90} value={hotspot[key]} onChange={(event) => {
        const value = event.currentTarget.valueAsNumber;
        if (Number.isFinite(value)) onUpdate({ ...hotspot, [key]: value });
      }} /></label>
  );
  return (
    <div className="admin-tour-placement">
      <section className="admin-tour-placement__tools">
        <strong>4. ลูกศรนำทางและปุ่ม Info</strong>
        {scene.archived ? <p>คืนฉากจากคลังก่อนจึงจะแก้ไขปุ่มในฉากนี้ได้</p> : <>
          <button type="button" className="admin-button admin-button--secondary" aria-pressed={mode === 'arrow'} disabled={!canAdd || !targets.length} onClick={() => setMode('arrow')}>+ เพิ่มลูกศร</button>
          <button type="button" className="admin-button admin-button--secondary" aria-pressed={mode === 'info'} disabled={!canAdd} onClick={() => setMode('info')}>+ เพิ่มปุ่ม Info</button>
          {mode === 'arrow' && <label><span>เลือกฉากปลายทางสำหรับลูกศรใหม่</span><select value={targetId} onChange={(event) => setTargetId(event.target.value)}>
            <option value="">-- เลือกฉาก --</option>
            {targets.map((item) => <option value={item.id} key={item.id}>{item.title.th} ({item.id})</option>)}
          </select></label>}
          {mode !== 'inspect' && <button type="button" onClick={() => setMode('inspect')}>ยกเลิกการวาง</button>}
          <p role="status">{mode === 'move' ? 'หมุนภาพแล้วคลิกตำแหน่งใหม่ของปุ่มที่เลือก'
            : mode === 'arrow' ? (targetId ? 'หมุนภาพแล้วคลิกตำแหน่งที่ต้องการวางลูกศร' : 'เลือกฉากปลายทางก่อน แล้วคลิกตำแหน่งลูกศรบนภาพ')
              : mode === 'info' ? 'หมุนภาพแล้วคลิกตำแหน่งปุ่ม Info บนภาพ'
                : 'เลือกปุ่มบนภาพหรือจากรายการด้านล่างเพื่อแก้ตำแหน่งหรือเปลี่ยนปลายทาง'}</p>
          {!canAdd && <p>ฉากนี้มีปุ่มครบ 80 จุดแล้ว กรุณาลบปุ่มที่ไม่ใช้ก่อนเพิ่ม</p>}
        </>}
      </section>
      <AdminPanoramaPlacement
        panorama={scene.panorama}
        initialView={scene.initialView}
        hotspots={scene.hotspots}
        getLabel={(hotspot) => hotspot.type === 'scene'
          ? `ลูกศรไป ${scenes.find((item) => item.id === hotspot.target)?.title.th ?? hotspot.target}`
          : `ปุ่ม Info ${hotspot.id}`}
        selectedHotspotId={selectedId}
        onPosition={placeOnPanorama}
        onSelect={selectHotspot}
      />
      <section className="admin-tour-hotspots"><header><strong>ปุ่มในฉาก {scene.hotspots.length}</strong></header>
        {!scene.hotspots.length && <p>ยังไม่มีลูกศรหรือปุ่ม Info ในฉากนี้</p>}
        {scene.hotspots.map((hotspot) => <article className={hotspot.id === selectedId ? 'is-hotspot-selected' : ''} key={hotspot.id}>
          <div><button type="button" aria-pressed={hotspot.id === selectedId} onClick={() => selectHotspot(hotspot.id)}>
            {hotspot.type === 'scene' ? `ลูกศรไป ${scenes.find((item) => item.id === hotspot.target)?.title.th ?? hotspot.target}` : 'ปุ่ม Info'}
          </button><code>{hotspot.id}</code></div>
          {hotspot.type === 'info' &&
            <div className="admin-info-workflow-status" aria-label={`สถานะ ${hotspot.id}`}>
              <span className={dirtyInfoHotspotIds.has(hotspot.id) || !savedDraftInfoIds.has(hotspot.id) ? 'is-pending' : 'is-ready'}>{dirtyInfoHotspotIds.has(hotspot.id) || !savedDraftInfoIds.has(hotspot.id) ? 'ยังไม่บันทึก' : 'บันทึกฉบับร่างแล้ว'}</span>
              <span className={publishedInfoIds.has(hotspot.id) ? 'is-ready' : 'is-pending'}>{publishedInfoIds.has(hotspot.id) ? 'เผยแพร่โครงสร้างแล้ว' : 'รอเผยแพร่โครงสร้าง'}</span>
              <span className={infoContentStatuses[hotspot.id]?.published && !infoContentStatuses[hotspot.id]?.archived ? 'is-ready' : 'is-pending'}>{infoContentStatuses[hotspot.id]?.published && !infoContentStatuses[hotspot.id]?.archived ? 'เนื้อหาสถานที่เผยแพร่แล้ว' : infoContentStatuses[hotspot.id]?.draft ? 'เนื้อหาเป็นฉบับร่าง' : 'รอกรอกเนื้อหาสถานที่'}</span>
            </div>
          }
          {!scene.archived && hotspot.id === selectedId && <>
            {hotspot.type === 'scene' && <>
              <label><span>ฉากปลายทาง</span><select value={hotspot.target} onChange={(event) => onUpdate({ ...hotspot, target: event.target.value })}>
                {!targets.some((item) => item.id === hotspot.target) && <option disabled value={hotspot.target}>{hotspot.target} (ไม่สามารถเลือกเป็นปลายทาง)</option>}
                {targets.map((item) => <option key={item.id} value={item.id}>{item.title.th} ({item.id})</option>)}
              </select></label>
              <label><span>ทิศทางลูกศร</span><select value={hotspot.direction ?? 'standard'} onChange={(event) => {
                const direction = event.target.value;
                onUpdate({ ...hotspot, direction: direction === 'up' || direction === 'down' ? direction : undefined });
              }}><option value="standard">ทั่วไป</option><option value="up">ขึ้นชั้น</option><option value="down">ลงชั้น</option></select></label>
            </>}
            {(['yaw', 'pitch'] as const).map((key) => positionInput(hotspot, key))}
            <div className="admin-tour-hotspot-actions">
              {hotspot.type === 'info' && savedDraftInfoIds.has(hotspot.id) && <a className="admin-info-content-link" href={`/admin/places?q=${encodeURIComponent(hotspot.id)}`}>เปิดข้อมูลสถานที่ →</a>}
              <button type="button" onClick={() => setMode('move')} aria-pressed={mode === 'move'}>ย้ายบนภาพ</button>
              <button type="button" onClick={() => {
                if (!window.confirm('ลบปุ่มนี้ออกจากฉบับร่างเมื่อบันทึกหรือไม่?')) return;
                onDelete(hotspot.id);
                setSelectedId(undefined);
                setMode('inspect');
              }}>{hotspot.type === 'scene' ? 'ลบลูกศร' : 'ลบปุ่ม Info'}</button>
            </div>
          </>}
        </article>)}
      </section>
    </div>
  );
}
