import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBootstrapTourStructureData } from './tour-structure';
import { GET } from '../app/api/admin/tour-revisions/route';

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), dbFetch: vi.fn() }));
vi.mock('./server/auth', () => ({ getAdminSession: mocks.getSession }));
vi.mock('next/cache', () => ({ unstable_cache: (callback: unknown) => callback }));
vi.mock('../lib/supabase/admin', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  return {
    createAdminSupabaseClient: () => createClient('https://example.supabase.co', 'test-key', {
      auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
      global: { fetch: mocks.dbFetch }
    })
  };
});

const id = '00000000-0000-4000-8000-000000000036';
const createdAt = '2026-12-21T08:05:00.123456+00:00';
const request = (query = `id=${id}`) => new Request(`http://localhost/api/admin/tour-revisions?${query}`);
const structure = createBootstrapTourStructureData();
const revision = (action: string, snapshot: unknown = structure) => ({ id, action, version: 36, created_at: createdAt, snapshot });
const rows = (...data: object[]) => mocks.dbFetch.mockResolvedValueOnce(Response.json(data));
const dbUrl = (index: number) => new URL(String(mocks.dbFetch.mock.calls[index]?.[0]));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue({ role: 'editor' });
});

describe('tour history comparison endpoint', () => {
  it('rejects unauthenticated and invalid requests before reading any snapshots', async () => {
    mocks.getSession.mockResolvedValueOnce(null);
    const denied = await GET(request());
    expect(denied.status).toBe(401);
    expect(denied.headers.get('Cache-Control')).toBe('private, no-store');
    expect((await GET(request('id=wrong'))).status).toBe(400);
    expect((await GET(request(`id=${id}&offset=-1`))).status).toBe(400);
    expect(mocks.dbFetch).not.toHaveBeenCalled();
  });

  it.each(['save', 'restore'])('compares %s against an earlier draft, excluding publish events', async (action) => {
    const changed = structuredClone(structure);
    changed.scenes[0]!.title.th = 'ลานมหาวิทยาลัย (ชื่อใหม่)';
    rows(revision(action, changed)).mockResolvedValueOnce(Response.json([{ version: 34, snapshot: structure }]));
    const result = await GET(request());
    const body = await result.json();
    expect(body).toMatchObject({ status: 'compared', scope: 'draft', baseVersion: 34, draftGap: true, counts: { scene: 1 } });
    expect(body.changes[0].details).toContainEqual({ label: 'ชื่อ (ไทย)', before: structure.scenes[0]!.title.th, after: 'ลานมหาวิทยาลัย (ชื่อใหม่)' });
    expect(dbUrl(0).searchParams.get('id')).toBe(`eq.${id}`);
    expect(dbUrl(1).searchParams.get('project_id')).toBe('eq.main');
    expect(dbUrl(1).searchParams.get('action')).toBe('in.(create,save,restore)');
    expect(dbUrl(1).searchParams.get('version')).toBe('lt.36');
    expect(dbUrl(1).searchParams.get('limit')).toBe('1');
    expect(result.headers.get('Cache-Control')).toBe('private, no-store');
    expect(JSON.stringify(body)).not.toMatch(/snapshot|storage\/v1/);
  });

  it('uses previous published snapshots, including republishing an unchanged version', async () => {
    mocks.getSession.mockResolvedValueOnce({ role: 'admin' });
    rows(revision('publish')).mockResolvedValueOnce(Response.json([{ version: 36, snapshot: structure }]));
    const result = await GET(request());
    expect(await result.json()).toMatchObject({
      status: 'compared', scope: 'published', baseVersion: 36, draftGap: false, changes: []
    });
    const query = dbUrl(1).searchParams;
    expect(query.get('action')).toBe('in.(create,publish)');
    expect(query.get('or')).toContain(`created_at.lt.${createdAt}`);
    expect(query.get('version')).toBeNull();
  });

  it('distinguishes initial, missing and invalid historical snapshots', async () => {
    rows(revision('create'));
    expect(await (await GET(request())).json()).toEqual({ status: 'initial' });
    rows(revision('save')).mockResolvedValueOnce(Response.json([]));
    expect(await (await GET(request())).json()).toEqual({ status: 'no-baseline' });
    rows(revision('restore')).mockResolvedValueOnce(Response.json([{ version: 35, snapshot: {} }]));
    expect(await (await GET(request())).json()).toEqual({ status: 'unavailable' });
    rows();
    expect((await GET(request())).status).toBe(404);
  });

  it('does not expose the upstream error message if the database is unavailable', async () => {
    mocks.dbFetch.mockResolvedValueOnce(Response.json({ message: 'Private database detail' }, { status: 500 }));
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('Private database detail');
  });
});
