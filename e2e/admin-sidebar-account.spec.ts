import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('keeps admin identity and account actions organized on a narrow screen', async ({ page }) => {
  const name = 'ชื่อผู้ดูแลบัญชีที่ยาวมากเพื่อทดสอบการแสดงผลบนหน้าจอมือถือ'.repeat(2);
  // Exercise the production CSS without signing in to an Admin account.
  const markUp = `<footer class="admin-sidebar-account">
    <div class="admin-sidebar-account__identity"><span>${name}</span><strong>Admin</strong></div>
    <div class="admin-sidebar-account__actions">
      <a href="/admin/change-password">เปลี่ยนรหัสผ่าน</a>
      <form><button type="submit">ออกจากระบบ</button></form>
      <a class="admin-sidebar-account__tour" href="/?preview=admin">เปิดหน้าทัวร์แบบสด ↗</a>
    </div>
  </footer>`;
  const stylesheet = await readFile('app/admin/admin.css', 'utf8');
  await page.setViewportSize({ width: 320, height: 700 });
  await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}${stylesheet}</style><div class="admin-shell"><aside class="admin-sidebar">${markUp}</aside></div>`);

  const identity = page.locator('.admin-sidebar-account__identity');
  await expect(identity.getByText('Admin')).toBeVisible();
  await expect(identity.locator('span')).toHaveText(name);
  const password = page.getByRole('link', { name: 'เปลี่ยนรหัสผ่าน' });
  const logout = page.getByRole('button', { name: 'ออกจากระบบ' });
  const live = page.getByRole('link', { name: /เปิดหน้าทัวร์แบบสด/ });
  await expect(password).toHaveAttribute('href', '/admin/change-password');
  await expect(live).toHaveAttribute('href', '/?preview=admin');
  const [passwordBox, logoutBox, liveBox] = await Promise.all([password.boundingBox(), logout.boundingBox(), live.boundingBox()]);
  expect(passwordBox!.y).toBeCloseTo(logoutBox!.y);
  expect(passwordBox!.height).toBeGreaterThanOrEqual(44);
  expect(logoutBox!.height).toBeGreaterThanOrEqual(44);
  expect(liveBox!.y).toBeGreaterThan(logoutBox!.y);
  expect(liveBox!.width).toBeGreaterThan(logoutBox!.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
