// T38 regression: an admin's frames show Staff, Settings and Log out on every screen, and a writer's show no Staff link.
import { test, expect, type Page } from '@playwright/test';
import { noSideScroll, signUp } from './helpers.ts';

const API = 'http://localhost:3100';

async function logIn(page: Page, name: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
}

async function expectAccountLinks(page: Page, staff: boolean) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(staff ? 1 : 0);
  if (staff) await expect(page.getByRole('link', { name: 'Staff', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log out', exact: true })).toBeVisible();
  expect(await noSideScroll(page), page.url()).toBeLessThanOrEqual(0);
}

for (const width of [375, 1440]) {
  test.describe(`Account links at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('an admin, logged in again, sees Staff, Settings and Log out on every screen and can log out', async ({ page }) => {
      const name = await signUp(page, `adm${width}`);
      const made = await (await page.request.get(`${API}/e2e/make-admin?email=${encodeURIComponent(`${name}@example.com`)}`)).json();
      expect(made).toMatchObject({ ok: true });
      await page.getByRole('button', { name: 'Log out', exact: true }).click();
      // Log out ends with a full page load to /; going on before it lands races that load (T46).
      await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
      await logIn(page, name);

      for (const path of ['/dashboard', '/', '/admin', '/admin/posts']) {
        await page.goto(path);
        await expectAccountLinks(page, true);
      }

      await page.goto('/admin');
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

      await page.goto('/admin');
      await page.getByRole('button', { name: 'Log out', exact: true }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0);
      await page.goto('/dashboard');
      await expect(page).toHaveURL(/\/login\?next=\/dashboard$/);
    });

    test('a writer keeps Settings and Log out in the workspace and only My posts in the site header, never Staff', async ({ page }) => {
      await signUp(page, `wri${width}`);
      for (const path of ['/dashboard']) {
        await page.goto(path);
        await expectAccountLinks(page, false);
      }
      await page.goto('/');
      const banner = page.getByRole('banner');
      await expect(banner.getByRole('link')).toHaveText(['Plainpost', 'My posts']);
      await expect(banner.getByRole('button')).toHaveCount(0);
    });
  });
}
