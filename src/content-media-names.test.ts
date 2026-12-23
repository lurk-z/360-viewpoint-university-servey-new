import { describe, expect, it } from 'vitest';
import {
  contentMediaNameLabels,
  contentMediaSearchKey,
  describeContentMediaFile,
  matchesContentMediaName,
  recoverContentMediaName
} from './content-media-names';

const objectId = '13b7fb48-c5a0-4e48-89fb-322e10abc123';
const path = '1793784572202-3d2755a4-9050-47e2-b1c0-ac1a763c97f0--.jpg';
const publicUrl = `https://example.test/storage/v1/object/public/content-media/${path}`;
const originalName = 'ห้องเรียน ตัวอย่าง FITM.JPG';
const base = { objectId, path, publicUrl, originalName: null, displayName: null };

describe('content media names', () => {
  it('uses the original filename without changing the Storage path or URL', () => {
    expect(describeContentMediaFile({ ...base, originalName })).toMatchObject({ originalName, name: originalName, path, publicUrl });
  });

  it('handles readable and unreadable legacy filenames without inventing a name', () => {
    expect(recoverContentMediaName('1793784572202-3d2755a4-9050-47e2-b1c0-ac1a763c97f0-fitm-01.jpg')).toBe('fitm-01.jpg');
    expect(recoverContentMediaName('ภาพเปิดงาน 01.PNG')).toBe('ภาพเปิดงาน 01.PNG');
    expect(recoverContentMediaName(path)).toBeNull();
    expect(describeContentMediaFile(base).name).toBe('ไม่ทราบชื่อเดิม · abc123');
  });

  it('searches both the alias and the original without losing the original when the alias is cleared', () => {
    const object = describeContentMediaFile({ ...base, originalName, displayName: 'หน้าคณะ Café' });
    for (const query of ['หน้าคณะ', '  FITM.jpg ', 'CAFE\u0301', 'abc123']) {
      expect(matchesContentMediaName(object, contentMediaSearchKey(query))).toBe(true);
    }
    expect(matchesContentMediaName(object, contentMediaSearchKey('หอพัก'))).toBe(false);
    expect(describeContentMediaFile({ ...object, displayName: null }).name).toBe(originalName);
  });

  it('distinguishes duplicate choices by object ID while keeping unique names as-is', () => {
    const first = describeContentMediaFile({ ...base, originalName });
    const second = describeContentMediaFile({ ...base, objectId: '23b7fb48-c5a0-4e48-89fb-322e10def456', originalName: originalName.toLowerCase() });
    const another = describeContentMediaFile({ ...base, objectId: '33b7fb48-c5a0-4e48-89fb-322e10def789', displayName: 'รูปที่สาม' });
    const labels = contentMediaNameLabels([first, second, another]);
    expect(labels.get(first.objectId)).toBe(`${originalName} · abc123`);
    expect(labels.get(second.objectId)).toBe(`${originalName.toLowerCase()} · def456`);
    expect(labels.get(another.objectId)).toBe('รูปที่สาม');
  });
});
