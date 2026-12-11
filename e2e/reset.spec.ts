import { test, expect, type APIRequestContext } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp } from './helpers.ts';

const API = 'http://localhost:3100';

/** The reset link from the newest email the test API's fake sender got for this address. */
async function resetLink(request: APIRequestContext, to: string): Promise<string> {
  let emails: { text: string }[] = [];
  await expect.poll(async () => {
    emails = await (await request.get(`${API}/e2e/emails?to=${encodeURIComponent(to)}`)).json();
    return emails.length;
  }).toBeGreaterThan(0);
  const url = new URL(emails.at(-1)!.text.match(/http\S+/)![0]);
  return url.pathname + url.search;
}

for (const width of [375, 1440]) {
  test.describe(`Reset password at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('resets a forgotten password, logs in here and logs out the other browser', async ({ page, browser, request }) => {
      const name = await signUp(page, `r${width}`);
      const email = `${name}@example.com`;

      // A second browser, logged out of the first and into this account.
      const other = await browser.newContext({ viewport: { width, height: 900 } });
      const otherPage = await other.newPage();
      await otherPage.goto('/login');
      await otherPage.getByLabel('Email').fill(email);
      await otherPage.getByLabel('Password', { exact: true }).fill('correct horse battery');
      await otherPage.getByRole('button', { name: 'Log in' }).click();
      await expect(otherPage.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();

      await page.context().clearCookies();
      await page.goto('/login');
      await page.getByRole('link', { name: 'Forgot password?' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible();
      expect(await seriousA11yProblems(page)).toEqual([]);
      await page.getByLabel('Email').fill(email);
      await page.getByRole('button', { name: 'Send reset link' }).click();
      await expect(page.getByRole('status')).toHaveText("If an account uses that email, we've sent a reset link. It works once and expires in 1 hour.");
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      const link = await resetLink(request, email);
      await page.goto(link);
      await expect(page.getByRole('heading', { level: 1, name: 'Set a new password' })).toBeVisible();
      expect(await seriousA11yProblems(page)).toEqual([]);
      await page.getByLabel('New password').fill('short');
      await page.getByRole('button', { name: 'Set new password' }).click();
      await expect(page.getByText('Use 8 to 72 characters.')).toBeVisible();
      await page.getByLabel('New password').fill('a brand new password');
      await page.getByRole('button', { name: 'Set new password' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();

      // The other browser's session has ended.
      await otherPage.goto('/dashboard');
      await expect(otherPage).toHaveURL(/\/login\?next=/);
      await other.close();

      // The link works once.
      await page.goto(link);
      await page.getByLabel('New password').fill('yet another password');
      await page.getByRole('button', { name: 'Set new password' }).click();
      await expect(page.getByRole('alert')).toContainText('This link has expired');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);
      await page.getByRole('link', { name: 'Send a new link' }).click();
      await expect(page).toHaveURL(/\/forgot-password$/);
    });

    test('shows the same notice for an email with no account', async ({ page }) => {
      await page.goto('/forgot-password');
      await page.getByLabel('Email').fill(`nobody-${Date.now()}@example.com`);
      await page.getByRole('button', { name: 'Send reset link' }).click();
      await expect(page.getByRole('status')).toHaveText("If an account uses that email, we've sent a reset link. It works once and expires in 1 hour.");
    });
  });
}
