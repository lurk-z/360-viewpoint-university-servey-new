import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { createPanoramaVariantLoader } from './mobile-panorama-variants';

const original = 'https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp1.jpg?v=20260805-redacted';

describe('mobile panorama variants', () => {
  it('selects a bundled WebP for the exact source URL on mobile only', async () => {
    const mobile = createPanoramaVariantLoader(true);
    const variant = mobile.urlFor(original);
    const contents = await readFile(new URL(`../public${variant}`, import.meta.url));
    expect(contents.toString('ascii', 8, 12)).toBe('WEBP');
    expect(contents.length).toBeLessThan(6903062 * 0.7);
    expect(createPanoramaVariantLoader(false).urlFor(original)).toBe(original);
    expect(mobile.urlFor(original.replace('redacted', 'changed'))).not.toBe(variant);
    expect(mobile.urlFor(original.replace('emjdgsxsvyzokqqkdyxe', 'staging'))).not.toBe(variant);
    const loader = vi.fn(async (url: string) => url);
    expect(await mobile.load(original, loader)).toBe(variant);
    expect(loader.mock.calls).toEqual([[variant]]);
  });

  it('only retries the original once, then uses it for later visits', async () => {
    const mobile = createPanoramaVariantLoader(true);
    const variant = mobile.urlFor(original);
    const loader = vi.fn<(url: string) => Promise<string>>()
      .mockRejectedValueOnce(new Error('WebP missing')).mockResolvedValue('loaded');
    expect(await mobile.load(original, loader)).toBe('loaded');
    expect(loader.mock.calls).toEqual([[variant], [original]]);
    expect(mobile.urlFor(original)).toBe(original);
    loader.mockRejectedValueOnce(new Error('Original missing'));
    await expect(mobile.load(original, loader)).rejects.toThrow('Original missing');
    expect(loader).toHaveBeenCalledTimes(3);
  });

  it('does not retry cancelled navigation or blacklist its variant', async () => {
    const mobile = createPanoramaVariantLoader(true);
    const variant = mobile.urlFor(original);
    const cancelled = Object.assign(new Error(), { name: 'AbortError' });
    const loader = vi.fn().mockRejectedValue(cancelled);
    await expect(mobile.load(original, loader)).rejects.toBe(cancelled);
    expect(loader.mock.calls).toEqual([[variant]]);
    expect(mobile.urlFor(original)).toBe(variant);
  });
});
