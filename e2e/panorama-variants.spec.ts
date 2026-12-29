import { expect, test } from '@playwright/test';
import { setupTourAssetFixtures, useFixturePanoramaOrigin } from './fixtures/panorama';

const originalPath = '/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp1.jpg';
const variantPath = '/mainimages/optimized/temp1.d521e474a1afec10.webp';

for (const failVariant of [false, true]) {
  test(`loads the device panorama${failVariant ? ' with a failed WebP' : ''}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop' && !info.project.name.startsWith('mobile'));
    test.skip(failVariant && info.project.name === 'desktop');
    const compact = info.project.name !== 'desktop';
    const requests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path === originalPath || path === variantPath) requests.push(path);
    });
    await setupTourAssetFixtures(page);
    await useFixturePanoramaOrigin(page);
    await page.route('**/api/tour-structure', (route) => route.fulfill({ status: 503 }));
    await page.route('**/api/content', (route) => route.fulfill({ status: 503 }));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } });
    });
    if (failVariant) await page.route(`**${variantPath}`, (route) => route.fulfill({ status: 503 }));

    await page.goto('/?scene=entrance');
    await expect(page.locator('.intro .primary-button')).toBeEnabled();
    await expect(page.locator('.leaflet-container')).toHaveCount(0);
    expect(requests).toEqual(compact ? failVariant ? [variantPath, originalPath] : [variantPath] : [originalPath]);
    await page.locator('.intro .primary-button').click();
    if (compact) {
      await expect(page.locator('#persistent-tour-map')).toHaveCount(0);
      await expect(page.locator('.leaflet-container')).toHaveCount(0);
      await page.locator('.compact-tour-dock button[aria-expanded]').filter({ hasText: /^(แผนที่|Map)$/ }).click();
    }
    await expect(page.locator('.leaflet-container')).toBeVisible();
  });
}
