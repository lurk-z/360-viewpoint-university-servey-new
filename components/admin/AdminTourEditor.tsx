'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  publishTourStructureAction,
  saveTourStructureAction
} from '../../app/admin/actions/tour';
import type { AdminActionState } from '../../src/server/admin-action-shared';
import { createBrowserId } from '../../src/browser-id';
import {
  incomingTourArrows,
  removeTourDraftScene,
  toggleTourSceneArchive,
  updateTourDraftScene,
  type TourHotspot
} from '../../src/admin-tour-draft';
import {
  analyzeTourStructure,
  tourStructureDataSchema,
  tourStructureSceneSchema,
  type TourStructureData,
  type TourStructureScene
} from '../../src/tour-structure';
import type {
  AdminTourAsset,
  AdminTourRevision
} from '../../src/server/tour-structure-repository';
import { ADMIN_DIRTY_STATE_CHANGED_EVENT, useAdminActionRefresh } from './useAdminActionRefresh';
import AdminTourSceneList from './AdminTourSceneList';
import AdminTourSceneForm from './AdminTourSceneForm';
import AdminTourHotspotPanel from './AdminTourHotspotPanel';
import { AdminTourActions, AdminTourRevisions, AdminTourValidation } from './AdminTourWorkflow';
const initialState: AdminActionState = { status: 'idle', message: '' };

export interface AdminTourInfoContentStatus {
  readonly draft: boolean;
  readonly published: boolean;
  readonly archived: boolean;
}

function createSceneId(prefix: string): string {
  // A deleted ID can still exist in published content or a revision.
  return `${prefix.slice(0, 43)}-${createBrowserId()}`;
}

