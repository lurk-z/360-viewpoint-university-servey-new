import { describe, expect, it } from 'vitest';
import { allowsPanoramaPrefetch, getNextPanoramaToPrefetch } from './mobile-tour-performance';
import { getScene, type SceneHotspot } from './tour-data';

describe('mobile panorama prefetch', () => {
  it('limits warming to confirmed fast connections without data saver', () => {
    expect(allowsPanoramaPrefetch()).toBe(false);
    expect(allowsPanoramaPrefetch({ effectiveType: '3g' })).toBe(false);
    expect(allowsPanoramaPrefetch({ effectiveType: '4g', saveData: true })).toBe(false);
    expect(allowsPanoramaPrefetch({ effectiveType: '4g', saveData: false })).toBe(true);
  });

  it('picks a single nearby link across the 180° boundary without warming the way back', () => {
    const link = (target: string, yaw: number): SceneHotspot => ({
      id: target, type: 'scene', target, yaw, pitch: 0
    });
    const links = [link('entrance', 179), link('entranceRoad', -173), link('memorial', 160)];
    expect(getNextPanoramaToPrefetch(links, 179, 'entrance', getScene)?.id).toBe('entranceRoad');
    expect(getNextPanoramaToPrefetch(links.slice(0, 1), 179, 'entrance', getScene)).toBeUndefined();
  });
});
