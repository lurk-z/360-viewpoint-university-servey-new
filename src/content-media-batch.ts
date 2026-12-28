import { CONTENT_MEDIA_BUCKET } from './content-media-names';
import { CMS_STORAGE_UPLOAD_RULES, managedUploadSchema } from './managed-storage';

export const CONTENT_MEDIA_BATCH_LIMIT = 20;
export const CONTENT_MEDIA_GALLERY_LIMIT = 12;
export const CONTENT_MEDIA_ACCEPT = CMS_STORAGE_UPLOAD_RULES[CONTENT_MEDIA_BUCKET].mimeTypes.join(',');
export const CONTENT_MEDIA_MAX_MB = CMS_STORAGE_UPLOAD_RULES[CONTENT_MEDIA_BUCKET].maxBytes / (1024 * 1024);

export function contentMediaFileError(file: Pick<File, 'name' | 'size' | 'type'>): string | undefined {
  const { mimeTypes, maxBytes } = CMS_STORAGE_UPLOAD_RULES[CONTENT_MEDIA_BUCKET];
  if (file.size === 0) return 'ไฟล์นี้ไม่มีข้อมูล';
  if (file.size > maxBytes) return `ไฟล์ใหญ่เกิน ${CONTENT_MEDIA_MAX_MB} MB`;
  if (!(mimeTypes as readonly string[]).includes(file.type)) return 'รองรับเฉพาะ JPEG, PNG หรือ WebP';
  if (!managedUploadSchema.safeParse({
    bucket: CONTENT_MEDIA_BUCKET, fileName: file.name, mimeType: file.type, bytes: file.size
  }).success) return 'ชื่อไฟล์ไม่ถูกต้องหรือยาวเกิน 240 ตัวอักษร';
}

export type MediaUploadResult =
  | { readonly state: 'failed'; readonly message: string }
  | { readonly state: 'name-failed'; readonly uploadedPath: string; readonly message: string }
  | { readonly state: 'done'; readonly uploadedPath: string };

export async function uploadMediaItem(uploadedPath: string | undefined, upload: () => Promise<{ path: string } | { error: string }>,
  saveName: (path: string) => Promise<{ status: string; message: string }>): Promise<MediaUploadResult> {
  let path = uploadedPath;
  if (!path) {
    try {
      const result = await upload();
      if ('error' in result) return { state: 'failed', message: result.error };
      path = result.path;
    } catch {
      return { state: 'failed', message: 'อัปโหลดไม่สำเร็จ กรุณาตรวจสิทธิ์และการเชื่อมต่อ' };
    }
  }
  let message = 'ไม่สามารถบันทึกชื่อได้ กรุณาลองใหม่';
  try {
    const result = await saveName(path);
    if (result.status === 'success') return { state: 'done', uploadedPath: path };
    message = result.message || message;
  } catch {
    // Keep the path so retry only finalizes the file already in Storage.
  }
  return { state: 'name-failed', uploadedPath: path, message };
}

interface GalleryRow {
  readonly src: string;
  readonly altTh: string;
  readonly altEn: string;
  readonly captionTh: string;
  readonly captionEn: string;
}

function blankGalleryRow(row: GalleryRow): boolean {
  return ![row.src, row.altTh, row.altEn, row.captionTh, row.captionEn].some((value) => value.trim());
}

export function gallerySlotsAvailable(rows: readonly GalleryRow[]): number {
  return Math.max(0, CONTENT_MEDIA_GALLERY_LIMIT - rows.length) + rows.filter(blankGalleryRow).length;
}

export function addGalleryMedia<T extends GalleryRow>(
  rows: readonly T[], urls: readonly string[], makeRow: (src: string) => T
): readonly T[] {
  const used = new Set(rows.map((row) => row.src.trim()));
  const available = gallerySlotsAvailable(rows);
  const additions = [...new Set(urls.map((url) => url.trim()))]
    .filter((url) => url && !used.has(url)).slice(0, available);
  if (!additions.length) return rows;
  let index = 0;
  const next = rows.map((row) => index < additions.length && blankGalleryRow(row) ? { ...row, src: additions[index++]! } : row);
  return [...next, ...additions.slice(index).map(makeRow)];
}
