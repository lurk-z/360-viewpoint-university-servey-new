import type { Page } from '@playwright/test';

// Small 2:1 JPEG: exercises the real WebGL viewer without downloading a campus panorama.
export const testPanorama = Buffer.from(
  '/9j/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCACAAQADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AnwFZmgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/9k=',
  'base64'
);

// Use the real public URL shape for client-side prefetch rules, without letting
// the local Next server connect to the real Supabase project. Asset requests
// must be intercepted by the calling test.
export async function useFixturePanoramaOrigin(page: Page): Promise<void> {
  await page.route('**/?scene=*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll(
      'https://your-project.invalid', 'https://emjdgsxsvyzokqqkdyxe.supabase.co'
    );
    await route.fulfill({ response, body });
  });
}

export async function setupTourAssetFixtures(page: Page): Promise<void> {
  await page.route('**/api/visits', (route) => route.fulfill({ status: 204 }));
  await page.route((url) => url.pathname.startsWith('/storage/v1/object/public/tour-panoramas/'), (route) => route.fulfill({
    body: testPanorama,
    contentType: 'image/jpeg',
    headers: { 'Access-Control-Allow-Origin': '*' }
  }));
}
