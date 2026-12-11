import { expect, test, type Page } from '@playwright/test';
import type { PublicContentSnapshot } from '../src/content';
import { createFallbackTourStructureSnapshot } from '../src/tour-structure';

// A small 2:1 JPEG keeps the browser test independent of campus image sizes.
const testPanorama = Buffer.from(
  '/9j/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCACAAQADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AnwFZmgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/9k=',
  'base64'
);
const classroomAsset = /\/temp-faculty-(?:floor\d-ex_room\d|floor4-4-(?:20|01A))\.jpg(?:\?|$)/;
const names = ['puangSaedRoom', 'puangKhramRoom1', 'fitmInterior10', 'fitmCoworkingSpace1'] as const;
const fitm = {
  id: 'fixture-fitm',
  slug: 'industrial-technology-and-management',
  sceneId: 'campusRoad36',
  name: { th: 'คณะเทคโนโลยีและการจัดการอุตสาหกรรม', en: 'Faculty of Industrial Technology and Management' },
  summary: { th: 'สรุปข้อมูลคณะ', en: 'Faculty summary' },
  description: { th: 'ข้อมูลตัวอย่าง', en: 'Example information' },
  images: [],
  source: { label: { th: 'ข้อมูลทดสอบ', en: 'Test data' } }
} satisfies PublicContentSnapshot['faculties'][number];
const content = {
  version: 9_056, generatedAt: '2026-12-11T00:00:00.000Z', source: 'database',
  faculties: [
    fitm,
    { ...fitm, id: 'fixture-other', slug: 'other-faculty', sceneId: undefined, name: { th: 'คณะทดสอบอื่น', en: 'Another faculty' } }
  ],
  programs: [], activities: [], hotspots: []
} satisfies PublicContentSnapshot;

