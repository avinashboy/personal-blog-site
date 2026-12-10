import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let counter = 0;
const PASSWORD = 'correct horse battery';

async function signUpAndLogOut(page: Page, width: number) {
  const name = `l${width}-${Date.now().toString(36)}-${counter++}`;
  await page.goto('/signup');
  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/$/);
  return `${name}@example.com`;
}

async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const width of [375, 1440]) {
  test.describe(`Log in and out at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('logs out, is sent to log in from a protected link, and returns there', async ({ page }) => {
      const email = await signUpAndLogOut(page, width);
      const banner = page.getByRole('banner');
      await expect(banner.getByRole('link', { name: 'Log in' })).toBeVisible();

      await page.goto('/dashboard');
      await expect(page).toHaveURL(/\/login\?next=\/dashboard$/);
      await expect(page.getByRole('heading', { level: 1, name: 'Log in' })).toBeVisible();
      const axe = await new AxeBuilder({ page }).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      await logIn(page, email, 'not my password');
      await expect(page.getByRole('alert')).toHaveText('Email or password is wrong.');

      await logIn(page, email);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      await page.goto('/');
      await expect(banner.getByRole('link', { name: 'My posts' })).toBeVisible();
      await expect(banner.getByRole('link', { name: 'Log in' })).toHaveCount(0);
    });
  });
}

test('a redirect to another site is ignored after login', async ({ page }) => {
  const email = await signUpAndLogOut(page, 0);
  await page.goto('/login?next=//evil.example');
  await logIn(page, email);
  await expect(page).toHaveURL(/localhost:\d+\/dashboard$/);
});
