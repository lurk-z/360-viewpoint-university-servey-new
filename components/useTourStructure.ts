'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { subscribeContentUpdates } from '../src/content-updates';
import {
  getTourStructureDataSignature,
  tourStructureDataSchema,
  type TourStructureSnapshot
} from '../src/tour-structure';

function isSnapshot(value: unknown): value is TourStructureSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<TourStructureSnapshot>;
  return typeof candidate.version === 'number'
    && (candidate.source === 'database' || candidate.source === 'fallback')
    && tourStructureDataSchema.safeParse(candidate.data).success;
}

function snapshotVersionKey(snapshot: TourStructureSnapshot): string {
  return `${snapshot.source}:${snapshot.version}`;
}

function snapshotKey(snapshot: TourStructureSnapshot): string {
  return `${snapshotVersionKey(snapshot)}:${getTourStructureDataSignature(snapshot.data)}`;
}

export function useTourStructure(initial: TourStructureSnapshot, live = true, primaryReady = true): TourStructureSnapshot {
  const [snapshot, setSnapshot] = useState(initial);
  const initialKey = useMemo(() => snapshotKey(initial), [initial]);
  const versionRef = useRef(snapshotVersionKey(initial));
  const signatureRef = useRef(initialKey);
  const requestRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback(() => {
    if (requestRef.current) return requestRef.current;
    const request = fetch('/api/tour-structure', {
      cache: 'no-store',
      priority: 'low',
      headers: { 'Cache-Control': 'no-cache' }
    })
      .then(async (response) => {
        if (!response.ok) return;
        const value: unknown = await response.json();
        if (!isSnapshot(value)) return;
        const key = snapshotKey(value);
        if (key === signatureRef.current) return;
        versionRef.current = snapshotVersionKey(value);
        signatureRef.current = key;
        setSnapshot(value);
      })
      .catch(() => undefined)
      .finally(() => { requestRef.current = null; });
    requestRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    if (initialKey === signatureRef.current) return;
    versionRef.current = snapshotVersionKey(initial);
    signatureRef.current = initialKey;
    setSnapshot(initial);
  }, [initial, initialKey]);

  useEffect(() => live ? subscribeContentUpdates((message) => {
    if (message.scope === 'public' && message.kind === 'tour') void refresh();
  }) : () => undefined, [live, refresh]);

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    let checking = false;
    const check = (): void => {
      if (checking || requestRef.current || document.visibilityState !== 'visible') return;
      checking = true;
      void fetch('/api/tour-structure', {
        method: 'HEAD',
        cache: 'no-store',
        priority: 'low',
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache' }
      })
        .then((response) => {
          const version = Number(response.headers.get('X-Tour-Structure-Version'));
          const source = response.headers.get('X-Tour-Structure-Source') ?? 'fallback';
          const signature = response.headers.get('X-Tour-Structure-Signature');
          if (!response.ok || !Number.isFinite(version)) return;
          const versionKey = `${source}:${version}`;
          const remoteKey = signature ? `${versionKey}:${signature}` : null;
          if ((remoteKey && remoteKey !== signatureRef.current) || (!remoteKey && versionKey !== versionRef.current)) {
            return refresh();
          }
        })
        .catch(() => undefined)
        .finally(() => { checking = false; });
    };
    let started = false;
    const start = (): void => {
      started = true;
      check();
    };
    const checkAfterStart = (): void => { if (started) check(); };
    window.addEventListener('focus', checkAfterStart);
    window.addEventListener('online', checkAfterStart);
    document.addEventListener('visibilitychange', checkAfterStart);
    const interval = window.setInterval(check, 15_000);
    const timer = window.setTimeout(start, primaryReady ? 0 : 2_000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener('focus', checkAfterStart);
      window.removeEventListener('online', checkAfterStart);
      document.removeEventListener('visibilitychange', checkAfterStart);
      window.clearInterval(interval);
    };
  }, [live, primaryReady, refresh]);

  return snapshot;
}
