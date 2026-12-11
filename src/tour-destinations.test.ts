import { describe, expect, it } from 'vitest';
import { createFallbackContentSnapshot } from './content';
import { fallbackTourScenes } from './tour-data';
import { getTourDestinationResults } from './tour-destinations';
import { createFallbackTourStructureSnapshot, toRuntimeTourScenes } from './tour-structure';

const content = createFallbackContentSnapshot();

describe('FITM destination shortcuts', () => {
  it('lists the four shortcuts in order and keeps the usual landmarks separate', () => {
    const result = getTourDestinationResults(fallbackTourScenes, content, '');
    expect(result.fitm.map(({ sceneId }) => sceneId)).toEqual([
      'puangSaedRoom', 'puangKhramRoom1', 'fitmInterior10', 'fitmCoworkingSpace1'
    ]);
    expect(result.fitm[2]?.detail?.th).toContain('โถงงานบริการการศึกษา');
    expect(result.showClassrooms).toBe(true);
    expect(result.other.some((scene) => scene.id === 'entrance')).toBe(true);
    expect(result.other.every((scene) => !result.fitm.some(({ sceneId }) => sceneId === scene.id))).toBe(true);
  });

  it.each([
    ['พวงแสด', 'puangSaedRoom'],
    ['PHUANG KHRAM', 'puangKhramRoom1'],
    ['สำนักงานและหน่วยบริการการศึกษา', 'fitmInterior10'],
    [' Co-working Space ', 'fitmCoworkingSpace1']
  ])('finds the shortcut for %s without duplicate scene cards', (query, expectedId) => {
    const result = getTourDestinationResults(fallbackTourScenes, content, query);
    expect(result.fitm.filter(({ sceneId }) => sceneId === expectedId)).toHaveLength(1);
    expect(result.other.some((scene) => scene.id === expectedId)).toBe(false);
    expect(result.showClassrooms).toBe(false);
  });

  it.each(['ห้องเรียน', 'sample classrooms', '4-20', '4-01B'])('finds the existing media viewer by %s', (query) => {
    expect(getTourDestinationResults(fallbackTourScenes, content, query).showClassrooms).toBe(true);
  });

  it('does not suggest an archived or missing scene while keeping classrooms available', () => {
    const { data } = createFallbackTourStructureSnapshot();
    const scenes = data.scenes.filter(({ id }) => id !== 'puangKhramRoom1').map((scene) => (
      scene.id === 'puangSaedRoom' ? { ...scene, archived: true } : scene
    ));
    const runtimeScenes = toRuntimeTourScenes({ ...data, scenes });
    const result = getTourDestinationResults(runtimeScenes, content, '');
    expect(result.fitm.map(({ sceneId }) => sceneId)).toEqual(['fitmInterior10', 'fitmCoworkingSpace1']);
    expect(result.showClassrooms).toBe(true);
    const search = getTourDestinationResults(runtimeScenes, content, 'puangSaedRoom');
    expect(search.fitm).toEqual([]);
    expect(search.other).toEqual([]);
  });
});
