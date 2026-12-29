'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getInfoHotspots,
  getNavigationHotspots,
  getScene,
  localize,
  activateTourStructure,
  sceneIds as activeTourSceneIds,
  tourMap,
  tourScenes,
  type InfoHotspot,
  type InfoImage,
  type SceneId
} from '../src/tour-data';
import {
  toRuntimeTourScenes,
  type TourStructureSnapshot
} from '../src/tour-structure';
import { message, sceneChanged } from '../src/i18n';
import { useTourStore } from '../src/stores/tour-store';
import {
  resolveInfoHotspot,
  resolveTourScene
} from '../src/content';
import TourViewer, { type TourViewerHandle } from './TourViewer';
import type { TourSceneLoadState } from './tour/viewer/types';
import type { DevelopmentArrowOption } from './DevelopmentArrowPositioner';
import type { TourMapMode } from './TourMap';
import { usePublicContent } from './usePublicContent';
import { useTourStructure } from './useTourStructure';
import { afterIdle } from '../src/after-idle';
import {
  fitmClassrooms,
  getDefaultSupplementalMediaItemId,
  getFitmFirstFloorRoomIds,
  getTourSupplementalMediaGroups,
  type TourSupplementalMediaGroup
} from '../src/tour-supplemental-media';
import TourHeader from './tour/TourHeader';
import TourMapPreview from './tour/TourMapPreview';
import Icon from './tour/TourIcon';
import TourIntro from './tour/TourIntro';
import TourScenePanel from './tour/TourScenePanel';
import TourControls, { type CompactTourOverlay } from './tour/TourControls';
import GuidedTourBar from './tour/GuidedTourBar';
import { useCompactTourUi, usePhoneTourUi } from './tour/useCompactTourUi';
import { useGuidedTour } from './tour/useGuidedTour';
import useOfflineTourCache from './tour/useOfflineTourCache';
import useDevelopmentArrowPreview from './tour/useDevelopmentArrowPreview';
import useTourOverlayController from './tour/useTourOverlayController';
import {
  createTourInfoSelection,
  resolveTourInfoSelection,
  type TourInfoSelection
} from './tour/info-selection';

type DialogName = 'info' | 'destinations' | 'academics' | 'activities' | 'about' | 'text-tour' | null;
type CompactOverlay = CompactTourOverlay;
const TourMap = dynamic(() => import('./TourMap'), {
  ssr: false,
  loading: () => <div className="tour-map-loading" aria-hidden="true" />
});
const TourChat = dynamic(() => import('./TourChat'), { ssr: false });
const ActivitiesDialog = dynamic(() => import('./ActivitiesDialog'), { ssr: false });
const FacultyProgramsDialog = dynamic(() => import('./FacultyProgramsDialog'), { ssr: false });
const TourSupplementalMediaDialog = dynamic(() => import('./TourSupplementalMediaDialog'), { ssr: false });
const TourInfoDialog = dynamic(() => import('./tour/TourContentDialogs').then((module) => module.TourInfoDialog), { ssr: false });
const TourImageDialog = dynamic(() => import('./tour/TourContentDialogs').then((module) => module.TourImageDialog), { ssr: false });
const TourAboutDialog = dynamic(() => import('./tour/TourContentDialogs').then((module) => module.TourAboutDialog), { ssr: false });
const TourTextDialog = dynamic(() => import('./tour/TourContentDialogs').then((module) => module.TourTextDialog), { ssr: false });
const TourDestinationDialog = dynamic(() => import('./tour/TourDestinationDialog'), { ssr: false });
const DevelopmentArrowPositioner = dynamic(() => import('./DevelopmentArrowPositioner'), { ssr: false });

interface ImageViewerState {
  readonly images: readonly InfoImage[];
  readonly index: number;
}

interface AcademicSelection {
  readonly facultyId?: string;
  readonly programId?: string;
}

interface SupplementalMediaSelection {
  readonly group: TourSupplementalMediaGroup;
  readonly initialItemId?: string;
  readonly returnToDestinations: boolean;
}

