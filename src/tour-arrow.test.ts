import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getNavigationHotspots, getScene, tourScenes } from './tour-data';

const viewerSource = [
  'components/TourViewer.tsx',
  'components/tour/viewer/viewer-elements.ts'
].map((path) => readFileSync(resolve(process.cwd(), path), 'utf8')).join('\n');
const styles = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

describe('ground navigation arrows', () => {
  it('uses an SVG chevron without a permanent visual label and preserves the accessible 80 by 60 pixel hit area', () => {
    expect(viewerSource).toContain("svg.setAttribute('viewBox', '0 0 72 42')");
    expect(viewerSource).toContain("path.setAttribute('class', 'tour-arrow__chevron')");
    expect(viewerSource).toContain("'M6 27 36 7 66 27 58 37 36 22 14 37Z'");
    expect(viewerSource).toContain("size: { width: 80, height: 60 }");
    expect(viewerSource).not.toContain('M12 20V5m0 0-6 6m6-6 6 6');
    expect(viewerSource).toContain('goToScene(callbacks.locale, targetTitle)');
    expect(viewerSource).not.toContain('tour-arrow__label');
    expect(viewerSource).toContain('showLinkTooltip: false');
    expect(viewerSource).toContain('if (event.detail === 0) onActivate()');
  });

  it('shows localized destination text while the mouse is over the arrow, not on touch', () => {
    expect(viewerSource).toContain('button.dataset.destinationLabel = targetTitle');
    expect(viewerSource).toContain("event.pointerType === 'mouse'");
    expect(styles).toMatch(/\.tour-arrow\.is-destination-hovered:hover::after\s*\{[^}]*content: attr\(data-destination-label\)/);
  });

  it('renders downstairs routes with a distinct SVG and accessible label', () => {
    expect(viewerSource).toContain("link.data?.direction === 'down'");
    expect(viewerSource).toContain("'M10 11 36 30 62 11 69 20 36 40 3 20Z'");
    expect(viewerSource).toContain('goDownToScene(callbacks.locale, targetTitle)');
    expect(styles).toContain('.tour-arrow.is-stairs-down');
  });

  it('removes the orange circle and provides ground perspective, focus and motion-safe styles', () => {
    const buttonRule = styles.match(/\.tour-arrow\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const chevronRule = styles.match(/\.tour-arrow__chevron\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(buttonRule).toContain('border: 0');
    expect(buttonRule).toContain('background: transparent');
    expect(buttonRule).not.toContain('var(--orange-');
    expect(chevronRule).toContain('fill: rgb(255 255 255 / 84%)');
    expect(styles).toContain('transform: perspective(110px) rotateX(22deg) translateY(3px)');
    expect(styles).toContain('.tour-arrow:focus-visible');
    expect(styles).not.toContain('.tour-arrow__label');
    expect(styles).toMatch(/\.psv-tooltip,\s*\.psv-tooltip \*\s*\{\s*pointer-events: none;/);
    expect(styles).toContain('@media (max-width: 700px)');
    expect(styles).toContain('width: 52px');
    expect(styles).toContain('height: 31px');
    expect(styles).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('keeps all configured links including high-branch navigation scenes', () => {
    const linkCount = tourScenes.reduce(
      (total, scene) => total + getNavigationHotspots(scene).length,
      0
    );
    expect(tourScenes).toHaveLength(135);
    expect(linkCount).toBe(305);
    expect(getNavigationHotspots(getScene('campusRoad4'))).toHaveLength(4);
    expect(getNavigationHotspots(getScene('campusRoad31'))).toHaveLength(3);
    expect(getNavigationHotspots(getScene('campusRoad36'))).toHaveLength(3);
    expect(getNavigationHotspots(getScene('campusRoad45'))).toHaveLength(3);
    expect(getNavigationHotspots(getScene('campusRoad49'))).toHaveLength(3);
  });
});
