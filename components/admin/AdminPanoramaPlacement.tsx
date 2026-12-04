'use client';

import { useEffect, useRef, useState } from 'react';
import { Viewer, events } from '@photo-sphere-viewer/core';
import { MarkersPlugin, type MarkerConfig } from '@photo-sphere-viewer/markers-plugin';
import type { HotspotPosition, TourHotspot } from '../../src/admin-tour-draft';
import type { TourStructureScene } from '../../src/tour-structure';

function buildMarkers(
  hotspots: readonly TourHotspot[],
  selectedHotspotId: string | undefined,
  getLabel: (hotspot: TourHotspot) => string,
  onSelect: ((hotspotId: string) => void) | undefined
): MarkerConfig[] {
  return hotspots.map((hotspot) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = getLabel(hotspot);
    button.className = `admin-panorama-hotspot${hotspot.type === 'scene' ? ' is-arrow' : ''}${hotspot.id === selectedHotspotId ? ' is-selected' : ''}`;
    button.textContent = hotspot.type === 'info' ? 'i' : hotspot.direction === 'down' ? '↓' : '↑';
    button.title = label;
    button.setAttribute('aria-label', `เลือก ${label}`);
    button.addEventListener('pointerdown', (event) => event.stopPropagation());
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onSelect?.(hotspot.id);
    });
    return {
      id: hotspot.id,
      element: button,
      position: { yaw: `${hotspot.yaw}deg`, pitch: `${hotspot.pitch}deg` },
      size: { width: 48, height: 48 },
      anchor: 'center center',
      hideList: true
    };
  });
}

interface PlacementProps {
  readonly panorama: string;
  readonly initialView: TourStructureScene['initialView'];
  readonly hotspots: readonly TourHotspot[];
  readonly getLabel: (hotspot: TourHotspot) => string;
  readonly selectedHotspotId?: string;
  readonly onPosition: (position: HotspotPosition) => void;
  readonly onSelect?: (hotspotId: string) => void;
}

export default function AdminPanoramaPlacement(props: PlacementProps) {
  const [attempt, setAttempt] = useState(0);
  const panorama = props.panorama.trim();
  return <AdminPanoramaPreview
    key={JSON.stringify([panorama, attempt])}
    {...props}
    panorama={panorama}
    onRetry={() => setAttempt((previous) => previous + 1)}
  />;
}

function AdminPanoramaPreview(props: PlacementProps & { readonly onRetry: () => void }) {
  const { panorama, hotspots, getLabel, selectedHotspotId, onRetry } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<MarkersPlugin | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(panorama ? 'loading' : 'error');

  useEffect(() => {
    if (!panorama) return;
    let viewer: Viewer | undefined;
    let active = true;
    let ready = false;
    const click = (event: events.ClickEvent): void => {
      if (!ready || event.data.rightclick) return;
      const clickedElement = document.elementFromPoint(event.data.clientX, event.data.clientY);
      if (clickedElement?.closest('.admin-panorama-hotspot')) return;
      latest.current.onPosition({
        yaw: Math.round((event.data.yaw * 180 / Math.PI) * 10) / 10,
        pitch: Math.round((event.data.pitch * 180 / Math.PI) * 10) / 10
      });
    };
    const showFailure = (): void => {
      if (active) setStatus('error');
    };
    // Strict Mode runs setup/cleanup/setup before this frame. Starting the load
    // immediately makes the second viewer reuse Three.js's just-aborted URL request.
    const frame = requestAnimationFrame(() => {
      const host = hostRef.current;
      if (!active || !host) return;
      try {
        const { yaw, pitch, zoom } = latest.current.initialView;
        viewer = new Viewer({
          container: host,
          defaultYaw: `${yaw}deg`,
          defaultPitch: `${pitch}deg`,
          defaultZoomLvl: zoom,
          navbar: ['zoom', 'fullscreen'],
          mousewheelCtrlKey: false,
          touchmoveTwoFingers: false,
          plugins: [MarkersPlugin]
        });
        const markers = viewer.getPlugin<MarkersPlugin>(MarkersPlugin);
        if (!markers) {
          showFailure();
          return;
        }
        markersRef.current = markers;
        viewer.addEventListener(events.ClickEvent.type, click);
        void viewer.setPanorama(panorama).then((loaded) => {
          if (!active) return;
          ready = loaded;
          setStatus(loaded ? 'ready' : 'error');
        }, showFailure);
      } catch {
        showFailure();
      }
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      markersRef.current = null;
      viewer?.removeEventListener(events.ClickEvent.type, click);
      viewer?.destroy();
    };
  }, [panorama]);

  useEffect(() => {
    if (status !== 'ready') return;
    markersRef.current?.setMarkers(buildMarkers(
      hotspots,
      selectedHotspotId,
      getLabel,
      (id) => latest.current.onSelect?.(id)
    ));
  }, [status, hotspots, selectedHotspotId, getLabel]);

  return <div className="admin-panorama-preview">
    <div className="admin-panorama-placement" ref={hostRef} aria-label="ภาพพาโนรามาสำหรับวางตำแหน่ง" aria-busy={status === 'loading'} inert={status !== 'ready'} />
    {status !== 'ready' && <div className="admin-panorama-feedback">
      {status === 'loading'
        ? <p role="status">กำลังโหลดภาพ 360°…</p>
        : panorama
          ? <><p role="alert">เปิดภาพ 360° ไม่สำเร็จ กรุณาตรวจการเชื่อมต่อหรือ Panorama URL</p><button type="button" className="admin-button admin-button--secondary" onClick={onRetry}>ลองใหม่</button></>
          : <p role="status">ระบุ Panorama URL หรือเลือกภาพเพื่อเริ่มดูตัวอย่าง</p>}
    </div>}
  </div>;
}
