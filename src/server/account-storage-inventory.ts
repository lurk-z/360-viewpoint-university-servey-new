import 'server-only';

import { z } from 'zod';
import { createAdminSupabaseClient } from '../../lib/supabase/admin';
import { recoverContentMediaName } from '../content-media-names';
import type { AccountStorageReport } from '../managed-storage';
import { getMediaUsageIndex } from './media-usage';
import { getAdminTourProject, type AdminTourProject } from './tour-structure-repository';

const inventorySchema = z.object({
  files: z.array(z.object({ id: z.uuid(), bucket: z.string(), path: z.string() })),
  buckets: z.array(z.string()),
  totalFiles: z.number().int().nonnegative(),
  totalBuckets: z.number().int().nonnegative()
});

function matchesAssetUrl(value: string, url: string): boolean {
  try {
    const incoming = new URL(value);
    const expected = new URL(url);
    return incoming.origin === expected.origin && decodeURIComponent(incoming.pathname) === decodeURIComponent(expected.pathname);
  } catch { return false; }
}

export function listCurrentTourReferences(project: AdminTourProject, url: string): string[] {
  if (!project.installed) return [];
  const references: string[] = [];
  for (const [version, structure] of [['ฉบับร่าง', project.draft], ['เผยแพร่', project.published]] as const) {
    if (!structure) continue;
    if (matchesAssetUrl(structure.map.image, url)) references.push(`ผังทัวร์ · ${version}`);
    for (const scene of structure.scenes) {
      if (matchesAssetUrl(scene.panorama, url)) references.push(`${scene.title.th} (${scene.id}) · ${version}`);
    }
  }
  return references;
}

export async function loadAccountStorageInventory(actorId: string, userId: string, page: number): Promise<AccountStorageReport> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.rpc('inspect_cms_account_storage', { p_actor_id: actorId, p_user_id: userId, p_page: page });
  const inventory = inventorySchema.safeParse(data);
  if (error || !inventory.success) throw new Error('Account Storage inventory unavailable');
  const { files, ...counts } = inventory.data;
  const content = files.filter((file) => file.bucket === 'content-media');
  const panorama = files.some((file) => file.bucket === 'tour-panoramas');
  const publicUrl = (bucket: string, path: string) => admin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  const [contentUsage, nameRows, tour] = await Promise.all([
    content.length ? getMediaUsageIndex(content.map(({ path, bucket }) => ({ path, publicUrl: publicUrl(bucket, path) }))).catch(() => null) : null,
    content.length ? admin.from('content_media_names').select('object_id,storage_path,original_file_name,display_name')
      .in('object_id', content.map(({ id }) => id)) : null,
    panorama ? getAdminTourProject().catch(() => null) : null
  ]);

  return { ...counts, page, files: files.map((file) => {
    const row = nameRows?.data?.find((item) => item.object_id === file.id && item.storage_path === file.path);
    const name = row?.display_name || row?.original_file_name || (file.bucket === 'content-media' ? recoverContentMediaName(file.path) : null) || file.path;
    if (file.bucket === 'content-media') return { ...file, name, referencesChecked: contentUsage !== null,
      references: (contentUsage?.[file.path] ?? []).map(({ label, scopes, archived }) => (
        `${label} · ${scopes.map((scope) => scope === 'draft' ? 'ฉบับร่าง' : 'เผยแพร่').join(' / ')}${archived ? ' · เก็บเข้าคลัง' : ''}`
      )) };
    if (file.bucket === 'tour-panoramas') return { ...file, name,
      referencesChecked: Boolean(tour?.installed && (tour.published !== null || tour.publishedVersion === null)),
      references: tour ? listCurrentTourReferences(tour, publicUrl(file.bucket, file.path)) : [] };
    return { ...file, name, referencesChecked: false, references: [] };
  }) };
}
