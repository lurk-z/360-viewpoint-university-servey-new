'use client';

import { useEffect } from 'react';
import { getScene, getSceneAssetUrls, type SceneId } from '../../src/tour-data';

export default function useOfflineTourCache(ready: boolean) {
  useEffect(() => {
    if (!ready || process.env.NODE_ENV === 'development' || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, [ready]);

  return (sceneId: SceneId): void => {
    if (process.env.NODE_ENV === 'development' || !('serviceWorker' in navigator)) return;
    const assets = getSceneAssetUrls(getScene(sceneId));
    // The worker already caches intercepted panorama requests. Keep the explicit
    // first-visit job for images fetched before the worker controlled the page.
    if (navigator.serviceWorker.controller && assets.every((asset) => {
      const url = new URL(asset, window.location.origin);
      return (url.origin === window.location.origin && /^\/mainimages\/.*\.(?:jpe?g|png|webp)$/i.test(url.pathname))
        || /\/storage\/v1\/object\/public\/tour-panoramas\//i.test(url.pathname);
    })) return;
    void navigator.serviceWorker.ready.then((registration) => {
      registration.active?.postMessage({ type: 'CACHE_SCENE_ASSETS', sceneId, assets });
    }).catch(() => undefined);
  };
}
