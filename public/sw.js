const CACHE_NAME = 'kmuntb-tour-v13';
const sceneCacheJobs = new Map();
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/fitm-favicon.svg',
  '/mainimages/Logo_FitM/FITM_LOGO.png',
  '/mainimages/map/mainmap1.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('kmuntb-tour-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function saveResponse(key, response) {
  if (!response.ok || response.status === 206) return undefined;
  const copy = response.clone();
  // Let the viewer start reading the original body before the disk write ends.
  return caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)).catch(() => {
    void copy.body?.cancel().catch(() => undefined);
  });
}

function respondWithBackgroundCache(event, result) {
  event.waitUntil(result.then(({ saved }) => saved).catch(() => undefined));
  event.respondWith(result.then(({ response }) => response));
}

function cacheFirst(event) {
  const { request } = event;
  const result = caches.match(request).catch(() => undefined).then(async (hit) => {
    if (hit) return { response: hit };
    const response = await fetch(request);
    return { response, saved: saveResponse(request, response) };
  });
  respondWithBackgroundCache(event, result);
}

function networkFirst(event, key = event.request, { forceFresh = false, store = true } = {}) {
  const request = forceFresh ? new Request(event.request, { cache: 'no-store' }) : event.request;
  const result = fetch(request).then((response) => ({
    response,
    saved: store ? saveResponse(key, response) : undefined
  })).catch(async () => ({
    response: (await caches.match(key).catch(() => undefined)) ?? Response.error()
  }));
  respondWithBackgroundCache(event, result);
}

function isSceneAsset(url) {
  const parsed = new URL(url, self.location.origin);
  return (parsed.origin === self.location.origin
    && /^\/mainimages\/.*\.(?:jpe?g|png|webp)$/i.test(parsed.pathname))
    || /\/storage\/v1\/object\/public\/tour-panoramas\//i.test(parsed.pathname);
}

async function cacheSceneAssets(sceneId, assets) {
  if (sceneCacheJobs.has(sceneId)) return sceneCacheJobs.get(sceneId);

  const job = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = [...new Set(assets)].filter(isSceneAsset);
    for (const url of urls) {
      const request = new Request(url, { credentials: 'same-origin', cache: 'force-cache' });
      if (await cache.match(request)) continue;
      const response = await fetch(request);
      if (!response.ok) throw new Error(`Unable to cache ${url}`);
      await cache.put(request, response);
    }
  })().finally(() => sceneCacheJobs.delete(sceneId));

  sceneCacheJobs.set(sceneId, job);
  return job;
}

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_SCENE_ASSETS'
    || typeof event.data.sceneId !== 'string'
    || !Array.isArray(event.data.assets)) return;

  event.waitUntil(cacheSceneAssets(event.data.sceneId, event.data.assets)
    .then(() => event.source?.postMessage({
      type: 'SCENE_ASSETS_CACHED',
      sceneId: event.data.sceneId
    }))
    .catch(() => undefined));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;

  const isRemotePanorama = /\/storage\/v1\/object\/public\/tour-panoramas\//i.test(url.pathname);
  if (url.origin !== self.location.origin) {
    if (isRemotePanorama) cacheFirst(event);
    return;
  }

  if (event.request.mode === 'navigate') {
    // Don't persist Admin or preview HTML, or replace the offline start page with a deep link.
    if (url.pathname === '/') networkFirst(event, '/', { store: url.search === '' });
    return;
  }

  const isTourImage = url.pathname.startsWith('/mainimages/')
    && /\.(?:jpe?g|png|webp)$/i.test(url.pathname);
  const isLiveTourApi = url.pathname === '/api/content' || url.pathname === '/api/tour-structure';

  if (isTourImage || url.pathname.startsWith('/_next/static/') || SHELL_ASSETS.slice(1).includes(url.pathname)) {
    cacheFirst(event);
  } else if (isLiveTourApi) {
    networkFirst(event, event.request, { forceFresh: true });
  }
});