export default function TourApp({ initialTourStructure, initialSceneId, lockTourStructure = false }: {
  readonly initialTourStructure: TourStructureSnapshot;
  readonly initialSceneId?: string;
  readonly lockTourStructure?: boolean;
}) {
  const ready = useTourStore((state) => state.ready);
  const tourStructure = useTourStructure(initialTourStructure, !lockTourStructure, ready);
  const developmentArrowTool = process.env.NODE_ENV === 'development'
    && tourStructure.source === 'fallback' && !lockTourStructure;
  const activeTourStructure = tourStructure.data;
  const runtimeScenes = useMemo(() => toRuntimeTourScenes(activeTourStructure), [activeTourStructure]);
  if (tourScenes !== runtimeScenes || tourMap !== activeTourStructure.map) {
    activateTourStructure(runtimeScenes, activeTourStructure.map);
  }
  const compactTourUi = useCompactTourUi();
  const phoneTourUi = usePhoneTourUi();
  const overlayController = useTourOverlayController(compactTourUi);
  const locale = useTourStore((state) => state.locale);
  const currentSceneId = useTourStore((state) => state.currentSceneId);
  const progress = useTourStore((state) => state.progress);
  const introOpen = useTourStore((state) => state.introOpen);
  const error = useTourStore((state) => state.error);
  const sceneInfoVisible = useTourStore((state) => state.sceneInfoVisible);
  const autorotate = useTourStore((state) => state.autorotate);
  const setLocale = useTourStore((state) => state.setLocale);
  const setCurrentScene = useTourStore((state) => state.setCurrentScene);
  const setReady = useTourStore((state) => state.setReady);
  const setProgress = useTourStore((state) => state.setProgress);
  const setIntroOpen = useTourStore((state) => state.setIntroOpen);
  const setError = useTourStore((state) => state.setError);
  const setSceneInfoVisible = useTourStore((state) => state.setSceneInfoVisible);
  const setAutorotate = useTourStore((state) => state.setAutorotate);
  const viewerRef = useRef<TourViewerHandle>(null);
  const viewYawRef = useRef<number | undefined>(undefined);
  const [dialog, setDialog] = useState<DialogName>(null);
  const [focusFitmDestinations, setFocusFitmDestinations] = useState(false);
  const [sceneLoad, setSceneLoad] = useState<TourSceneLoadState | null>(null);
  const [selectedInfoSelection, setSelectedInfoSelection] = useState<TourInfoSelection | null>(null);
  const [imageViewer, setImageViewer] = useState<ImageViewerState | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [isHydrated, setIsHydrated] = useState(false);
  const [desktopMapReady, setDesktopMapReady] = useState(false);
  const {
    compactOverlay,
    chatOpen,
    chatMounted,
    headerMenuOpen,
    mapExpanded,
    mapHidden,
    mapOpened,
    openMap,
    closeMap,
    setCompactOverlay,
    toggleCompactOverlay: toggleOverlay,
    setDesktopChatOpen,
    setHeaderMenuOpen,
    setMapExpanded
  } = overlayController;
  const { content } = usePublicContent(ready || dialog !== null || chatOpen);
  const [academicSelection, setAcademicSelection] = useState<AcademicSelection>({});
  const [selectedActivityId, setSelectedActivityId] = useState<string>();
  const [supplementalMediaSelection, setSupplementalMediaSelection] = useState<SupplementalMediaSelection | null>(null);
  const supplementalMediaTriggerRef = useRef<HTMLElement | null>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const headerMenuButtonRef = useRef<HTMLButtonElement>(null);
  const desktopMapButtonRef = useRef<HTMLButtonElement>(null);
  const compactMapButtonRef = useRef<HTMLButtonElement>(null);

  const requestedInitialSceneId = initialSceneId && tourScenes.some((item) => item.id === initialSceneId)
    ? initialSceneId
    : activeTourStructure.startSceneId;
  const activeSceneId = !ready && requestedInitialSceneId
    ? requestedInitialSceneId
    : tourScenes.some((item) => item.id === currentSceneId)
      ? currentSceneId
      : activeTourStructure.startSceneId;
  const announce = (text: string): void => {
    setAnnouncement('');
    window.setTimeout(() => setAnnouncement(text), 30);
  };
  const { guidedTour, startGuidedTour, startGuidedTourTo, cancelGuidedTour } = useGuidedTour({
    activeSceneId,
    locale,
    content,
    announce
  });
  const scene = resolveTourScene(getScene(activeSceneId), content);
  const sceneIndex = tourScenes.findIndex((item) => item.id === scene.id) + 1;
  const sceneNavigationHotspots = getNavigationHotspots(scene);
  const sceneNavigationSignature = JSON.stringify(sceneNavigationHotspots.map((hotspot) => ({
    id: hotspot.id,
    target: hotspot.target,
    yaw: hotspot.yaw,
    pitch: hotspot.pitch,
    direction: hotspot.direction ?? 'standard'
  })));
  const developmentArrow = useDevelopmentArrowPreview(activeSceneId, sceneNavigationSignature);
  const developmentArrowToolOpen = developmentArrowTool && developmentArrow.open;
  const selectedDevelopmentArrowId = developmentArrow.selectedHotspotId;
  const developmentArrowPreview = developmentArrow.preview;
  const cacheSceneForOffline = useOfflineTourCache(ready);
  const developmentArrowOptions: readonly DevelopmentArrowOption[] = developmentArrowToolOpen ? sceneNavigationHotspots.map((hotspot) => ({
    id: hotspot.id,
    target: hotspot.target,
    targetLabel: localize(resolveTourScene(getScene(hotspot.target), content).title, locale),
    yaw: hotspot.yaw,
    pitch: hotspot.pitch,
    direction: hotspot.direction
  })) : [];
  const sceneInfoHotspots = getInfoHotspots(scene).map((hotspot) => resolveInfoHotspot(hotspot, content));
  const sceneSupplementalMediaGroups = getTourSupplementalMediaGroups(scene.id);
  const sceneFaculty = content.faculties.find((faculty) => faculty.sceneId === scene.id);
  const selectedInfoScene = selectedInfoSelection
    ? tourScenes.find((item) => item.id === selectedInfoSelection.sceneId)
    : undefined;
  const selectedInfoDefinition = selectedInfoSelection && selectedInfoScene
    ? getInfoHotspots(selectedInfoScene)
      .find((hotspot) => hotspot.id === selectedInfoSelection.hotspotId)
    : undefined;
  const resolvedSelectedInfo = resolveTourInfoSelection(selectedInfoSelection, selectedInfoDefinition, content);
  const guidedDestinationScene = guidedTour
    ? resolveTourScene(getScene(guidedTour.destinationSceneId), content)
    : undefined;
  const guidedCurrentStop = guidedTour?.stopSceneIds.find((stopSceneId) => {
    const stopIndex = guidedTour.sceneIds.indexOf(stopSceneId);
    return stopIndex >= guidedTour.currentIndex;
  }) ?? guidedTour?.destinationSceneId;
  const guidedRemainingStops = guidedTour
    ? guidedTour.stopSceneIds.filter((stopSceneId) => guidedTour.sceneIds.indexOf(stopSceneId) >= guidedTour.currentIndex).length
    : 0;
  const guidedDestinationFaculty = guidedTour
    ? content.faculties.find((faculty) => faculty.sceneId === guidedTour.destinationSceneId)
    : undefined;
  const guidedDestinationInfo = guidedTour
    ? getInfoHotspots(getScene(guidedTour.destinationSceneId))[0]
    : undefined;
  const scenePanelOpen = compactTourUi ? compactOverlay === 'info' : sceneInfoVisible;
  const compactMapHidden = compactTourUi
    && (developmentArrowToolOpen || (compactOverlay !== null && compactOverlay !== 'map'));
  const mapMode: TourMapMode = mapExpanded
    ? 'fullscreen'
    : compactTourUi
      ? compactOverlay === 'map' ? 'panel' : 'preview'
      : desktopMapReady ? 'panel' : 'preview';
  const mapUnrequested = !mapOpened && !guidedTour;
  const mapVisible = !mapHidden && !(phoneTourUi && mapUnrequested);
  const mapControlOpen = mapVisible && mapMode !== 'preview';

  useEffect(() => {
    if (!ready || introOpen || compactTourUi || mapHidden || desktopMapReady) return;
    // Wait for a paint with just the panorama before starting Leaflet and map tiles.
    let cancelIdle: (() => void) | undefined;
    const frame = window.requestAnimationFrame(() => {
      cancelIdle = afterIdle(() => setDesktopMapReady(true));
    });
    return () => {
      window.cancelAnimationFrame(frame);
      cancelIdle?.();
    };
  }, [compactTourUi, desktopMapReady, introOpen, mapHidden, ready]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (currentSceneId !== activeSceneId) setCurrentScene(activeSceneId);
  }, [activeSceneId, currentSceneId, setCurrentScene]);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const closeMenu = (event: PointerEvent): void => {
      if (headerMenuRef.current?.contains(event.target as Node)) return;
      setHeaderMenuOpen(false);
    };
    const closeMenuWithKeyboard = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setHeaderMenuOpen(false);
      headerMenuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeMenuWithKeyboard);
    const frame = window.requestAnimationFrame(() => {
      headerMenuRef.current?.querySelector<HTMLElement>('.header-nav a, .header-nav button')?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeMenuWithKeyboard);
    };
  }, [headerMenuOpen]);

  useEffect(() => {
    if (lockTourStructure) return;
    const key = 'fitm-tour-visit-counted';
    if (window.sessionStorage.getItem(key)) return;
    void fetch('/api/visits', { method: 'POST', keepalive: true, priority: 'low' })
      .then((response) => {
        if (response.ok) window.sessionStorage.setItem(key, '1');
      })
      .catch(() => undefined);
  }, [lockTourStructure]);

  useEffect(() => {
    if (!imageViewer) return;

    const handleImageKeys = (event: KeyboardEvent): void => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.stopPropagation();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      setImageViewer((current) => {
        if (!current || current.images.length < 2) return current;
        const index = (current.index + direction + current.images.length) % current.images.length;
        return { ...current, index };
      });
    };

    window.addEventListener('keydown', handleImageKeys, true);
    return () => window.removeEventListener('keydown', handleImageKeys, true);
  }, [imageViewer]);

  useEffect(() => {
    if (!mapExpanded) return;
    const closeExpandedMap = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setMapExpanded(false);
    };
    window.addEventListener('keydown', closeExpandedMap);
    return () => window.removeEventListener('keydown', closeExpandedMap);
  }, [mapExpanded]);

  useEffect(() => {
    if (!mapHidden) return;
    // Restore focus after the map (including Leaflet's focused controls) has unmounted.
    const frame = requestAnimationFrame(() => {
      (compactTourUi ? compactMapButtonRef : desktopMapButtonRef).current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [compactTourUi, mapHidden]);

  const navigate = async (sceneId: SceneId): Promise<void> => {
    if (!tourScenes.some((item) => item.id === sceneId)) return;
    if (sceneId === activeSceneId) {
      viewerRef.current?.reset(sceneId, true);
      return;
    }
    try {
      await viewerRef.current?.navigate(sceneId);
    } catch {
      setError(message(locale, 'loadErrorDescription'));
    }
  };

  const openInfo = (hotspot: InfoHotspot): void => {
    setImageViewer(null);
    setSelectedInfoSelection(createTourInfoSelection(activeSceneId, hotspot));
    setDialog('info');
  };

  const toggleCompactOverlay = (overlay: Exclude<CompactOverlay, null>): void => {
    setMapExpanded(false);
    developmentArrow.closeTool();
    toggleOverlay(overlay);
  };

  const showMap = (expanded = false): void => {
    developmentArrow.closeTool();
    if (!compactTourUi) setDesktopMapReady(true);
    openMap(expanded);
  };

  const openDevelopmentArrowTool = (): void => {
    setMapExpanded(false);
    setCompactOverlay(null);
    developmentArrow.openTool();
  };

  const closeDevelopmentArrowTool = (): void => {
    developmentArrow.closeTool();
  };

  const setChatOpen = (open: boolean): void => {
    if (open) closeDevelopmentArrowTool();
    if (compactTourUi) {
      setMapExpanded(false);
      setCompactOverlay(open ? 'chat' : null);
      return;
    }
    setDesktopChatOpen(open);
  };

  const closeScenePanel = (): void => {
    if (compactTourUi) setCompactOverlay(null);
    else setSceneInfoVisible(false);
  };

  const openHeaderDialog = (name: Exclude<DialogName, 'info' | null>): void => {
    setHeaderMenuOpen(false);
    if (name === 'activities') setSelectedActivityId(undefined);
    if (name === 'destinations') setFocusFitmDestinations(false);
    setDialog(name);
  };

  const openImage = (images: readonly InfoImage[], index: number): void => {
    setImageViewer({ images, index });
  };

  const openSupplementalMedia = (group: TourSupplementalMediaGroup, returnToDestinations = false): void => {
    // Capture before lazy loading: the sample viewer may take focus while mounting.
    supplementalMediaTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSupplementalMediaSelection({
      group,
      initialItemId: getDefaultSupplementalMediaItemId(activeSceneId, group),
      returnToDestinations
    });
  };

  const closeSupplementalMedia = (): void => {
    const trigger = supplementalMediaTriggerRef.current;
    const returnToDestinations = supplementalMediaSelection?.returnToDestinations;
    setSupplementalMediaSelection(null);
    if (returnToDestinations) return; // The reopened destinations dialog restores its own focus.
    window.requestAnimationFrame(() => {
      if (trigger?.isConnected && !trigger.closest('[inert]')) trigger.focus({ preventScroll: true });
    });
  };

  const moveImage = (direction: -1 | 1): void => {
    setImageViewer((current) => {
      if (!current || current.images.length < 2) return current;
      const index = (current.index + direction + current.images.length) % current.images.length;
      return { ...current, index };
    });
  };

  const openAcademics = (facultyId?: string, programId?: string): void => {
    setAcademicSelection({ facultyId, programId });
    setDialog('academics');
  };

  const openFitmDestinations = (): void => {
    setAcademicSelection({});
    setFocusFitmDestinations(true);
    setDialog('destinations');
  };

  const openActivity = (activityId: string): void => {
    if (!content.activities.some((activity) => activity.id === activityId)) return;
    setSelectedActivityId(activityId);
    setDialog('activities');
  };

  const closeDialog = (): void => {
    setImageViewer(null);
    setDialog(null);
    setSelectedInfoSelection(null);
    setAcademicSelection({});
    setSelectedActivityId(undefined);
  };

  const handleSceneChange = (sceneId: SceneId, panoramaUrl: string): void => {
    setCurrentScene(sceneId);
    cacheSceneForOffline(sceneId, panoramaUrl);
    const index = tourScenes.findIndex((item) => item.id === sceneId) + 1;
    announce(sceneChanged(locale, index, tourScenes.length, localize(resolveTourScene(getScene(sceneId), content).title, locale)));
  };

  const handleStart = (): void => {
    setIntroOpen(false);
    // Move focus during the start action so it cannot override a later map or menu action.
    viewerRef.current?.focus();
  };

  return (
    <div className="app min-h-dvh">
      <div className="skip-links">
        <a href="#tour-viewer">{message(locale, 'skipViewer')}</a>
      </div>

      <TourHeader
        locale={locale}
        compact={compactTourUi}
        menuOpen={headerMenuOpen}
        menuRef={headerMenuRef}
        menuButtonRef={headerMenuButtonRef}
        onMenuOpenChange={setHeaderMenuOpen}
        onLocaleChange={setLocale}
        onOpenDestinations={() => openHeaderDialog('destinations')}
        onOpenAcademics={() => openAcademics()}
        onOpenActivities={() => openHeaderDialog('activities')}
        onOpenAbout={() => openHeaderDialog('about')}
      />

      <main className="tour-layout">
        <section className={`viewer-shell${chatOpen ? ' is-chat-open' : ''}${compactOverlay ? ` has-compact-overlay compact-overlay--${compactOverlay}` : ''}${guidedTour ? ' has-guided-tour' : ''}`} aria-labelledby="scene-title">
          <TourViewer
            ref={viewerRef}
            initialSceneId={requestedInitialSceneId}
            locale={locale}
            content={content}
            onInfo={openInfo}
            onProgress={setProgress}
            onReady={(sceneId, panoramaUrl) => {
              setCurrentScene(sceneId);
              cacheSceneForOffline(sceneId, panoramaUrl);
              setReady(true);
              setProgress(100);
              setError(null);
            }}
            onSceneChange={handleSceneChange}
            onError={() => setError(message(locale, 'loadErrorDescription'))}
            onSceneLoad={setSceneLoad}
            prefetchEnabled={!introOpen && !dialog && !chatOpen && !mapExpanded && !supplementalMediaSelection && compactOverlay !== 'map'}
            onAutorotate={setAutorotate}
            onViewYaw={(yaw) => { viewYawRef.current = yaw; }}
            navigationPlacementHotspotId={developmentArrowToolOpen ? selectedDevelopmentArrowId : undefined}
            navigationPreview={developmentArrowToolOpen ? developmentArrowPreview : null}
            onNavigationPositionPick={(position) => {
              if (!developmentArrowToolOpen || position.hotspotId !== selectedDevelopmentArrowId) return;
              developmentArrow.setPreview(position);
            }}
          />
          <div className="viewer-vignette" aria-hidden="true" />

          {mapVisible ? <aside
            id="persistent-tour-map"
            data-unrequested={mapUnrequested || undefined}
            className={`persistent-tour-map is-${mapMode}${mapExpanded ? ' is-expanded' : ''}${compactMapHidden ? ' is-compact-hidden' : ''}`}
            aria-labelledby="persistent-map-title"
            aria-hidden={compactMapHidden || undefined}
            inert={compactMapHidden ? true : undefined}
          >
            <h2 id="persistent-map-title" className="tour-map-title">{message(locale, 'mapTitle')}</h2>
            {!introOpen && !compactMapHidden ? (
              <button className="tour-map-close" type="button" aria-label={message(locale, 'closeMap')} title={message(locale, 'closeMap')} onClick={closeMap}>
                <Icon><path d="m6 6 12 12M18 6 6 18" /></Icon>
              </button>
            ) : null}
            {ready && mapMode !== 'preview' ? (
              <TourMap
                locale={locale}
                currentSceneId={activeSceneId}
                content={content}
                onNavigate={(sceneId) => void navigate(sceneId)}
                mode={mapMode}
                onExpandedChange={setMapExpanded}
                guidedRouteSceneIds={guidedTour?.sceneIds ?? []}
              />
            ) : ready && !introOpen && !compactMapHidden ? (
              <TourMapPreview scene={scene} guidedRoute={guidedTour?.sceneIds} />
            ) : <div className="tour-map-loading" aria-hidden="true" />}
            {mapMode === 'preview' && !compactMapHidden ? (
              <button
                className="map-preview-trigger"
                type="button"
                aria-label={message(locale, 'openMapPanel')}
                onClick={() => showMap()}
              >
                <span className="sr-only">{message(locale, 'openMapPanel')}</span>
              </button>
            ) : null}
          </aside> : null}

          <TourScenePanel
            scene={scene}
            sceneIndex={sceneIndex}
            sceneCount={tourScenes.length}
            locale={locale}
            hydrated={isHydrated}
            open={scenePanelOpen}
            compactOverlayOpen={compactOverlay === 'info'}
            introOpen={introOpen}
            content={content}
            infoHotspots={sceneInfoHotspots}
            supplementalMediaGroups={sceneSupplementalMediaGroups}
            fitmFirstFloorRoomIds={getFitmFirstFloorRoomIds(scene.id, activeTourSceneIds)}
            faculty={sceneFaculty}
            onToggleCompactInfo={() => toggleCompactOverlay('info')}
            onClose={closeScenePanel}
            onNavigate={(sceneId) => void navigate(sceneId)}
            onOpenInfo={openInfo}
            onOpenSupplementalMedia={openSupplementalMedia}
            onOpenAcademics={(facultyId) => openAcademics(facultyId)}
          />

          <p id="viewer-help" className="viewer-help">
            <Icon><path d="M8 11V7a4 4 0 0 1 8 0v4M5 11h14v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" /></Icon>
            <span>{message(locale, 'viewerHelp')}</span>
          </p>

          <TourControls
            locale={locale}
            activeSceneId={activeSceneId}
            autorotate={autorotate}
            sceneInfoVisible={sceneInfoVisible}
            compactOverlay={compactOverlay}
            introOpen={introOpen}
            chatOpen={chatOpen}
            mapControlOpen={mapControlOpen}
            mapHidden={!mapVisible}
            compactMapButtonRef={compactMapButtonRef}
            desktopMapButtonRef={desktopMapButtonRef}
            developmentArrowTool={developmentArrowTool}
            viewer={viewerRef.current}
            onSceneInfoVisibleChange={setSceneInfoVisible}
            onToggleCompactOverlay={toggleCompactOverlay}
            onToggleMap={() => mapControlOpen ? closeMap() : showMap()}
            onOpenDevelopmentArrowTool={openDevelopmentArrowTool}
          />

          {developmentArrowToolOpen && !introOpen ? (
            <DevelopmentArrowPositioner
              locale={locale}
              compact={compactTourUi}
              sceneLabel={localize(scene.title, locale)}
              options={developmentArrowOptions}
              selectedHotspotId={selectedDevelopmentArrowId}
              preview={developmentArrowPreview}
              onSelect={(hotspotId) => {
                developmentArrow.setSelectedHotspotId(hotspotId);
                developmentArrow.setPreview(null);
              }}
              onReset={() => developmentArrow.setPreview(null)}
              onClose={closeDevelopmentArrowTool}
            />
          ) : null}

          <div className="scene-loader" role="status" hidden={ready || introOpen}>
            <span className="spinner" aria-hidden="true" />
            <span>{message(locale, 'loadingScene')}</span>
          </div>
          {sceneLoad && !introOpen ? (
            <div className="scene-loader scene-loader--navigation" data-scene-load={sceneLoad.status}>
              <span role="status">
                {message(locale, sceneLoad.status === 'loading' ? 'loadingScene' : 'loadErrorTitle')}
              </span>
              {sceneLoad.status === 'error' ? (
                <button type="button" className="compact-action" onClick={() => void navigate(sceneLoad.sceneId)}>
                  {message(locale, 'retry')}
                </button>
              ) : null}
            </div>
          ) : null}

          {!chatMounted && !compactTourUi ? (
            <div className="tour-chat">
              <button
                className="tour-chat__toggle"
                type="button"
                aria-expanded="false"
                aria-controls="tour-chat-panel"
                aria-label={message(locale, 'aiOpen')}
                onClick={() => setChatOpen(true)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 5h14v10H9l-4 4V5Z" /><path d="M8 9h8M8 12h5" />
                </svg>
                <span>AI</span>
              </button>
            </div>
          ) : null}

          {chatMounted ? (
            <TourChat
              open={chatOpen}
              locale={locale}
              sceneId={activeSceneId}
              content={content}
              onNavigate={(sceneId) => void navigate(sceneId)}
              onOpenProgram={(programId) => {
                const program = content.programs.find((item) => item.id === programId);
                if (program) openAcademics(program.facultyId, program.id);
              }}
              onOpenFaculty={(facultyId) => openAcademics(facultyId)}
              onOpenActivity={openActivity}
              onOpenAcademics={() => openAcademics()}
              onStartTour={startGuidedTour}
              onStartTourTo={startGuidedTourTo}
              onOpenChange={setChatOpen}
              getViewYaw={() => viewYawRef.current}
            />
          ) : null}

          {guidedTour && guidedDestinationScene ? (
            <GuidedTourBar
              locale={locale}
              destinationLabel={localize(resolveTourScene(getScene(guidedCurrentStop ?? guidedTour.destinationSceneId), content).title, locale)}
              currentIndex={guidedTour.currentIndex}
              sceneCount={guidedTour.sceneIds.length}
              stopCount={guidedTour.stopSceneIds.length}
              remainingStops={guidedRemainingStops}
              canOpenPlace={Boolean(guidedDestinationInfo)}
              canOpenFaculty={Boolean(guidedDestinationFaculty)}
              onPrevious={() => {
                const target = guidedTour.sceneIds[guidedTour.currentIndex - 1];
                if (target) void navigate(target);
              }}
              onNext={() => {
                const target = guidedTour.sceneIds[guidedTour.currentIndex + 1];
                if (target) void navigate(target);
              }}
              onOpenPlace={() => {
                if (guidedDestinationInfo) openInfo(resolveInfoHotspot(guidedDestinationInfo, content));
              }}
              onOpenFaculty={() => {
                if (guidedDestinationFaculty) openAcademics(guidedDestinationFaculty.id);
              }}
              onOpenMap={() => showMap(true)}
              onCancel={cancelGuidedTour}
            />
          ) : null}

          <TourIntro
            locale={locale}
            open={introOpen}
            ready={ready}
            progress={progress}
            error={error}
            onStart={handleStart}
            onOpenTextTour={() => setDialog('text-tour')}
          />
          <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
        </section>

      </main>

      {dialog === 'info' ? <TourInfoDialog
        open
        locale={locale}
        hotspot={resolvedSelectedInfo}
        onClose={closeDialog}
        onOpenImage={openImage}
      /> : null}

      {dialog === 'academics' ? (
        <FacultyProgramsDialog
          key={`${academicSelection.facultyId ?? ''}:${academicSelection.programId ?? ''}`}
          open
          locale={locale}
          content={content}
          initialFacultyId={academicSelection.facultyId}
          initialProgramId={academicSelection.programId}
          onClose={closeDialog}
          onExploreFitm={openFitmDestinations}
          onNavigate={(sceneId) => {
            closeDialog();
            void navigate(sceneId);
          }}
        />
      ) : null}

      {dialog === 'activities' ? (
        <ActivitiesDialog
          open
          locale={locale}
          content={content}
          initialActivityId={selectedActivityId}
          onClose={closeDialog}
          onNavigate={(sceneId) => void navigate(sceneId)}
          onOpenImage={(activity) => {
            const activityImage = activity.images?.[0];
            if (!activityImage?.src && !activity.imageUrl) return;
            openImage([{
              src: activityImage?.src ?? activity.imageUrl!,
              alt: activityImage?.alt ?? activity.title,
              caption: activityImage?.caption ?? activity.title
            }], 0);
          }}
        />
      ) : null}

      {supplementalMediaSelection ? (
        <TourSupplementalMediaDialog
          locale={locale}
          group={supplementalMediaSelection.group}
          initialItemId={supplementalMediaSelection.initialItemId}
          onClose={closeSupplementalMedia}
        />
      ) : null}

      {imageViewer ? <TourImageDialog
        locale={locale}
        images={imageViewer.images}
        index={imageViewer.index}
        onClose={() => setImageViewer(null)}
        onMove={moveImage}
      /> : null}
      {dialog === 'about' ? <TourAboutDialog open locale={locale} onClose={closeDialog} /> : null}
      {dialog === 'destinations' ? (
        <TourDestinationDialog
          open={!supplementalMediaSelection?.returnToDestinations}
          locale={locale}
          content={content}
          currentSceneId={activeSceneId}
          focusFitm={focusFitmDestinations}
          onClose={closeDialog}
          onNavigate={(sceneId) => void navigate(sceneId)}
          onPreviewClassrooms={() => openSupplementalMedia(fitmClassrooms, true)}
        />
      ) : null}
      {dialog === 'text-tour' ? <TourTextDialog
        open
        locale={locale}
        content={content}
        onClose={closeDialog}
        onNavigate={(sceneId) => void navigate(sceneId)}
      /> : null}
    </div>
  );
}
