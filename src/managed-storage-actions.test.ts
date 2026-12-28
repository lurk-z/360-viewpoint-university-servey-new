import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inspectAccountStorage, prepareManagedStorageUpload } from '../app/admin/actions/storage';
import { createManagedStoragePath, managedUploadPathSchema } from './managed-storage';

const mocks = vi.hoisted(() => ({ sign: vi.fn(), bucket: vi.fn(), admin: vi.fn(), manager: vi.fn(), inventory: vi.fn(), findPanorama: vi.fn() }));
vi.mock('./server/auth', () => ({ requireAdmin: mocks.admin }));
vi.mock('./server/admin-access', () => ({ isCmsAccountManager: mocks.manager }));
vi.mock('./server/account-storage-inventory', () => ({ loadAccountStorageInventory: mocks.inventory }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({
  storage: { from: mocks.bucket }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.findPanorama }) }) })
}) }));

const actor = '00000000-0000-4000-8000-000000000010';
const target = '00000000-0000-4000-8000-000000000011';
const content = { bucket: 'content-media', fileName: 'ภาพ ตัวอย่าง.JPG', mimeType: 'image/jpeg', bytes: 128 };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue({ userId: actor });
  mocks.manager.mockResolvedValue(true);
  mocks.bucket.mockReturnValue({ createSignedUploadUrl: mocks.sign });
  mocks.sign.mockResolvedValue({ data: { token: 'scoped-token' }, error: null });
  mocks.findPanorama.mockResolvedValue({ data: null, error: null });
});

describe('CMS storage authorization', () => {
  it('requires Admin before granting a signed upload or disclosing account files', async () => {
    mocks.admin.mockRejectedValue(new Error('Access denied'));
    await expect(prepareManagedStorageUpload(content)).rejects.toThrow('Access denied');
    await expect(inspectAccountStorage(target, 0)).rejects.toThrow('Access denied');
    expect(mocks.sign).not.toHaveBeenCalled();
    expect(mocks.inventory).not.toHaveBeenCalled();
  });

  it('signs only a generated path in the intended bucket with overwrite disabled', async () => {
    const result = await prepareManagedStorageUpload({ ...content, path: 'existing.jpg', upsert: true });
    expect(result).toMatchObject({ bucket: 'content-media', token: 'scoped-token' });
    expect(mocks.bucket).toHaveBeenCalledWith('content-media');
    expect(mocks.sign).toHaveBeenCalledWith(expect.stringMatching(/^-?\d{13}-[\da-f-]{36}--\.jpg$/u), { upsert: false });
    expect(managedUploadPathSchema.safeParse(createManagedStoragePath('a..jpg', actor, 1793784572202)).success).toBe(true);
  });

  it('rejects unknown buckets, unsafe names, and size or type violations without signing', async () => {
    for (const input of [{ ...content, bucket: 'private' }, { ...content, fileName: '../local.jpg' },
      { ...content, bytes: 15 * 1024 * 1024 + 1 }, { ...content, bucket: 'tour-panoramas', mimeType: 'image/png' },
      { ...content, bucket: 'tour-panoramas', bytes: 20 * 1024 * 1024 + 1 }]) {
      expect(await prepareManagedStorageUpload(input)).toHaveProperty('error');
    }
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it('signs content media at 15 MB and still signs Panorama at 20 MB', async () => {
    await expect(prepareManagedStorageUpload({ ...content, bytes: 15 * 1024 * 1024 })).resolves.toHaveProperty('token');
    await expect(prepareManagedStorageUpload({ ...content, bucket: 'tour-panoramas', bytes: 20 * 1024 * 1024 })).resolves.toHaveProperty('token');
    expect(mocks.sign).toHaveBeenCalledTimes(2);
  });

  it('uses a registered Panorama instead of signing an unnecessary duplicate upload', async () => {
    mocks.findPanorama.mockResolvedValue({ data: { id: 'existing', public_url: 'https://example.test/old.jpg', file_name: 'old.jpg' }, error: null });
    const result = await prepareManagedStorageUpload({ ...content, bucket: 'tour-panoramas', checksum: 'a'.repeat(64) });
    expect(result).toMatchObject({ existingAsset: { id: 'existing', publicUrl: 'https://example.test/old.jpg' } });
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it('uses the signed-in actor for paged inventory and stops on malformed targets', async () => {
    mocks.inventory.mockResolvedValue({ files: [], buckets: [], totalFiles: 0, totalBuckets: 0, page: 1 });
    expect(await inspectAccountStorage(target, 1)).toMatchObject({ report: { page: 1 } });
    expect(mocks.inventory).toHaveBeenCalledWith(actor, target, 1);
    expect(await inspectAccountStorage('not-a-uuid', 0)).toHaveProperty('error');
    expect(await inspectAccountStorage(target, -1)).toHaveProperty('error');
    expect(mocks.inventory).toHaveBeenCalledTimes(1);
  });

  it('still allows ordinary Admin uploads but not account ownership lookups', async () => {
    mocks.manager.mockResolvedValue(false);
    expect(await inspectAccountStorage(target, 0)).toHaveProperty('error');
    expect(mocks.inventory).not.toHaveBeenCalled();
    expect(await prepareManagedStorageUpload(content)).toHaveProperty('token');
  });
});
