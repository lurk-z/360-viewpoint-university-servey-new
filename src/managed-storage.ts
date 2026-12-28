import { z } from 'zod';

export const CMS_STORAGE_UPLOAD_RULES = {
  'content-media': { maxBytes: 15 * 1024 * 1024, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], cacheControl: '3600' },
  'tour-panoramas': { maxBytes: 20 * 1024 * 1024, mimeTypes: ['image/jpeg', 'image/webp'], cacheControl: '31536000' }
} as const;

export type CmsStorageBucket = keyof typeof CMS_STORAGE_UPLOAD_RULES;
export const managedUploadSchema = z.object({
  bucket: z.enum(['content-media', 'tour-panoramas']),
  fileName: z.string().min(1).max(240).regex(/^[^/\\\p{Cc}]+$/u).refine((name) => name.trim().length > 0),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  bytes: z.number().int().positive(),
  checksum: z.string().regex(/^[a-f0-9]{64}$/u).optional()
}).refine(({ bucket, mimeType, bytes }) => {
  const { maxBytes, mimeTypes } = CMS_STORAGE_UPLOAD_RULES[bucket];
  return bytes <= maxBytes && (mimeTypes as readonly string[]).includes(mimeType);
});

export const managedUploadPathSchema = z.string().regex(/^\d{13}-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}-[a-z0-9._-]+$/u)
  .max(300).refine((path) => !path.includes('..'));

export function createManagedStoragePath(fileName: string, uuid: string, time: number): string {
  const suffix = fileName.toLowerCase().replace(/[^a-z0-9._-]+/gu, '-').replace(/\.{2,}/gu, '.');
  return `${time}-${uuid}-${suffix}`;
}

export interface AccountStorageFile {
  readonly id: string;
  readonly bucket: string;
  readonly path: string;
  readonly name: string;
  readonly references: readonly string[];
  readonly referencesChecked: boolean;
}

export interface AccountStorageReport {
  readonly files: readonly AccountStorageFile[];
  readonly buckets: readonly string[];
  readonly totalFiles: number;
  readonly totalBuckets: number;
  readonly page: number;
}

export const ACCOUNT_STORAGE_PAGE_SIZE = 25;
