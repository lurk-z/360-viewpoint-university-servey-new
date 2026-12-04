import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeTourStructure, createBootstrapTourStructureData, tourStructureDataSchema, type TourStructureData } from './tour-structure';
import { activeIncomingTourArrows, incomingTourArrows, removeTourDraftScene, toggleTourSceneArchive, updateTourDraftScene, type TourArrow } from './admin-tour-draft';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  requireStaff: vi.fn(),
  getAdminTourProject: vi.fn(),
  from: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  writeAudit: vi.fn()
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({ from: mocks.from }) }));
vi.mock('./server/auth', () => ({ requireAdmin: mocks.requireAdmin, requireStaff: mocks.requireStaff }));
vi.mock('./server/content-repository', () => ({ PUBLIC_CONTENT_CACHE_TAG: 'public-content' }));
vi.mock('./server/tour-structure-repository', () => ({
  getAdminTourProject: mocks.getAdminTourProject, TOUR_PROJECT_ID: 'main',
  TOUR_STRUCTURE_CACHE_TAG: 'tour-structure', writeAdminAuditLog: mocks.writeAudit
}));
vi.mock('./server/admin-action-shared', () => {
  class AdminActionError extends Error {}
  return {
    AdminActionError,
    actionFailure: (error: unknown, fallback: string) => ({
      status: 'error', message: error instanceof AdminActionError ? error.message : fallback
    }),
    actionSuccess: (message: string) => ({ status: 'success', message }),
    formText: (form: FormData, key: string) => String(form.get(key) ?? '')
  };
});

import { publishTourStructureAction, restoreTourRevisionAction, saveTourStructureAction } from '../app/admin/actions/tour';

const idle = { status: 'idle', message: '' } as const;
const arrow = (id: string, target: string): TourArrow => ({ id, type: 'scene', target, yaw: 40, pitch: -12 });

function legacyStructure(): TourStructureData {
  const { map, scenes: [template] } = createBootstrapTourStructureData();
  return tourStructureDataSchema.parse({
    schemaVersion: 1,
    map,
    startSceneId: 'entry',
    scenes: [
      { ...template, id: 'entry', hotspots: [arrow('entry-to-hall', 'hall'), arrow('old-entry-arrow', 'hall')] },
      { ...template, id: 'hall', hotspots: [arrow('hall-to-entry', 'entry')] }
    ]
  });
}

function withNewScene(base: TourStructureData): TourStructureData {
  const changed = updateTourDraftScene(base, 'entry', (scene) => ({
    ...scene,
    hotspots: [arrow('entry-to-hall', 'hall'), arrow('entry-to-lab', 'newLab')]
  }));
  return {
    ...changed,
    scenes: [...changed.scenes, {
      ...changed.scenes[0]!, id: 'newLab', hotspots: [arrow('lab-to-entry', 'entry')]
    }]
  };
}

function form(version: number, structure?: TourStructureData): FormData {
  const fields = new FormData();
  fields.set('draftVersion', String(version));
  if (structure) fields.set('structure', JSON.stringify(structure));
  return fields;
}

let published: TourStructureData;
let draft: TourStructureData;
let writes: Array<Record<string, unknown>>;
let revisions: Array<Record<string, unknown>>;
let version: number;
let simulateRace: boolean;

