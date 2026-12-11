'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { message } from '../../src/i18n';
import type { PublicContentSnapshot } from '../../src/content';
import { getTourDestinationResults, normalizeDestinationQuery } from '../../src/tour-destinations';
import {
  localize,
  tourScenes,
  type Locale,
  type SceneId
} from '../../src/tour-data';
import { ModalDialog } from '../ModalDialog';
import TourIcon from './TourIcon';

function DestinationCard({
  sceneId, title, detail, action, current = false, preview = false, buttonRef, onClick
}: {
  readonly sceneId?: SceneId;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly current?: boolean;
  readonly preview?: boolean;
  readonly buttonRef?: Ref<HTMLButtonElement>;
  readonly onClick: () => void;
}) {
  return (
    <button
      className={`destination-card${preview ? ' destination-card--preview' : ''}`}
      type="button"
      ref={buttonRef}
      data-scene-id={sceneId}
      disabled={current}
      aria-current={current ? 'location' : undefined}
      aria-haspopup={preview ? 'dialog' : undefined}
      onClick={onClick}
    >
      <span className="destination-card__icon" aria-hidden="true">
        {preview ? (
          <TourIcon><rect x="3" y="6" width="18" height="12" rx="2" /><path d="m7 15 3-3 2 2 2-2 3 3" /><circle cx="15.5" cy="9.5" r="0.8" /></TourIcon>
        ) : (
          <TourIcon><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></TourIcon>
        )}
      </span>
      <span className="destination-card__copy">
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      <span className="destination-card__action">{action}</span>
    </button>
  );
}

export default function TourDestinationDialog({
  open,
  locale,
  content,
  currentSceneId,
  focusFitm,
  onClose,
  onNavigate,
  onPreviewClassrooms
}: {
  readonly open: boolean;
  readonly locale: Locale;
  readonly content: PublicContentSnapshot;
  readonly currentSceneId: SceneId;
  readonly focusFitm: boolean;
  readonly onClose: () => void;
  readonly onNavigate: (sceneId: SceneId) => void;
  readonly onPreviewClassrooms: () => void;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(normalizeDestinationQuery(query));
  const { fitm, other, showClassrooms } = useMemo(
    () => getTourDestinationResults(tourScenes, content, deferredQuery),
    [content, deferredQuery, tourScenes]
  );
  const alternativeLocale = locale === 'th' ? 'en' : 'th';
  const fitmHeadingRef = useRef<HTMLHeadingElement>(null);
  const classroomTriggerRef = useRef<HTMLButtonElement>(null);
  const returnToClassroomsRef = useRef(false);
  const hasFitmResults = fitm.length > 0 || showClassrooms;

  useEffect(() => {
    if (!open) {
      returnToClassroomsRef.current = true;
      return;
    }
    if (!returnToClassroomsRef.current && !focusFitm) return;
    const frame = window.requestAnimationFrame(() => {
      if (returnToClassroomsRef.current) {
        returnToClassroomsRef.current = false;
        (classroomTriggerRef.current ?? fitmHeadingRef.current)?.focus();
      } else {
        fitmHeadingRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusFitm, open]);

  const navigateTo = (sceneId: SceneId): void => {
    onClose();
    onNavigate(sceneId);
  };

  return (
    <ModalDialog open={open} titleId="destination-dialog-title" wide closeLabel={message(locale, 'close')} onClose={onClose}>
      <p className="eyebrow">{message(locale, 'destinationMenuEyebrow')}</p>
      <h2 id="destination-dialog-title">{message(locale, 'destinationMenuTitle')}</h2>
      <p className="dialog-description">{message(locale, 'destinationMenuDescription')}</p>
      <label className="destination-search" htmlFor="destination-search-input">
        <span>{message(locale, 'destinationSearchLabel')}</span>
        <span className="destination-search__control">
          <TourIcon><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></TourIcon>
          <input
            id="destination-search-input"
            type="search"
            value={query}
            placeholder={message(locale, 'destinationSearchPlaceholder')}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>
      <div className="destination-results" aria-live="polite">
        {hasFitmResults ? (
          <section className="fitm-destination-section" aria-labelledby="fitm-destinations-title">
            <h3 id="fitm-destinations-title" tabIndex={-1} ref={fitmHeadingRef}>
              {message(locale, 'fitmDestinationsTitle')}
            </h3>
            <div className="destination-grid">
              {fitm.map(({ sceneId, title, detail }) => <DestinationCard
                key={sceneId}
                sceneId={sceneId}
                title={localize(title, locale)}
                detail={detail ? localize(detail, locale) : localize(title, alternativeLocale)}
                current={sceneId === currentSceneId}
                action={message(locale, sceneId === currentSceneId ? 'destinationCurrent' : 'destinationGo')}
                onClick={() => navigateTo(sceneId)}
              />)}
              {showClassrooms ? <DestinationCard
                preview
                buttonRef={classroomTriggerRef}
                title={message(locale, 'fitmClassroomPreview')}
                detail={message(locale, 'fitmClassroomFloors')}
                action={message(locale, 'destinationPreview')}
                onClick={onPreviewClassrooms}
              /> : null}
            </div>
          </section>
        ) : null}
        {other.length ? (
          <section aria-labelledby="destination-other-title">
            <div className="destination-results__heading">
              <strong id="destination-other-title">{message(locale, deferredQuery ? 'destinationSearchResults' : 'destinationLandmarks')}</strong>
              <span>{other.length}</span>
            </div>
            <div className="destination-grid">
              {other.map((scene) => <DestinationCard
                key={scene.id}
                sceneId={scene.id}
                title={localize(scene.title, locale)}
                detail={localize(scene.title, alternativeLocale)}
                current={scene.id === currentSceneId}
                action={message(locale, scene.id === currentSceneId ? 'destinationCurrent' : 'destinationGo')}
                onClick={() => navigateTo(scene.id)}
              />)}
            </div>
          </section>
        ) : null}
        {!hasFitmResults && !other.length ? <p className="destination-empty">{message(locale, 'destinationNoResults')}</p> : null}
      </div>
    </ModalDialog>
  );
}
