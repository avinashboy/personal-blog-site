import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let counter = 0;
const unique = (width: number) => `w${width}-${Date.now().toString(36)}-${counter++}`;

async function fillSignup(page: Page, username: string, email: string, password = 'correct horse battery') {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

async function expectNoSeriousA11yProblems(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

for (const width of [375, 1440]) {
  test.describe(`Sign up at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('a visitor signs up and lands on My posts; a taken username shows its field error', async ({ page, browser }) => {
      const name = unique(width);
      await page.goto('/');
      await page.getByRole('banner').getByRole('link', { name: 'Sign up' }).click();
      await expect(page).toHaveURL(/\/signup$/);
      await expect(page.getByRole('heading', { level: 1, name: 'Sign up' })).toBeVisible();
      await expectNoSeriousA11yProblems(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      await fillSignup(page, name, `${name}@example.com`);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
      await expect(page.getByText('No posts yet')).toBeVisible();
      const cookie = (await page.context().cookies()).find((c) => c.name === 'plainpost.sid');
      expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expectNoSeriousA11yProblems(page);

      // Another visitor, in a fresh browser, tries the same username.
      const other = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
      await other.goto('/signup');
      await fillSignup(other, name, `other-${name}@example.com`);
      const username = other.getByLabel('Username');
      await expect(other.getByText('This username is taken')).toBeVisible();
      await expect(username).toHaveAttribute('aria-invalid', 'true');
      await expect(username).toBeFocused();
      await expect(other).toHaveURL(/\/signup$/);
      await expectNoSeriousA11yProblems(other);
      await other.context().close();
    });
  });
}

test('the sign-up form works by keyboard alone and shows each bad field', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Username').focus();
  await page.keyboard.type('Bad Name');
  await page.keyboard.press('Tab');
  await page.keyboard.type('nope');
  await page.keyboard.press('Tab');
  await page.keyboard.type('short');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Use only lowercase letters, numbers, - and _.')).toBeVisible();
  await expect(page.getByText('Enter an email address like name@example.com.')).toBeVisible();
  await expect(page.getByText('Use 8 to 72 characters.')).toBeVisible();
});
