import { resolveTourScene, type PublicContentSnapshot } from './content';
import type { LocalizedText, SceneId, TourScene } from './tour-data';
import { fitmClassrooms } from './tour-supplemental-media';

export const FITM_FACULTY_SLUG = 'industrial-technology-and-management';

interface FitmDestinationDefinition {
  readonly sceneId: SceneId;
  readonly title: LocalizedText;
  readonly detail?: LocalizedText;
}

const FITM_DESTINATIONS: readonly FitmDestinationDefinition[] = [
  { sceneId: 'puangSaedRoom', title: { th: 'ห้องพวงแสด', en: 'Phuang Saed Room' } },
  { sceneId: 'puangKhramRoom1', title: { th: 'ห้องพวงคราม 1', en: 'Phuang Khram Room 1' } },
  {
    sceneId: 'fitmInterior10',
    title: { th: 'สำนักงานและหน่วยบริการการศึกษา ชั้น 1', en: 'Office and Educational Services, Floor 1' },
    detail: { th: 'ไปยังโถงงานบริการการศึกษา FITM', en: 'Opens the FITM Educational Services Lobby' }
  },
  {
    sceneId: 'fitmCoworkingSpace1',
    title: { th: 'Co-working Space', en: 'Co-working Space' },
    detail: { th: 'ไปยังทางเข้า Co-working Space', en: 'Opens the Co-working Space entrance' }
  }
];

export function normalizeDestinationQuery(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase();
}

function searchableText(scene: TourScene): string[] {
  return [
    scene.id, scene.title.th, scene.title.en, scene.description.th, scene.description.en,
    ...scene.tags.th, ...scene.tags.en
  ];
}

export function getTourDestinationResults(
  scenes: readonly TourScene[],
  content: PublicContentSnapshot,
  query: string
) {
  const needle = normalizeDestinationQuery(query);
  const matches = (values: readonly string[]): boolean => !needle
    || normalizeDestinationQuery(values.join(' ')).includes(needle);
  const sceneById = new Map(scenes.map((raw) => [raw.id, resolveTourScene(raw, content)]));
  const fitm = FITM_DESTINATIONS.flatMap(({ sceneId, title, detail }) => {
    const scene = sceneById.get(sceneId);
    if (!scene || !matches([...searchableText(scene), title.th, title.en, detail?.th ?? '', detail?.en ?? ''])) return [];
    return [{ sceneId, title, detail }];
  });
  const shownFitmIds = new Set(fitm.map(({ sceneId }) => sceneId));
  const other = [...sceneById.values()].filter((scene) => !shownFitmIds.has(scene.id)
    && (needle ? matches(searchableText(scene)) : scene.mapLandmark));
  const showClassrooms = matches([
    fitmClassrooms.title.th, fitmClassrooms.title.en,
    ...fitmClassrooms.items.flatMap(({ title }) => [title.th, title.en])
  ]);
  return { fitm, other, showClassrooms };
}
