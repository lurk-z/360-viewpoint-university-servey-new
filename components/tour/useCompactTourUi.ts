'use client';

import { useSyncExternalStore } from 'react';

function viewportStore(query: string) {
  return {
    subscribe(callback: () => void): () => void {
      const media = window.matchMedia(query);
      media.addEventListener('change', callback);
      return () => media.removeEventListener('change', callback);
    },
    getSnapshot: () => window.matchMedia(query).matches
  };
}

const compactTour = viewportStore('(max-width: 1024px)');
// Keep this in sync with the phone-only initial map rule in styles.css.
const phoneTour = viewportStore('(max-width: 600px), (max-width: 1024px) and (max-height: 520px) and (orientation: landscape)');
const getServerSnapshot = () => false;

export function useCompactTourUi(): boolean {
  return useSyncExternalStore(compactTour.subscribe, compactTour.getSnapshot, getServerSnapshot);
}

export function usePhoneTourUi(): boolean {
  return useSyncExternalStore(phoneTour.subscribe, phoneTour.getSnapshot, getServerSnapshot);
}
