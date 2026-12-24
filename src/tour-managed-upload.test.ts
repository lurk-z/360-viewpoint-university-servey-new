import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../app/api/admin/tour-assets/route';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), info: vi.fn(), remove: vi.fn(), duplicate: vi.fn(), insert: vi.fn(), audit: vi.fn()
}));
const path = '1793784572202-3d2755a4-9050-47e2-b1c0-ac1a763c97f0-panorama.jpg';
const publicUrl = `https://example.test/storage/v1/object/public/tour-panoramas/${path}`;

vi.mock('./server/auth', () => ({ requireAdmin: mocks.auth }));
vi.mock('./server/tour-structure-repository', () => ({ writeAdminAuditLog: mocks.audit }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({
  storage: { from: () => ({ info: mocks.info, remove: mocks.remove, getPublicUrl: () => ({ data: { publicUrl } }) }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.duplicate }) }), insert: mocks.insert })
}) }));

const input = {
  storagePath: path, publicUrl, fileName: 'Panorama.jpg', mimeType: 'image/jpeg',
  width: 4096, height: 2048, byteSize: 512, checksum: 'a'.repeat(64)
};
function request(data: Record<string, unknown>) {
  return new Request('https://example.test/api/admin/tour-assets', { method: 'POST', body: JSON.stringify(data) });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ userId: 'admin-id' });
  mocks.info.mockResolvedValue({ data: { size: input.byteSize, contentType: input.mimeType }, error: null });
  mocks.duplicate.mockResolvedValue({ data: null, error: null });
});

describe('Panorama finalization', () => {
  it('does not delete an existing object when returning a registered duplicate', async () => {
    mocks.duplicate.mockResolvedValue({ data: { id: 'existing', public_url: publicUrl }, error: null });
    const response = await POST(request(input));
    expect(await response.json()).toMatchObject({ duplicate: true, asset: { id: 'existing', publicUrl } });
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('does not register a foreign URL or a file with mismatched Storage metadata', async () => {
    expect((await POST(request({ ...input, publicUrl: 'https://example.test/unrelated.jpg' }))).status).toBe(400);
    expect((await POST(request({ ...input, byteSize: 1024 }))).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('retains the uploader in the project record and audit trail', async () => {
    mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: 'new-asset', public_url: publicUrl }, error: null }) }) });
    const response = await POST(request(input));
    expect(response.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ created_by: 'admin-id', storage_path: path, public_url: publicUrl }));
    expect(mocks.audit).toHaveBeenCalledWith({ actorId: 'admin-id', action: 'upload-tour-panorama', entityKind: 'tour_asset', entityId: 'new-asset' });
  });
});
