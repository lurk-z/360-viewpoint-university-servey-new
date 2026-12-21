import type { TourStructureData, TourStructureScene } from './tour-structure';

export type TourChangeCategory = 'structure' | 'scene' | 'arrow' | 'info';

export interface TourChangeDetail {
  readonly label: string;
  readonly before?: string;
  readonly after?: string;
}

export interface TourChange {
  readonly id: string;
  readonly category: TourChangeCategory;
  readonly label: string;
  readonly details: readonly TourChangeDetail[];
}

export type TourRevisionComparison =
  | { readonly status: 'initial' | 'no-baseline' | 'unavailable' }
  | {
    readonly status: 'compared';
    readonly baseVersion: number;
    readonly scope: 'draft' | 'published';
    readonly draftGap: boolean;
    readonly counts: Readonly<Record<TourChangeCategory, number>>;
    readonly changes: readonly TourChange[];
    readonly nextOffset: number | null;
  };

export const TOUR_REVISION_PAGE_SIZE = 20;

type Hotspot = TourStructureScene['hotspots'][number];

function brief(value: string, max = 180): string {
  if (value.length <= max) return value;
  return Array.from(value).slice(0, max).join('') + '…';
}

function valueChange(
  details: TourChangeDetail[],
  label: string,
  before: string | number | boolean,
  after: string | number | boolean,
  format: (value: string | number | boolean) => string = String
): void {
  if (before !== after) details.push({ label, before: brief(format(before)), after: brief(format(after)) });
}

function hasReordered(previous: readonly string[], current: readonly string[]): boolean {
  const previousIds = new Set(previous);
  const currentIds = new Set(current);
  const before = previous.filter((id) => currentIds.has(id));
  const after = current.filter((id) => previousIds.has(id));
  return before.some((id, index) => id !== after[index]);
}

const degrees = (value: number | string | boolean) => `${value}°`;
const enabled = (value: number | string | boolean) => value ? 'ใช่' : 'ไม่ใช่';
const directionLabel = (value: number | string | boolean) =>
  value === 'up' ? 'ขึ้นชั้น' : value === 'down' ? 'ลงชั้น' : 'ทั่วไป';

function getSceneChanges(before: TourStructureScene, after: TourStructureScene): TourChangeDetail[] {
  const details: TourChangeDetail[] = [];
  valueChange(details, 'อยู่ในคลัง', Boolean(before.archived), Boolean(after.archived), enabled);
  if (before.panorama !== after.panorama) details.push({ label: 'เปลี่ยนภาพพาโนรามา' });
  for (const [locale, language] of [['th', 'ไทย'], ['en', 'อังกฤษ']] as const) {
    valueChange(details, `ชื่อ (${language})`, before.title[locale], after.title[locale]);
    if (before.description[locale] !== after.description[locale]) {
      details.push({ label: `แก้คำอธิบาย (${language})` });
    }
    if (JSON.stringify(before.tags[locale]) !== JSON.stringify(after.tags[locale])) {
      details.push({
        label: `แท็ก (${language})`, before: brief(before.tags[locale].join(' · ')), after: brief(after.tags[locale].join(' · '))
      });
    }
  }
  valueChange(details, 'มุมเริ่มต้นแนวนอน (yaw)', before.initialView.yaw, after.initialView.yaw, degrees);
  valueChange(details, 'มุมเริ่มต้นแนวตั้ง (pitch)', before.initialView.pitch, after.initialView.pitch, degrees);
  valueChange(details, 'ระดับซูมเริ่มต้น', before.initialView.zoom, after.initialView.zoom);
  if (before.mapPosition.x !== after.mapPosition.x || before.mapPosition.y !== after.mapPosition.y) {
    valueChange(details, 'พิกัดแผนที่ (X, Y)', `${before.mapPosition.x}, ${before.mapPosition.y}`, `${after.mapPosition.x}, ${after.mapPosition.y}`);
  }
  valueChange(details, 'แสดงเป็นสถานที่หลักบนแผนที่', Boolean(before.mapLandmark), Boolean(after.mapLandmark), enabled);
  if (hasReordered(before.hotspots.map(({ id }) => id), after.hotspots.map(({ id }) => id))) {
    details.push({ label: 'เปลี่ยนลำดับปุ่มในฉาก' });
  }
  return details;
}

function indexHotspots(data: TourStructureData): Map<string, { sceneId: string; hotspot: Hotspot }> {
  const items = new Map<string, { sceneId: string; hotspot: Hotspot }>();
  for (const scene of data.scenes) {
    for (const hotspot of scene.hotspots) items.set(hotspot.id, { sceneId: scene.id, hotspot });
  }
  return items;
}

const hotspotName = (type: Hotspot['type']) => type === 'scene' ? 'ลูกศร' : 'จุด Info';

