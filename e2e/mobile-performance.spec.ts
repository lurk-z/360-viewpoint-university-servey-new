import { expect, test, type Page } from '@playwright/test';
import { createFallbackTourStructureSnapshot } from '../src/tour-structure';
import { useFixturePanoramaOrigin } from './fixtures/panorama';

const jpeg = Buffer.from('/9j/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCACAAQADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AnwFZmgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/9k=', 'base64');
const baseline = process.env.TOUR_MOBILE_BASELINE === '1';
const entryId = 'fitmInterior1';
const nextId = 'puangSaedRoom';
const entry = 'โถงทางเข้าอาคาร FITM';
const nextTitle = 'ห้องพวงแสด';
const landmark = 'ป้ายมหาวิทยาลัยและป้อมยาม';

async function start(page: Page, options: {
  delayMs?: number; failOnce?: boolean; saveData?: boolean; initialScene?: string; stopAutorotate?: boolean;
} = {}) {
  let roadRequests = 0;
  let requestedAtStart = false;
  const snapshot = createFallbackTourStructureSnapshot();
  const initialScene = options.initialScene ?? entryId;
  await useFixturePanoramaOrigin(page);
  await page.addInitScript(({ saveData }) => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { effectiveType: '4g', saveData } });
  }, { saveData: options.saveData ?? true });
  await page.route('**/api/visits', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/content', (route) => route.fulfill({
    json: {
      version: 9058, faculties: [], programs: [], activities: [], hotspots: [{
        hotspotId: 'entrance-landmark-info',
        title: { th: landmark, en: 'University landmark and guardhouse' },
        description: { th: 'ข้อมูลทดสอบ', en: 'Test information' },
        reference: { label: { th: 'ข้อมูลทดสอบ', en: 'Test information' } },
        images: []
      }]
    },
    headers: { 'X-Content-Version': '9058' }
  }));
  await page.route('**/api/tour-structure', (route) => route.fulfill({
    json: route.request().method() === 'HEAD' ? undefined : snapshot,
    headers: { 'X-Tour-Structure-Version': String(snapshot.version), 'X-Tour-Structure-Source': snapshot.source }
  }));
  await page.route((url) => url.pathname.includes('/storage/v1/object/public/tour-panoramas/'), async (route) => {
    const isRoad = new URL(route.request().url()).pathname.endsWith('/temp-puang-saed.jpg');
    if (isRoad) {
      roadRequests += 1;
      if (options.delayMs) await new Promise<void>((done) => setTimeout(done, options.delayMs));
    }
    await route.fulfill({
      status: isRoad && options.failOnce && roadRequests === 1 ? 503 : 200,
      body: jpeg, contentType: 'image/jpeg', headers: { 'Access-Control-Allow-Origin': '*' }
    }).catch((error: unknown) => {
      if (!String(error).includes('aborted')) throw error;
    });
  });
  await page.goto(`/?scene=${initialScene}`, { waitUntil: 'domcontentloaded' });
  const enter = page.locator('.intro .primary-button');
  await expect(enter).toBeEnabled({ timeout: 30_000 });
  requestedAtStart = roadRequests > 0;
  if (!baseline) {
    await expect(page.locator('.leaflet-container, .text-tour-content, #tour-chat-panel')).toHaveCount(0);
  }
  await enter.click();
  await expect(page.locator('#scene-title')).toHaveText(snapshot.data.scenes.find(({ id }) => id === initialScene)!.title.th);
  if (options.stopAutorotate !== false) {
    const tools = page.locator('.compact-tour-dock button').nth(2);
    await tools.click();
    const rotate = page.getByRole('button', { name: /หมุนอัตโนมัติ/ });
    await expect(rotate).toHaveAttribute('aria-pressed', 'true', { timeout: 10_000 });
    await rotate.click();
    await tools.click();
  }
  return { requests: () => roadRequests, requestedAtStart };
}

const title = (page: Page) => page.locator('#scene-title');
const arrow = (page: Page, scene: string) => page.locator(`.tour-arrow[data-target="${scene}"]`).first();

async function tap(page: Page, destination: string) {
  const marker = arrow(page, destination);
  await expect(marker).toBeVisible();
  const start = await page.evaluate(() => performance.now());
  await marker.tap();
  return start;
}

async function elapsed(page: Page, start: number, expected: string) {
  await expect(title(page)).toHaveText(expected, { timeout: 15_000 });
  return Math.round(await page.evaluate((time) => performance.now() - time, start));
}

test('records the cold and warm panorama arrow latency', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile' && info.project.name !== 'mobile-landscape');
  const { requests } = await start(page, { delayMs: 350, saveData: true });
  const cold = await elapsed(page, await tap(page, nextId), nextTitle);
  const warm: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    await elapsed(page, await tap(page, entryId), entry);
    warm.push(await elapsed(page, await tap(page, nextId), nextTitle));
  }
  warm.sort((a, b) => a - b);
  console.log(`Mobile timing ${info.project.name} cold=${cold}ms warm=${warm[1]}ms requests=${requests()}`);
  expect(requests()).toBe(1);
});