async function setupTour(page: Page, archivedId?: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const snapshot = createFallbackTourStructureSnapshot();
  const { data } = snapshot;
  const structure = {
    ...snapshot,
    version: 9_057,
    source: 'database',
    data: {
      ...data,
      scenes: data.scenes.map((scene) => ({
        ...scene,
        archived: scene.id === archivedId,
        hotspots: scene.hotspots.filter((point) => point.type !== 'scene' || point.target !== archivedId)
      }))
    }
  };
  // Keep navigation and the actual WebGL viewer running without relying on remote images or recording visits.
  await page.route('**/api/visits', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/content', (route) => route.fulfill({ json: content, headers: { 'X-Content-Version': String(content.version) } }));
  await page.route('**/api/tour-structure', (route) => route.fulfill({
    json: route.request().method() === 'HEAD' ? undefined : structure,
    headers: { 'X-Tour-Structure-Version': String(structure.version), 'X-Tour-Structure-Source': structure.source }
  }));
  await page.route((url) => url.pathname.includes('/storage/v1/object/public/tour-panoramas/') || classroomAsset.test(url.href),
    (route) => route.fulfill({ body: testPanorama, contentType: 'image/jpeg', headers: { 'Access-Control-Allow-Origin': '*' } }));
  const structureLoaded = page.waitForResponse((response) => response.url().endsWith('/api/tour-structure')
    && response.request().method() === 'GET' && response.ok());
  await page.goto('/?scene=entrance', { waitUntil: 'domcontentloaded' });
  await structureLoaded;
  const start = page.locator('.intro .primary-button');
  await expect(start).toBeEnabled({ timeout: 45_000 });
  await start.click();
  await expect(page.locator('#scene-title')).toContainText(/ลานหน้ามหาวิทยาลัย|University Front Plaza/);
  return new Map(structure.data.scenes.filter(({ archived }) => !archived).map(({ id, title }) => [id, title.th]));
}

async function openHeaderAction(page: Page, name: RegExp) {
  const action = page.locator('.header-nav').getByRole('button', { name });
  if (!await action.isVisible()) {
    await page.getByRole('button', { name: /เปิดเมนูหลัก|Open main menu/ }).click();
  }
  await action.click();
}

test('FITM shortcuts work from the destinations and faculty menus and keep the classroom preview separate', async ({ page }) => {
  const requestedClassrooms: string[] = [];
  page.on('request', (request) => {
    if (classroomAsset.test(request.url())) requestedClassrooms.push(request.url());
  });
  const titles = await setupTour(page);

  await openHeaderAction(page, /^คณะและหลักสูตร$/);
  const academics = page.getByRole('dialog', { name: 'ข้อมูลคณะและหลักสูตร' });
  const facultyButtons = academics.locator('.academics-faculties');
  await facultyButtons.getByRole('button', { name: /คณะทดสอบอื่น/ }).click();
  const facultyShortcut = academics.getByRole('button', { name: 'ชมสถานที่ในคณะ' });
  await expect(facultyShortcut).toHaveCount(0);
  const facultyBack = academics.locator('.academics-programs .academics-back');
  if (await facultyBack.isVisible()) await facultyBack.click();
  await facultyButtons.getByRole('button', { name: /คณะเทคโนโลยีและการจัดการอุตสาหกรรม/ }).click();
  await facultyShortcut.click();
  const destinations = page.getByRole('dialog', { name: 'ไปยังสถานที่' });
  const group = destinations.getByRole('region', { name: 'จุดสำคัญภายในคณะ FITM' });
  await expect(group.getByRole('heading')).toBeFocused();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  const classroomButton = group.getByRole('button', { name: /ชมห้องเรียนตัวอย่าง/ });
  await expect(group.locator('button[data-scene-id]')).toHaveCount(4);
  expect(requestedClassrooms).toEqual([]);
  const startTitle = await page.locator('#scene-title').textContent();
  await classroomButton.click();
  const classrooms = page.getByRole('dialog', { name: 'ห้องเรียนตัวอย่าง' });
  await expect(classrooms).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await classrooms.getByRole('tab', { name: /ห้องเรียน 4-20/ }).click();
  await expect(classrooms.getByRole('tab', { name: /ห้องเรียน 4-20/ })).toHaveAttribute('aria-selected', 'true');
  await expect(classrooms.locator('.supplemental-panorama__viewer canvas')).toBeVisible({ timeout: 25_000 });
  await expect.poll(() => requestedClassrooms.some((url) => url.includes('4-20.jpg'))).toBe(true);
  await classrooms.getByRole('tab', { name: /4-01A และ 4-01B/ }).click();
  await expect(classrooms.getByRole('tab', { name: /4-01A และ 4-01B/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(classrooms).toHaveCount(0);
  await expect(classroomButton).toBeFocused();
  await expect(page.locator('#scene-title')).toHaveText(startTitle ?? '');
  await classroomButton.click();
  await classrooms.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(classroomButton).toBeFocused();
  await expect(page.locator('#scene-title')).toHaveText(startTitle ?? '');
  expect(await destinations.locator('.destination-results').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  for (const [index, sceneId] of names.entries()) {
    if (index) await openHeaderAction(page, /^ไปยังสถานที่$/);
    await group.locator(`button[data-scene-id="${sceneId}"]`).click();
    await expect(destinations).toHaveCount(0);
    await expect(page.locator('#scene-title')).toHaveText(titles.get(sceneId)!, { timeout: 20_000 });
  }
});

test('search accepts both languages and omits a shortcut after its scene is archived', async ({ page }) => {
  await setupTour(page, 'puangSaedRoom');
  await openHeaderAction(page, /^ไปยังสถานที่$/);
  const destinations = page.getByRole('dialog', { name: 'ไปยังสถานที่' });
  const search = destinations.getByRole('searchbox');
  await expect(destinations.locator('button[data-scene-id="puangSaedRoom"]')).toHaveCount(0);
  await search.fill('พวงคราม');
  await expect(destinations.locator('button[data-scene-id="puangKhramRoom1"]')).toHaveCount(1);
  await destinations.getByRole('button', { name: 'ปิด', exact: true }).click();

  await page.getByRole('button', { name: 'En', exact: true }).click();
  await openHeaderAction(page, /^Go to a place$/);
  const englishDialog = page.getByRole('dialog', { name: 'Go to a place' });
  await englishDialog.getByRole('searchbox').fill('PHUANG KHRAM');
  await expect(englishDialog.getByRole('region', { name: 'Key places inside FITM' })
    .getByRole('button', { name: /Phuang Khram Room 1/ })).toHaveCount(1);
  await englishDialog.getByRole('searchbox').fill('4-20');
  const preview = englishDialog.getByRole('button', { name: /Preview sample classrooms in 360/ });
  await expect(preview).toBeVisible();
  await expect(preview).not.toHaveAttribute('data-scene-id', /.+/);
  await expect(englishDialog.getByRole('button', { name: /FITM Corridor by Room 4-20/ })).toHaveCount(1);
});
