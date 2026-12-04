import type { TourStructureData, TourStructureScene } from './tour-structure';

export type TourHotspot = TourStructureScene['hotspots'][number];
export type TourArrow = Extract<TourHotspot, { type: 'scene' }>;
export type HotspotPosition = Pick<TourHotspot, 'yaw' | 'pitch'>;

export function updateTourDraftScene(
  data: TourStructureData,
  sceneId: string,
  update: (scene: TourStructureScene) => TourStructureScene
): TourStructureData {
  return { ...data, scenes: data.scenes.map((scene) => scene.id === sceneId ? update(scene) : scene) };
}

export function incomingTourArrows(data: TourStructureData, target: string) {
  return data.scenes.filter((scene) => scene.id !== target).flatMap((scene) =>
    scene.hotspots.flatMap((hotspot) => hotspot.type === 'scene' && hotspot.target === target
      ? [{ sceneId: scene.id, title: scene.title.th, hotspotId: hotspot.id, archived: Boolean(scene.archived) }]
      : [])
  );
}

export function activeIncomingTourArrows(data: TourStructureData, target: string) {
  return incomingTourArrows(data, target).filter((source) => !source.archived);
}

export function removeTourDraftScene(data: TourStructureData, id: string): TourStructureData {
  if (id === data.startSceneId || !data.scenes.some((scene) => scene.id === id) || incomingTourArrows(data, id).length) return data;
  return { ...data, scenes: data.scenes.filter((scene) => scene.id !== id) };
}

export function toggleTourSceneArchive(data: TourStructureData, id: string): TourStructureData {
  const scene = data.scenes.find((item) => item.id === id);
  if (!scene) return data;
  if (!scene.archived && (id === data.startSceneId || activeIncomingTourArrows(data, id).length)) return data;
  return updateTourDraftScene(data, id, (current) => ({ ...current, archived: current.archived ? undefined : true }));
}
