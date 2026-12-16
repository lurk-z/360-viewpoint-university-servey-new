import { memo } from 'react';
import { getScene, tourMap, type SceneId, type TourScene } from '../../src/tour-data';

function TourMapPreview({ scene, guidedRoute }: {
  readonly scene: TourScene;
  readonly guidedRoute?: readonly SceneId[];
}) {
  const points = guidedRoute && guidedRoute.length > 1 ? guidedRoute.map((id) => {
    const { x, y } = getScene(id).mapPosition;
    return `${x},${y}`;
  }).join(' ') : null;
  return (
    <div className="mobile-map-preview" aria-hidden="true">
      <img src={tourMap.image} alt="" loading="lazy" decoding="async" fetchPriority="low" />
      {points ? (
        <svg viewBox={`0 0 ${tourMap.width} ${tourMap.height}`} preserveAspectRatio="none">
          <polyline points={points} fill="none" stroke="#f97316" strokeWidth="3"
            strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      <span className="mobile-map-preview__marker" style={{
        left: `${scene.mapPosition.x / tourMap.width * 100}%`,
        top: `${scene.mapPosition.y / tourMap.height * 100}%`
      }} />
    </div>
  );
}

export default memo(TourMapPreview);