export function compareTourStructures(before: TourStructureData, after: TourStructureData): TourChange[] {
  const changes: TourChange[] = [];
  const beforeScenes = new Map(before.scenes.map((scene) => [scene.id, scene]));
  const afterScenes = new Map(after.scenes.map((scene) => [scene.id, scene]));
  const sceneLabel = (scenes: typeof beforeScenes, id: string) => {
    const title = scenes.get(id)?.title.th;
    return title ? `${brief(title, 90)} (${id})` : id;
  };
  const general: TourChangeDetail[] = [];
  if (before.startSceneId !== after.startSceneId) {
    valueChange(general, 'ฉากเริ่มต้น', sceneLabel(beforeScenes, before.startSceneId), sceneLabel(afterScenes, after.startSceneId));
  }
  if (before.map.image !== after.map.image) general.push({ label: 'เปลี่ยนภาพแผนที่' });
  valueChange(general, 'ขนาดภาพแผนที่ (กว้าง × สูง)', `${before.map.width} × ${before.map.height}`, `${after.map.width} × ${after.map.height}`);
  if (hasReordered(before.scenes.map(({ id }) => id), after.scenes.map(({ id }) => id))) {
    general.push({ label: 'เปลี่ยนลำดับฉาก' });
  }
  if (general.length) changes.push({ id: 'structure', category: 'structure', label: 'แก้การตั้งค่าโครงสร้างทัวร์', details: general });

  for (const id of new Set([...afterScenes.keys(), ...beforeScenes.keys()])) {
    const previous = beforeScenes.get(id);
    const current = afterScenes.get(id);
    const name = sceneLabel(current ? afterScenes : beforeScenes, id);
    if (!previous || !current) {
      changes.push({ id: `scene:${id}`, category: 'scene', label: `${current ? 'เพิ่มฉาก' : 'ลบฉาก'}: ${name}`, details: [] });
      continue;
    }
    const details = getSceneChanges(previous, current);
    if (!details.length) continue;
    const label = Boolean(previous.archived) !== Boolean(current.archived)
      ? (current.archived ? 'เก็บฉากเข้าคลัง' : 'คืนฉากจากคลัง')
      : 'แก้ฉาก';
    changes.push({ id: `scene:${id}`, category: 'scene', label: `${label}: ${name}`, details });
  }

  const beforeHotspots = indexHotspots(before);
  const afterHotspots = indexHotspots(after);
  for (const id of new Set([...afterHotspots.keys(), ...beforeHotspots.keys()])) {
    const previous = beforeHotspots.get(id);
    const current = afterHotspots.get(id);
    const item = current ?? previous;
    if (!item) continue;
    const category = item.hotspot.type === 'scene' ? 'arrow' : 'info';
    const name = hotspotName(item.hotspot.type);
    const place = sceneLabel(current ? afterScenes : beforeScenes, item.sceneId);
    const details: TourChangeDetail[] = [];
    if (!previous || !current) {
      if (item.hotspot.type === 'scene') {
        const target = sceneLabel(current ? afterScenes : beforeScenes, item.hotspot.target);
        details.push(current ? { label: 'ฉากปลายทาง', after: target } : { label: 'ฉากปลายทาง', before: target });
      }
      changes.push({ id: `hotspot:${id}`, category, label: `${current ? 'เพิ่ม' : 'ลบ'}${name}ในฉาก ${place} · ${id}`, details });
      continue;
    }
    const from = previous.hotspot;
    const to = current.hotspot;
    if (previous.sceneId !== current.sceneId) {
      valueChange(details, 'ฉากที่วางปุ่ม', sceneLabel(beforeScenes, previous.sceneId), place);
    }
    valueChange(details, 'ประเภทปุ่ม', hotspotName(from.type), hotspotName(to.type));
    if (from.type === 'scene' && to.type === 'scene') {
      if (from.target !== to.target) {
        valueChange(details, 'ฉากปลายทาง', sceneLabel(beforeScenes, from.target), sceneLabel(afterScenes, to.target));
      }
      valueChange(details, 'ทิศทางลูกศร', from.direction ?? 'standard', to.direction ?? 'standard', directionLabel);
    } else if (from.type === 'scene') {
      details.push({ label: 'ฉากปลายทาง', before: sceneLabel(beforeScenes, from.target) });
    } else if (to.type === 'scene') {
      details.push({ label: 'ฉากปลายทาง', after: sceneLabel(afterScenes, to.target) });
    }
    valueChange(details, 'ตำแหน่งแนวนอน (yaw)', from.yaw, to.yaw, degrees);
    valueChange(details, 'ตำแหน่งแนวตั้ง (pitch)', from.pitch, to.pitch, degrees);
    if (details.length) changes.push({
      id: `hotspot:${id}`, category, label: `แก้${name}ในฉาก ${place} · ${id}`, details
    });
  }
  return changes;
}

export function paginateTourChanges(changes: readonly TourChange[], offset: number) {
  const counts: Record<TourChangeCategory, number> = { structure: 0, scene: 0, arrow: 0, info: 0 };
  for (const change of changes) counts[change.category] += 1;
  const next = offset + TOUR_REVISION_PAGE_SIZE;
  return { counts, changes: changes.slice(offset, next), nextOffset: next < changes.length ? next : null };
}
