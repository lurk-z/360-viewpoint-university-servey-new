import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadContentMediaLibrary } from './content-media-library';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), list: vi.fn(), lookup: vi.fn() }));
const url = (path: string) => `https://example.test/storage/v1/object/public/content-media/${path}`;

vi.mock('server-only', () => ({}));
vi.mock('./auth', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('../../lib/supabase/server', () => ({ createServerSupabaseClient: () => ({
  storage: { from: () => ({ list: mocks.list, getPublicUrl: (path: string) => ({ data: { publicUrl: url(path) } }) }) }
}) }));
vi.mock('../../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({
  from: () => ({ select: () => ({ in: mocks.lookup }) })
}) }));

beforeEach(() => vi.resetAllMocks());

describe('content media library', () => {
  it('reads private labels only for listed objects with matching IDs and paths', async () => {
    mocks.list.mockResolvedValue({ data: [{ id: 'one', name: 'one.jpg' }, { id: 'two', name: 'new.jpg' }, { id: null, name: 'folder' }], error: null });
    mocks.lookup.mockResolvedValue({ data: [
      { object_id: 'one', storage_path: 'one.jpg', original_file_name: 'รูปเดิม.JPG', display_name: 'หน้าอาคาร' },
      { object_id: 'two', storage_path: 'old.jpg', original_file_name: 'ชื่อไฟล์ที่ไม่ตรง.jpg', display_name: 'ไม่ควรแสดง' }
    ], error: null });

    const result = await loadContentMediaLibrary();
    expect(mocks.lookup).toHaveBeenCalledWith('object_id', ['one', 'two']);
    expect(result.namesAvailable).toBe(true);
    expect(result.items).toMatchObject([
      { objectId: 'one', name: 'หน้าอาคาร', originalName: 'รูปเดิม.JPG', publicUrl: url('one.jpg') },
      { objectId: 'two', name: 'new.jpg', originalName: null, publicUrl: url('new.jpg') }
    ]);
  });

  it('keeps image URLs available if the metadata migration has not run', async () => {
    mocks.list.mockResolvedValue({ data: [{ id: 'one', name: 'old-photo.jpg' }], error: null });
    mocks.lookup.mockResolvedValue({ data: null, error: { code: 'PGRST205' } });

    expect(await loadContentMediaLibrary()).toMatchObject({
      namesAvailable: false,
      storageError: null,
      items: [{ name: 'old-photo.jpg', publicUrl: url('old-photo.jpg') }]
    });
  });

  it('splits large batches of IDs into bounded metadata queries without dropping items', async () => {
    const objects = Array.from({ length: 200 }, (_, index) => ({ id: `id-${index}`, name: `photo-${index}.jpg` }));
    mocks.list.mockResolvedValue({ data: objects, error: null });
    mocks.lookup.mockResolvedValue({ data: [], error: null });

    expect((await loadContentMediaLibrary()).items).toHaveLength(200);
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
    expect(mocks.lookup).toHaveBeenNthCalledWith(1, 'object_id', objects.slice(0, 100).map(({ id }) => id));
    expect(mocks.lookup).toHaveBeenNthCalledWith(2, 'object_id', objects.slice(100).map(({ id }) => id));
  });
});
