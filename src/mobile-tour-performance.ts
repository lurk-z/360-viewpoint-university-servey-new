import type { SceneId, SceneHotspot, TourScene } from './tour-data';

export const MOBILE_TOUR_QUERY = '(max-width: 1024px) and (any-pointer: coarse)';
const PREFETCH_LIMIT = 8 * 1024 * 1024;
const PREFETCH_TIMEOUT_MS = 3500;

export function isMobileTourDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_TOUR_QUERY).matches;
}

export function allowsPanoramaPrefetch(connection?: { saveData?: boolean; effectiveType?: string }): boolean {
  return connection?.effectiveType === '4g' && !connection.saveData;
}

export function getNextPanoramaToPrefetch(
  links: readonly SceneHotspot[],
  yaw: number,
  previousSceneId: SceneId | undefined,
  getTarget: (id: SceneId) => TourScene | undefined
): TourScene | undefined {
  let closest: TourScene | undefined;
  let distance = Infinity;
  for (const link of links) {
    if (link.target === previousSceneId) continue;
    const offset = Math.abs(((link.yaw - yaw) % 360 + 540) % 360 - 180);
    const scene = offset < distance ? getTarget(link.target) : undefined;
    if (!scene) continue;
    distance = offset;
    closest = scene;
  }
  return closest;
}

export async function fetchSmallPanoramaBlob(url: string, signal: AbortSignal): Promise<Blob | undefined> {
  // Only warm URLs already served by the tour's own image paths or its public Storage CDN.
  const parsed = new URL(url, window.location.origin);
  if (!(parsed.origin === window.location.origin && parsed.pathname.startsWith('/mainimages/'))
      && !(parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co')
        && parsed.pathname.startsWith('/storage/v1/object/public/tour-panoramas/'))) return undefined;

  const response = await fetch(parsed.href, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(PREFETCH_TIMEOUT_MS)]),
    priority: 'low'
  });
  const length = Number(response.headers.get('content-length'));
  if (!response.ok || length > PREFETCH_LIMIT || !response.body) {
    await response.body?.cancel();
    return undefined;
  }
  const parts: BlobPart[] = [];
  const reader = response.body.getReader();
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return size ? new Blob(parts, { type: response.headers.get('content-type') ?? 'image/jpeg' }) : undefined;
      size += value.byteLength;
      if (size > PREFETCH_LIMIT) {
        await reader.cancel();
        return undefined;
      }
      parts.push(value.slice().buffer);
    }
  } finally {
    reader.releaseLock();
  }
}
