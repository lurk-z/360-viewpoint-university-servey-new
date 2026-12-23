import 'server-only';

import { createAdminSupabaseClient } from '../../lib/supabase/admin';
import { createServerSupabaseClient } from '../../lib/supabase/server';
import { CONTENT_MEDIA_BUCKET, describeContentMediaFile, type ContentMediaFile } from '../content-media-names';
import { requireAdmin } from './auth';

interface ContentMediaLibraryResult {
  readonly items: readonly ContentMediaFile[];
  readonly storageError: string | null;
  readonly namesAvailable: boolean;
}

export async function loadContentMediaLibrary(): Promise<ContentMediaLibraryResult> {
  await requireAdmin();
  const bucket = (await createServerSupabaseClient()).storage.from(CONTENT_MEDIA_BUCKET);
  // Keep the existing limit and ordering for the admin pages that consume this list.
  const { data, error } = await bucket.list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) return { items: [], storageError: error.message, namesAvailable: false };

  const objects = (data ?? []).flatMap((item) => item.id ? [{ path: item.name, objectId: item.id }] : []);
  if (!objects.length) return { items: [], storageError: null, namesAvailable: true };

  const admin = createAdminSupabaseClient();
  const objectIds = objects.map(({ objectId }) => objectId);
  // Keep the encoded PostgREST query short even when the library has 200 files.
  const names = await Promise.all(Array.from({ length: Math.ceil(objectIds.length / 100) }, (_, index) => (
    admin.from('content_media_names')
      .select('object_id,storage_path,original_file_name,display_name')
      .in('object_id', objectIds.slice(index * 100, (index + 1) * 100))
  )));
  const namesById = new Map(names.flatMap(({ data }) => (data ?? []).map((row) => [row.object_id, row] as const)));
  return {
    items: objects.map((object) => {
      const row = namesById.get(object.objectId);
      const matchingRow = row?.storage_path === object.path ? row : undefined;
      return describeContentMediaFile({
        ...object,
        publicUrl: bucket.getPublicUrl(object.path).data.publicUrl,
        originalName: matchingRow?.original_file_name ?? null,
        displayName: matchingRow?.display_name ?? null
      });
    }),
    storageError: null,
    namesAvailable: names.every(({ error }) => !error)
  };
}
