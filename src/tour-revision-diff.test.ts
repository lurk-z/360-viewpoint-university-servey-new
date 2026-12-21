import { describe, expect, it } from 'vitest';
import { compareTourStructures, paginateTourChanges } from './tour-revision-diff';
import type { TourStructureData, TourStructureScene } from './tour-structure';

function scene(id: string, title = id): TourStructureScene {
  return {
    id, title: { th: title, en: id }, description: { th: 'รายละเอียด', en: 'Description' },
    tags: { th: ['ป้าย'], en: ['Label'] },
    panorama: '/mainimages/test.jpg', initialView: { yaw: 0, pitch: 1, zoom: 10 },
    mapPosition: { x: 10, y: 25 }, hotspots: []
  };
}

function snapshot(...scenes: TourStructureScene[]): TourStructureData {
  return { schemaVersion: 1, startSceneId: 'gate', map: { image: '/map.png', width: 100, height: 100 }, scenes };
}

describe('tour revision descriptions', () => {
  it('reports changes to scenes, arrows, Info and tour settings without exposing image URLs', () => {
    const gate = scene('gate', 'ประตู');
    const oldHall = scene('oldHall', 'ห้องเดิม');
    gate.hotspots = [
      { id: 'go-to-hall', type: 'scene', target: 'oldHall', yaw: 10, pitch: 0 },
      { id: 'campus-info', type: 'info', yaw: 10, pitch: 0 }
    ];
    const before = snapshot(gate, oldHall, scene('lobby', 'โถง'));
    const newHall = scene('newHall', 'ห้องใหม่');
    newHall.hotspots = [
      { id: 'go-to-hall', type: 'scene', target: 'gate', yaw: 12, pitch: -2, direction: 'down' }
    ];
    const after = snapshot(
      { ...gate, panorama: 'https://images.example.com/photo.jpg?secret=hidden', hotspots: [{ id: 'campus-info', type: 'info', yaw: 25, pitch: 0 }],
        title: { ...gate.title, th: 'ประตูหลัก' }, initialView: { ...gate.initialView, zoom: 20 }, mapPosition: { x: 25, y: 55 } },
      newHall,
      { ...scene('lobby', 'โถง'), archived: true }
    );
    after.startSceneId = 'newHall';
    after.map.image = 'https://images.example.com/map.jpg?secret=hidden';

    const changes = compareTourStructures(before, after);
    const byId = new Map(changes.map((change) => [change.id, change]));
    expect(byId.get('scene:oldHall')?.label).toContain('ลบฉาก');
    expect(byId.get('scene:newHall')?.label).toContain('เพิ่มฉาก');
    expect(byId.get('scene:lobby')?.label).toContain('เก็บฉากเข้าคลัง');
    expect(byId.get('scene:gate')?.details).toEqual(expect.arrayContaining([
      { label: 'ชื่อ (ไทย)', before: 'ประตู', after: 'ประตูหลัก' },
      { label: 'ระดับซูมเริ่มต้น', before: '10', after: '20' },
      { label: 'พิกัดแผนที่ (X, Y)', before: '10, 25', after: '25, 55' }
    ]));
    expect(byId.get('hotspot:go-to-hall')?.details).toEqual(expect.arrayContaining([
      { label: 'ฉากที่วางปุ่ม', before: 'ประตู (gate)', after: 'ห้องใหม่ (newHall)' },
      { label: 'ฉากปลายทาง', before: 'ห้องเดิม (oldHall)', after: 'ประตูหลัก (gate)' },
      { label: 'ทิศทางลูกศร', before: 'ทั่วไป', after: 'ลงชั้น' }
    ]));
    expect(byId.get('hotspot:campus-info')?.details).toContainEqual({
      label: 'ตำแหน่งแนวนอน (yaw)', before: '10°', after: '25°'
    });
    expect(byId.get('structure')?.details).toContainEqual({ label: 'เปลี่ยนภาพแผนที่' });
    expect(JSON.stringify(changes)).not.toMatch(/images\.example|secret|snapshot/);
  });

  it('ignores equivalent boolean/direction defaults, but distinguishes a reorder from adding a new scene', () => {
    const gate = scene('gate');
    gate.hotspots = [{ id: 'go-to-hall', type: 'scene', target: 'hall', yaw: 10, pitch: 0 }];
    const hall = scene('hall');
    const before = snapshot(gate, hall);
    const equivalent = {
      ...gate, archived: false, mapLandmark: false,
      hotspots: [{ id: 'go-to-hall', type: 'scene', target: 'hall', yaw: 10, pitch: 0, direction: 'standard' }]
    } satisfies TourStructureScene;
    expect(compareTourStructures(before, snapshot(equivalent, hall))).toEqual([]);
    expect(compareTourStructures(before, snapshot(scene('newRoom'), equivalent, hall)).map(({ id }) => id)).toEqual(['scene:newRoom']);
    expect(compareTourStructures(before, snapshot(hall, equivalent)).map(({ id }) => id)).toEqual(['structure']);
  });

  it('paginates details while retaining total counts', () => {
    const gate = scene('gate');
    const more = Array.from({ length: 21 }, (_, i) => scene(`room${i}`));
    const changes = compareTourStructures(snapshot(gate), snapshot(gate, ...more));
    const first = paginateTourChanges(changes, 0);
    const second = paginateTourChanges(changes, 20);
    expect(first.counts).toEqual({ structure: 0, scene: 21, arrow: 0, info: 0 });
    expect(first.changes).toHaveLength(20);
    expect(first.nextOffset).toBe(20);
    expect(second.changes.map(({ id }) => id)).toEqual(['scene:room20']);
    expect(second.nextOffset).toBeNull();
  });

  it('distinguishes restoring an archived scene from adding it, and lists added and removed hotspots', () => {
    const gate = scene('gate');
    const hall = scene('hall');
    gate.hotspots = [{ id: 'old-info', type: 'info', yaw: 0, pitch: 1 }];
    const before = snapshot(gate, { ...hall, archived: true });
    const after = snapshot({ ...gate, hotspots: [{ id: 'gate-hall', type: 'scene', target: 'hall', yaw: 0, pitch: 1 }] }, hall);
    const labels = compareTourStructures(before, after).map(({ label }) => label);
    expect(labels).toEqual([
      expect.stringContaining('คืนฉากจากคลัง'),
      expect.stringContaining('เพิ่มลูกศร'),
      expect.stringContaining('ลบจุด Info')
    ]);
  });
});