beforeEach(() => {
  vi.resetAllMocks();
  published = legacyStructure();
  draft = structuredClone(published);
  writes = [];
  revisions = [];
  version = 3;
  simulateRace = false;
  mocks.requireStaff.mockResolvedValue({ userId: 'staff-test', role: 'editor' });
  mocks.requireAdmin.mockResolvedValue({ userId: 'admin-test' });
  mocks.getAdminTourProject.mockImplementation(async () => ({ installed: true, draft, published, draftVersion: version }));
  mocks.from.mockImplementation((table: string) => {
    if (table === 'tour_revisions') {
      const query = {
        select: () => query, eq: () => query, single: async () => ({ data: { snapshot: legacyStructure() }, error: null }),
        insert: async (row: Record<string, unknown>) => { revisions.push(row); return { error: null }; }
      };
      return query;
    }
    if (table !== 'tour_projects') throw new Error('Unexpected table in test: ' + table);
    return { update: (row: Record<string, unknown>) => {
      let expectedVersion: number | undefined;
      const query = {
        eq: (key: string, value: number) => {
          if (key === 'draft_version') expectedVersion = value;
          return query;
        },
        select: () => query,
        maybeSingle: async () => {
          if (simulateRace || expectedVersion !== version) return { data: null, error: null };
          writes.push(row);
          if (row.draft_data) {
            draft = tourStructureDataSchema.parse(row.draft_data);
            version = Number(row.draft_version);
          }
          if (row.published_data) published = tourStructureDataSchema.parse(row.published_data);
          return { data: { id: 'main' }, error: null };
        }
      };
      return query;
    } };
  });
});