export default function AdminTourEditor({
  initialData,
  initialPublishedData,
  infoContentStatuses,
  draftVersion,
  publishedVersion,
  role,
  revisions,
  initialAssets
}: {
  readonly initialData: TourStructureData;
  readonly initialPublishedData: TourStructureData | null;
  readonly infoContentStatuses: Readonly<Record<string, AdminTourInfoContentStatus>>;
  readonly draftVersion: number;
  readonly publishedVersion: number | null;
  readonly role: 'admin' | 'editor';
  readonly revisions: readonly AdminTourRevision[];
  readonly initialAssets: readonly AdminTourAsset[];
}) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ data: TourStructureData; version: number } | null>(null);
  const data = edit?.data ?? initialData;
  const dirty = edit !== null;
  const versionConflict = edit !== null && edit.version !== draftVersion;
  const setData = (updater: (current: TourStructureData) => TourStructureData): void => {
    setEdit((current) => ({
      data: updater(current?.data ?? initialData),
      version: current?.version ?? draftVersion
    }));
  };
  const [selectedId, setSelectedId] = useState(initialData.startSceneId);
  const [query, setQuery] = useState('');
  const [assets, setAssets] = useState<readonly AdminTourAsset[]>(initialAssets);
  const [assetStatus, setAssetStatus] = useState('');
  const [dirtyInfoHotspotIds, setDirtyInfoHotspotIds] = useState<ReadonlySet<string>>(() => new Set());
  const [referenceAction, setReferenceAction] = useState<'archive' | 'delete'>();
  const [deletedSceneTitle, setDeletedSceneTitle] = useState<string>();
  const [saveState, saveAction, saving] = useActionState(saveTourStructureAction, initialState);
  const [publishState, publishAction, publishing] = useActionState(publishTourStructureAction, initialState);
  useAdminActionRefresh(saveState, { scope: 'draft', kind: 'tour', id: 'main' });
  useAdminActionRefresh(publishState, { scope: 'public', kind: 'tour', id: 'main' });

  useEffect(() => {
    if (saveState.status === 'success') {
      setEdit(null);
      setDirtyInfoHotspotIds(new Set());
      setDeletedSceneTitle(undefined);
    }
  }, [saveState]);
  useEffect(() => {
    window.dispatchEvent(new Event(ADMIN_DIRTY_STATE_CHANGED_EVENT));
  }, [dirty]);

  const parsed = useMemo(() => tourStructureDataSchema.safeParse(data), [data]);
  const issues = useMemo(() => parsed.success ? analyzeTourStructure(parsed.data) : parsed.error.issues.map((issue) => ({
    severity: 'error' as const,
    code: 'invalid-structure' as const,
    message: `${issue.path.join('.')}: ${issue.message}`
  })), [parsed]);
  const selectedIndex = data.scenes.findIndex((scene) => scene.id === selectedId);
  const scene = data.scenes[selectedIndex] ?? data.scenes.find((item) => item.id === data.startSceneId) ?? data.scenes[0]!;
  const incoming = useMemo(() => incomingTourArrows(data, scene.id), [data, scene.id]);
  const activeIncoming = incoming.filter((entry) => !entry.archived);
  const blockingArrows = referenceAction === 'delete' ? incoming : activeIncoming;
  const selectScene = (id: string): void => {
    setReferenceAction(undefined);
    setSelectedId(id);
  };
  const savedDraftInfoIds = useMemo(() => new Set(initialData.scenes.flatMap((item) => (
    item.hotspots.filter((hotspot) => hotspot.type === 'info').map((hotspot) => hotspot.id)
  ))), [initialData]);
  const publishedInfoIds = useMemo(() => new Set((initialPublishedData?.scenes ?? []).flatMap((item) => (
    item.hotspots.filter((hotspot) => hotspot.type === 'info').map((hotspot) => hotspot.id)
  ))), [initialPublishedData]);

  const updateScene = (updater: (scene: TourStructureScene) => TourStructureScene): void => {
    setData((current) => updateTourDraftScene(current, scene.id, updater));
  };
  const addScene = (): void => {
    const id = createSceneId('newScene');
    const next: TourStructureScene = {
      id,
      panorama: scene.panorama,
      title: { th: 'ฉากใหม่', en: 'New scene' },
      description: { th: 'กรุณากรอกรายละเอียดฉาก', en: 'Please complete the scene description.' },
      tags: { th: ['ฉากใหม่'], en: ['new scene'] },
      initialView: { yaw: 0, pitch: 0, zoom: 22 },
      mapPosition: { ...scene.mapPosition },
      hotspots: []
    };
    setData((current) => ({ ...current, scenes: [...current.scenes, next] }));
    selectScene(id);
  };
  const duplicateScene = (): void => {
    const id = createSceneId(`${scene.id.slice(0, 38)}-copy`);
    const next = structuredClone(scene);
    next.id = id;
    delete next.archived;
    next.title = { th: `${scene.title.th} (สำเนา)`, en: `${scene.title.en} (copy)` };
    next.hotspots = [];
    setData((current) => ({ ...current, scenes: [...current.scenes, next] }));
    selectScene(id);
  };
  const toggleArchive = (): void => {
    if (!scene.archived && activeIncoming.length) { setReferenceAction('archive'); return; }
    setData((current) => toggleTourSceneArchive(current, scene.id));
    setReferenceAction(undefined);
  };
  const deleteScene = (): void => {
    if (role !== 'admin' || scene.id === data.startSceneId) return;
    if (incoming.length) { setReferenceAction('delete'); return; }
    if (!window.confirm(`ลบฉาก “${scene.title.th}” ออกจากฉบับร่างหรือไม่? ไฟล์ภาพและเนื้อหา Info จะไม่ถูกลบ และเว็บจริงจะยังไม่เปลี่ยนจนกว่าจะเผยแพร่`)) return;
    setData((current) => removeTourDraftScene(current, scene.id));
    setDeletedSceneTitle(scene.title.th);
    selectScene(data.startSceneId);
  };
  const addHotspot = (hotspot: TourHotspot): void => {
    updateScene((current) => ({ ...current, hotspots: [...current.hotspots, hotspot] }));
    if (hotspot.type === 'info') setDirtyInfoHotspotIds((current) => new Set(current).add(hotspot.id));
  };
  const updateHotspot = (hotspot: TourHotspot): void => {
    updateScene((current) => ({
      ...current,
      hotspots: current.hotspots.map((item) => item.id === hotspot.id ? hotspot : item)
    }));
    if (hotspot.type === 'info') setDirtyInfoHotspotIds((current) => new Set(current).add(hotspot.id));
  };
  const importScene = (file: File): void => {
    void file.text().then((text) => {
      const parsedScene = tourStructureSceneSchema.safeParse(JSON.parse(text));
      if (!parsedScene.success) { alert('ไฟล์ Scene JSON ไม่ผ่านการตรวจสอบ'); return; }
      if (data.scenes.some((item) => item.id === parsedScene.data.id)) { alert('Scene ID นี้มีอยู่แล้ว'); return; }
      setData((current) => ({ ...current, scenes: [...current.scenes, parsedScene.data] }));
      selectScene(parsedScene.data.id);
    }).catch(() => alert('อ่านไฟล์ Scene JSON ไม่สำเร็จ'));
  };
  const deleteHotspot = (id: string): void => {
    updateScene((current) => ({ ...current, hotspots: current.hotspots.filter((item) => item.id !== id) }));
  };

  return <div className="admin-tour-editor" data-admin-structure-dirty={dirty || undefined}>
    <AdminTourSceneList
      scenes={data.scenes}
      selectedId={scene.id}
      query={query}
      onQueryChange={setQuery}
      onSelect={selectScene}
      onAdd={addScene}
      onImport={importScene}
      busy={saving || publishing}
    />

    <section className="admin-tour-workspace">
      <header className="admin-tour-workspace__header">
        <div><p>VISUAL TOUR EDITOR</p><h1>{scene.title.th}</h1><code>{scene.id}{scene.archived ? ' · ในคลัง' : scene.id === data.startSceneId ? ' · ฉากเริ่มต้น' : ''}</code><nav className="admin-tour-scene-links" aria-label="ตรวจฉากปัจจุบัน">
          {initialData.scenes.some((item) => item.id === scene.id && !item.archived) && <a href={`/tour-preview?scene=${encodeURIComponent(scene.id)}`} target="_blank" rel="noreferrer">ดูฉบับร่าง ↗</a>}
          {initialPublishedData?.scenes.some((item) => item.id === scene.id && !item.archived) && <a href={`/?scene=${encodeURIComponent(scene.id)}`} target="_blank" rel="noreferrer">ดูหน้าเว็บจริง ↗</a>}
        </nav></div>
        <div>
          <button type="button" onClick={duplicateScene} disabled={saving || publishing}>คัดลอกฉาก</button>
          {!scene.archived && scene.id !== data.startSceneId && <button type="button" disabled={saving || publishing} onClick={() => setData((current) => ({ ...current, startSceneId: scene.id }))}>ตั้งเป็นฉากเริ่มต้น</button>}
          <button type="button" onClick={toggleArchive} disabled={saving || publishing || scene.id === data.startSceneId} title={scene.id === data.startSceneId ? 'เลือกฉากเริ่มต้นใหม่ก่อนนำฉากนี้ออก' : undefined}>{scene.archived ? 'คืนจากคลัง' : 'เก็บเข้าคลัง'}</button>
          {role === 'admin' && <button type="button" className="admin-button admin-button--danger" onClick={deleteScene} disabled={saving || publishing || scene.id === data.startSceneId} title={scene.id === data.startSceneId ? 'เลือกฉากเริ่มต้นใหม่ก่อนลบฉากนี้' : undefined}>ลบฉาก</button>}
        </div>
      </header>
      {deletedSceneTitle && <p className="admin-alert" role="status">นำฉาก “{deletedSceneTitle}” ออกจากรายการแล้ว กด “บันทึกฉบับร่าง” เพื่อเก็บการเปลี่ยนแปลง</p>}
      {referenceAction && blockingArrows.length > 0 && <section className="admin-tour-validation" aria-label="ลูกศรที่ชี้เข้าฉากนี้">
        <p role="status">{referenceAction === 'delete' ? 'ยังลบฉากนี้ไม่ได้' : 'ยังเก็บฉากนี้เข้าคลังไม่ได้'} กรุณาเปลี่ยนปลายทางหรือลบลูกศรจากฉากต่อไปนี้ก่อน</p>
        <ul>{blockingArrows.map((entry) => <li key={entry.hotspotId}><button type="button" disabled={saving || publishing} onClick={() => selectScene(entry.sceneId)}>{entry.title} ({entry.sceneId}){entry.archived ? ' · ในคลัง' : ''}</button> · <code>{entry.hotspotId}</code></li>)}</ul>
        {blockingArrows.some((entry) => entry.archived) && <p>ถ้าฉากต้นทางอยู่ในคลัง ให้คืนจากคลังก่อนแก้ลูกศร แล้วเก็บกลับเข้าคลังได้</p>}
      </section>}

      <fieldset className="admin-tour-grid admin-tour-edit-fields" disabled={saving || publishing}>
        <AdminTourSceneForm
          data={data}
          scene={scene}
          assets={assets}
          role={role}
          assetStatus={assetStatus}
          setAssets={setAssets}
          setAssetStatus={setAssetStatus}
          updateScene={updateScene}
        />
        <AdminTourHotspotPanel
          key={scene.id}
          scene={scene}
          scenes={data.scenes}
          infoContentStatuses={infoContentStatuses}
          savedDraftInfoIds={savedDraftInfoIds}
          publishedInfoIds={publishedInfoIds}
          dirtyInfoHotspotIds={dirtyInfoHotspotIds}
          busy={saving || publishing}
          onAdd={addHotspot}
          onUpdate={updateHotspot}
          onDelete={deleteHotspot}
        />
      </fieldset>

      <AdminTourValidation issues={issues} />
      <AdminTourActions
        data={data}
        parsed={parsed.success}
        issues={issues}
        draftVersion={edit?.version ?? draftVersion}
        publishedVersion={publishedVersion}
        role={role}
        saveAction={saveAction}
        saveState={saveState}
        saving={saving}
        publishAction={publishAction}
        publishState={publishState}
        publishing={publishing}
        dirty={dirty}
        versionConflict={versionConflict}
        onDiscard={() => {
          if (!window.confirm('ละทิ้งการแก้ไขที่ยังไม่บันทึกและโหลดฉบับร่างล่าสุดหรือไม่?')) return;
          setEdit(null);
          setDirtyInfoHotspotIds(new Set());
          setDeletedSceneTitle(undefined);
          router.refresh();
        }}
      />
      <AdminTourRevisions revisions={revisions} role={role} draftVersion={draftVersion} disabled={dirty || saving || publishing} />
    </section>
  </div>;
}
