import { beforeEach, describe, expect, it, vi } from 'vitest';
import { completeManagedContentMediaUpload, deleteMediaAction, recordMediaOriginalNameAction, setMediaDisplayNameAction } from '../../app/admin/actions/media';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(), revalidatePath: vi.fn(), writeAdminAuditLog: vi.fn(),
  info: vi.fn(), upsert: vi.fn(), remove: vi.fn(), getMediaUsageIndex: vi.fn()
}));

const objectId = '13b7fb48-c5a0-4e48-89fb-322e10abc123';
const path = '1793784572202-3d2755a4-9050-47e2-b1c0-ac1a763c97f0--.jpg';
const publicUrl = `https://example.test/storage/v1/object/public/content-media/${path}`;

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath, updateTag: vi.fn() }));
vi.mock('./auth', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('./content-repository', () => ({ PUBLIC_CONTENT_CACHE_TAG: 'public-content' }));
vi.mock('./tour-place-sync', () => ({ DuplicateTourPlaceIdError: class extends Error {} }));
vi.mock('./tour-structure-repository', () => ({ writeAdminAuditLog: mocks.writeAdminAuditLog }));
vi.mock('./media-usage', () => ({ getMediaUsageIndex: mocks.getMediaUsageIndex }));
vi.mock('../../lib/supabase/server', () => ({}));
vi.mock('../../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({
  from: () => ({ upsert: mocks.upsert }),
  storage: { from: () => ({ info: mocks.info, remove: mocks.remove, getPublicUrl: () => ({ data: { publicUrl } }) }) }
}) }));

function input(fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({ objectId, path, ...fields })) form.set(key, value);
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireAdmin.mockResolvedValue({ userId: 'admin-id' });
  mocks.info.mockResolvedValue({ data: { id: objectId }, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
});

describe('content media name actions', () => {
  it('records the uploader separately and only finalizes a file with matching Storage metadata', async () => {
    mocks.info.mockResolvedValue({ data: { id: objectId, contentType: 'image/jpeg', size: 128 }, error: null });
    expect(await completeManagedContentMediaUpload(path, 'รูป.jpg', 'image/jpeg', 127)).toMatchObject({ status: 'error' });
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.writeAdminAuditLog).not.toHaveBeenCalled();
    expect(await completeManagedContentMediaUpload(path, 'รูป.jpg', 'image/jpeg', 128)).toMatchObject({ status: 'success' });
    expect(mocks.writeAdminAuditLog).toHaveBeenCalledWith({ actorId: 'admin-id', action: 'upload-content-media', entityKind: 'media', entityId: path });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('records the exact uploaded filename without replacing the alias', async () => {
    const originalName = 'ภาพ คณะ FITM รุ่น 1.JPG';
    expect(await recordMediaOriginalNameAction(input({ originalName }))).toMatchObject({ status: 'success' });
    expect(mocks.info).toHaveBeenCalledWith(path);
    expect(mocks.upsert).toHaveBeenCalledWith({ object_id: objectId, storage_path: path, original_file_name: originalName }, { onConflict: 'object_id', defaultToNull: false });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin', 'layout');
  });

  it('saves a Thai display name at upload along with the exact original filename without renaming the object', async () => {
    mocks.info.mockResolvedValue({ data: { id: objectId, contentType: 'image/jpeg', size: 128 }, error: null });
    expect(await completeManagedContentMediaUpload(path, 'ภาพ คณะ.JPG', 'image/jpeg', 128, '  ด้านหน้าอาคาร  '))
      .toMatchObject({ status: 'success' });
    expect(mocks.upsert).toHaveBeenCalledWith({ object_id: objectId, storage_path: path, original_file_name: 'ภาพ คณะ.JPG', display_name: 'ด้านหน้าอาคาร' },
      { onConflict: 'object_id', defaultToNull: false });
    expect(mocks.info).toHaveBeenCalledTimes(1);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('rejects control characters in the upload display name without accepting any label', async () => {
    expect(await completeManagedContentMediaUpload(path, 'ภาพ คณะ.JPG', 'image/jpeg', 128, 'ด้านหน้า\nอาคาร'))
      .toMatchObject({ status: 'error' });
    expect(mocks.info).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('sets and then clears the alias without modifying the original filename or the image', async () => {
    expect(await setMediaDisplayNameAction(input({ displayName: '  อาคาร FITM  ' }))).toMatchObject({ status: 'success' });
    expect(await setMediaDisplayNameAction(input({ displayName: '   ' }))).toMatchObject({ status: 'success' });
    expect(mocks.upsert).toHaveBeenNthCalledWith(1, { object_id: objectId, storage_path: path, display_name: 'อาคาร FITM' }, { onConflict: 'object_id', defaultToNull: false });
    expect(mocks.upsert).toHaveBeenNthCalledWith(2, { object_id: objectId, storage_path: path, display_name: null }, { onConflict: 'object_id', defaultToNull: false });
    expect(mocks.writeAdminAuditLog).toHaveBeenCalledWith({ actorId: 'admin-id', action: 'set-media-display-name', entityKind: 'media', entityId: path });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('requires Admin access before inspecting Storage or writing metadata', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('not an Admin'));
    await expect(recordMediaOriginalNameAction(input({ originalName: 'test.jpg' }))).rejects.toThrow('not an Admin');
    await expect(setMediaDisplayNameAction(input({ displayName: 'อาคาร' }))).rejects.toThrow('not an Admin');
    expect(mocks.info).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('does not write a name for a path whose Storage object has a different ID', async () => {
    mocks.info.mockResolvedValue({ data: { id: '23b7fb48-c5a0-4e48-89fb-322e10abc123' }, error: null });
    expect(await setMediaDisplayNameAction(input({ displayName: 'อาคาร' }))).toMatchObject({ status: 'error' });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('rejects invalid name and identity inputs before calling Storage', async () => {
    expect(await setMediaDisplayNameAction(input({ displayName: 'ก'.repeat(256) }))).toMatchObject({ status: 'error' });
    expect(await setMediaDisplayNameAction(input({ displayName: 'อาคาร', path: '../one.jpg' }))).toMatchObject({ status: 'error' });
    expect(await recordMediaOriginalNameAction(input({ originalName: '   ' }))).toMatchObject({ status: 'error' });
    expect(mocks.info).not.toHaveBeenCalled();
  });

  it('reports the missing migration without deleting the uploaded image', async () => {
    mocks.upsert.mockResolvedValue({ error: { code: 'PGRST205' } });
    expect(await recordMediaOriginalNameAction(input({ originalName: 'รูป.jpg' }))).toEqual({
      status: 'error', message: 'โปรเจกต์นี้ยังไม่ได้ใช้ Migration สำหรับบันทึกชื่อรูป'
    });
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('still blocks deleting an image referenced by content', async () => {
    mocks.getMediaUsageIndex.mockResolvedValue({ [path]: [{ kind: 'faculties' }] });
    expect(await deleteMediaAction(input())).toMatchObject({ status: 'error' });
    expect(mocks.getMediaUsageIndex).toHaveBeenCalledWith([{ path, publicUrl }]);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