describe('Admin owns the tour draft', () => {
  it('saves a new scene and its arrows, including deletion and repositioning, without changing Public', async () => {
    const saved = withNewScene(draft);
    saved.scenes[0]!.hotspots[0]!.yaw = -52;
    expect(await saveTourStructureAction(idle, form(3, saved))).toMatchObject({ status: 'success' });
    expect(draft.scenes[0]!.hotspots.map(({ id, yaw }) => [id, yaw])).toEqual([['entry-to-hall', -52], ['entry-to-lab', 40]]);
    expect(published.scenes.map(({ id }) => id)).not.toContain('newLab');
    expect(writes[0]).not.toHaveProperty('published_data');
    expect(mocks.updateTag).not.toHaveBeenCalled();

    expect(await publishTourStructureAction(idle, form(4))).toMatchObject({ status: 'success' });
    expect(published).toEqual(draft);
    expect(mocks.requireAdmin).toHaveBeenCalledTimes(1);
    expect(mocks.updateTag).toHaveBeenCalledWith('tour-structure');
  });

  it('rejects missing targets, but lets Editor save unconnected work that Admin cannot publish', async () => {
    const invalid = withNewScene(draft);
    invalid.scenes[0]!.hotspots.push(arrow('broken-arrow', 'missing'));
    expect(await saveTourStructureAction(idle, form(3, invalid))).toMatchObject({
      status: 'error', message: expect.stringContaining('ไม่พบฉากปลายทาง missing')
    });
    expect(writes).toHaveLength(0);

    const disconnected = withNewScene(draft);
    disconnected.scenes[0]!.hotspots.pop();
    expect(await saveTourStructureAction(idle, form(3, disconnected))).toMatchObject({ status: 'success' });
    expect(await publishTourStructureAction(idle, form(4))).toMatchObject({
      status: 'error', message: expect.stringContaining('newLab')
    });
    expect(writes).toHaveLength(1);
  });

  it('keeps missing return arrows as warnings and blocks Editor from publishing', async () => {
    const oneWay = withNewScene(draft);
    oneWay.scenes.find((scene) => scene.id === 'newLab')!.hotspots = [];
    expect(analyzeTourStructure(oneWay)).toContainEqual(expect.objectContaining({ code: 'one-way', severity: 'warning' }));
    expect(await saveTourStructureAction(idle, form(3, oneWay))).toMatchObject({ status: 'success' });
    mocks.requireAdmin.mockRejectedValue(new Error('Admin only'));
    await expect(publishTourStructureAction(idle, form(4))).rejects.toThrow('Admin only');
    expect(writes).toHaveLength(1);
  });

  it('archives only after incoming arrows are resolved, retains scene data and allows restoring it', () => {
    expect(activeIncomingTourArrows(draft, 'hall')).toHaveLength(2);
    expect(toggleTourSceneArchive(draft, 'hall')).toBe(draft);
    expect(toggleTourSceneArchive(draft, 'entry')).toBe(draft);
    const withoutIncoming = updateTourDraftScene(draft, 'entry', (scene) => ({ ...scene, hotspots: [] }));
    const archived = toggleTourSceneArchive(withoutIncoming, 'hall');
    expect(tourStructureDataSchema.parse(archived).scenes[1]).toMatchObject({ id: 'hall', archived: true, hotspots: [arrow('hall-to-entry', 'entry')] });
    expect(toggleTourSceneArchive(archived, 'hall')).toEqual(withoutIncoming);
  });

  it('protects the start scene and blocks deletion when an active or archived scene points to it', () => {
    expect(removeTourDraftScene(draft, 'entry')).toBe(draft);
    expect(removeTourDraftScene(draft, 'hall')).toBe(draft);
    const remaining = { ...draft.scenes[0]!, hotspots: [] };
    const archivedSource = { ...draft.scenes[1]!, id: 'archived-source', archived: true, hotspots: [arrow('old-to-hall', 'hall')] };
    const withArchivedReference = { ...draft, scenes: [remaining, draft.scenes[1]!, archivedSource] };
    expect(activeIncomingTourArrows(withArchivedReference, 'hall')).toHaveLength(0);
    expect(incomingTourArrows(withArchivedReference, 'hall')).toMatchObject([{ sceneId: 'archived-source', archived: true }]);
    expect(removeTourDraftScene(withArchivedReference, 'hall')).toBe(withArchivedReference);
    const withoutReference = updateTourDraftScene(withArchivedReference, 'archived-source', (scene) => ({ ...scene, hotspots: [] }));
    const deleted = removeTourDraftScene(withoutReference, 'hall');
    expect(tourStructureDataSchema.parse(deleted).scenes.map(({ id }) => id)).toEqual(['entry', 'archived-source']);
  });

  it('lets only Admin save a scene deletion, audits it, and leaves Public and external Info data alone until publish', async () => {
    const current = updateTourDraftScene(draft, 'hall', (scene) => ({
      ...scene, hotspots: [...scene.hotspots, { id: 'hall-info', type: 'info', yaw: 0, pitch: 0 }]
    }));
    draft = current;
    published = structuredClone(current);
    const withoutIncoming = updateTourDraftScene(current, 'entry', (scene) => ({ ...scene, hotspots: [] }));
    const submitted = removeTourDraftScene(withoutIncoming, 'hall');
    expect(await saveTourStructureAction(idle, form(3, submitted))).toMatchObject({ status: 'error', message: expect.stringContaining('เฉพาะ Admin') });
    expect(writes).toHaveLength(0);
    mocks.requireStaff.mockResolvedValue({ userId: 'admin-test', role: 'admin' });
    expect(await saveTourStructureAction(idle, form(3, submitted))).toMatchObject({ status: 'success' });
    expect(draft.scenes.map(({ id }) => id)).toEqual(['entry']);
    expect(published.scenes).toHaveLength(2);
    expect(writes[0]).not.toHaveProperty('published_data');
    expect(mocks.from).not.toHaveBeenCalledWith('hotspot_contents');
    expect(mocks.writeAudit).toHaveBeenCalledWith(expect.objectContaining({ summary: expect.objectContaining({ removedSceneIds: ['hall'] }) }));
    expect(await publishTourStructureAction(idle, form(4))).toMatchObject({ status: 'success' });
    expect(published.scenes.map(({ id }) => id)).toEqual(['entry']);
  });

  it('restores a revision including arrows and rejects stale writes without recording a revision', async () => {
    draft = withNewScene(draft);
    const fields = form(3);
    fields.set('revisionId', '11111111-1111-4111-8111-111111111111');
    simulateRace = true;
    expect(await restoreTourRevisionAction(idle, fields)).toMatchObject({ status: 'error' });
    expect(await publishTourStructureAction(idle, fields)).toMatchObject({ status: 'error' });
    expect(revisions).toHaveLength(0);
    simulateRace = false;
    expect(await restoreTourRevisionAction(idle, fields)).toMatchObject({ status: 'success' });
    expect(draft).toEqual(legacyStructure());
    expect(revisions[0]).toMatchObject({ action: 'restore', version: 4 });
  });
});