test('keeps secondary features on demand and recovers from a panorama request failure', async ({ page }, info) => {
  test.skip(baseline || (info.project.name !== 'mobile' && info.project.name !== 'mobile-landscape'));
  const unhandledErrors: string[] = [];
  page.on('pageerror', (error) => unhandledErrors.push(error.message));
  const { requests, requestedAtStart } = await start(page, { delayMs: 650, failOnce: true });
  expect(requestedAtStart).toBe(false);
  await expect(page.locator('#persistent-tour-map')).toHaveCount(0);
  expect(requests()).toBe(0);
  await tap(page, nextId);
  await expect(page.locator('[data-scene-load="loading"]')).toBeVisible();
  await expect(title(page)).toHaveText(entry);
  await expect(page.locator('[data-scene-load="error"]')).toBeVisible();
  await expect(arrow(page, nextId)).toBeVisible();
  await page.locator('[data-scene-load="error"] button').click();
  await expect(title(page)).toHaveText(nextTitle);
  await expect(page.locator('[data-scene-load]')).toHaveCount(0);
  expect(requests()).toBe(2);
  const mapToggle = page.locator('.compact-tour-dock').getByRole('button', { name: 'แผนที่', exact: true });
  await expect(mapToggle).toHaveAttribute('aria-expanded', 'false');
  await mapToggle.click();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(mapToggle).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#persistent-tour-map').getByRole('button', { name: 'ปิดแผนที่', exact: true }).click();
  await expect(page.locator('#persistent-tour-map')).toHaveCount(0);
  await expect(mapToggle).toBeFocused();
  expect(unhandledErrors).toEqual([]);
});

test('warms one upcoming panorama on an eligible connection without requesting it again on tap', async ({ page }, info) => {
  test.skip(baseline || info.project.name !== 'mobile');
  const { requests, requestedAtStart } = await start(page, { saveData: false });
  expect(requestedAtStart).toBe(false);
  await expect.poll(requests).toBe(1);
  await tap(page, nextId);
  await expect(title(page)).toHaveText(nextTitle);
  expect(requests()).toBe(1);
});

test('shows the AI route on the lightweight map and advances to the destination', async ({ page }, info) => {
  test.skip(baseline || (info.project.name !== 'mobile' && info.project.name !== 'mobile-landscape'));
  const destinationSceneId = 'campusRoad34';
  const destinationTitle = 'ลานหน้าอาคาร FITM ฝั่งโถงหลัก';
  await page.route('**/api/chat', (route) => route.fulfill({
    json: {
      intent: 'tour', answered: true, answer: `เส้นทางไป${destinationTitle}`,
      relatedSceneIds: [], relatedProgramIds: [], comparisonProgramIds: [],
      tourPlan: { destinationSceneId, stopSceneIds: [destinationSceneId], sceneIds: [entryId, destinationSceneId] },
      programRecommendations: [], needsRecommendationProfile: false, fallback: false
    }
  }));
  await start(page, { stopAutorotate: false });
  await page.getByRole('button', { name: 'เปิดผู้ช่วย AI' }).click();
  await page.locator('#tour-chat-input').fill(`พาไป${destinationTitle}`);
  await page.getByRole('button', { name: 'ส่ง', exact: true }).click();
  await page.getByRole('button', { name: 'เริ่มพาทัวร์', exact: true }).click();
  const guide = page.locator('.guided-tour');
  await expect(guide).toContainText(destinationTitle);
  await expect(page.locator('.mobile-map-preview polyline')).toBeVisible();
  await expect(page.locator('.leaflet-container')).toHaveCount(0);
  await guide.getByRole('button', { name: 'ฉากถัดไป' }).click();
  await expect(title(page)).toHaveText(destinationTitle);
  await guide.getByRole('button', { name: 'ยกเลิกการพาทัวร์' }).click();
  await expect(page.locator('#persistent-tour-map')).toHaveCount(0);
});

test('uses a larger Info icon on desktop and opens the dialog only on interaction', async ({ page }, info) => {
  test.skip(baseline);
  await start(page, { initialScene: 'entrance', stopAutorotate: false });
  await expect(page.locator('#info-dialog-title')).toHaveCount(0);
  const marker = page.locator('.info-hotspot').filter({ has: page.locator('.info-hotspot__glyph') });
  await expect(marker).toHaveAccessibleName(new RegExp(landmark));
  const glyph = marker.locator('.info-hotspot__glyph');
  const expectedSize = info.project.name === 'desktop' ? '38px' : info.project.name === 'mobile' ? '24px' : '26px';
  await expect(glyph).toHaveCSS('width', expectedSize);
  await expect(glyph).toHaveCSS('height', expectedSize);
  if (info.project.name === 'desktop') await marker.click();
  else await marker.tap();
  await expect(page.locator('dialog.app-dialog[open]')).toContainText(landmark);
  await page.keyboard.press('Escape');
  await expect(page.locator('#info-dialog-title')).toHaveCount(0);
});
