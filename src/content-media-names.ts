export const CONTENT_MEDIA_BUCKET = 'content-media';
export const CONTENT_MEDIA_NAME_LIMIT = 255;

export interface ContentMediaFile {
  readonly objectId: string;
  readonly path: string;
  readonly publicUrl: string;
  readonly displayName: string | null;
  readonly originalName: string | null;
  readonly name: string;
  readonly shortId: string;
}

const generatedPrefix = /^\d{13}-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}(?:-|$)/i;

export function recoverContentMediaName(path: string): string | null {
  const fileName = path.split('/').at(-1) ?? '';
  if (!generatedPrefix.test(fileName)) return fileName.trim() || null;
  const suffix = fileName.replace(generatedPrefix, '');
  const stem = suffix.replace(/\.[a-z0-9]+$/i, '');
  return /[\p{L}\p{N}]/u.test(stem) ? suffix : null;
}

export function describeContentMediaFile(file: Omit<ContentMediaFile, 'name' | 'shortId'>): ContentMediaFile {
  const shortId = file.objectId.slice(-6);
  return {
    ...file,
    shortId,
    name: file.displayName || file.originalName || recoverContentMediaName(file.path) || `ไม่ทราบชื่อเดิม · ${shortId}`
  };
}

export function contentMediaSearchKey(value: string): string {
  return value.normalize('NFC').trim().toLocaleLowerCase('th');
}

export function matchesContentMediaName(file: ContentMediaFile, keyword: string): boolean {
  return [file.name, file.originalName, file.path, file.shortId].some((value) => value !== null && contentMediaSearchKey(value).includes(keyword));
}

export function contentMediaNameLabels(files: readonly ContentMediaFile[]): ReadonlyMap<string, string> {
  const counts = new Map<string, number>();
  for (const { name } of files) {
    const key = contentMediaSearchKey(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Map(files.map(({ objectId, name, shortId }) => [
    objectId,
    (counts.get(contentMediaSearchKey(name)) ?? 0) > 1 ? `${name} · ${shortId}` : name
  ]));
}
