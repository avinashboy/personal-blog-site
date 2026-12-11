import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

const PASSWORD = 'correct horse battery';

test('a visitor is sent to /login from Settings', async ({ page }) => {
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/login\?next=\/settings$/);
});

for (const width of [375, 1440]) {
  test.describe(`Settings at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('changes the password, logs out the other browser, and logs in with the new one', async ({ page, browser }) => {
      const name = await signUp(page, `s${width}`);
      const email = `${name}@example.com`;
      const other = await browser.newContext({ viewport: { width, height: 900 } });
      const otherPage = await other.newPage();
      await otherPage.goto('/login');
      await otherPage.getByLabel('Email').fill(email);
      await otherPage.getByLabel('Password', { exact: true }).fill(PASSWORD);
      await otherPage.getByRole('button', { name: 'Log in' }).click();
      await expect(otherPage.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();

      await page.getByRole('link', { name: 'Settings' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
      await expect(page.getByText(email)).toBeVisible();
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);

      await page.getByLabel('Current password').fill('not my password');
      await page.getByLabel('New password').fill('a brand new password');
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.getByText("That's not your current password.")).toBeVisible();
      expect(await seriousA11yProblems(page)).toEqual([]);

      await page.getByLabel('Current password').fill(PASSWORD);
      await page.getByLabel('New password').fill('short');
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.getByText('Use 8 to 72 characters.')).toBeVisible();

      await page.getByLabel('New password').fill('a brand new password');
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.getByRole('status')).toContainText('Password changed.');

      // This browser stays logged in; the other one is logged out.
      await page.goto('/dashboard');
      await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
      await otherPage.goto('/dashboard');
      await expect(otherPage).toHaveURL(/\/login\?next=/);
      await otherPage.getByLabel('Email').fill(email);
      await otherPage.getByLabel('Password', { exact: true }).fill('a brand new password');
      await otherPage.getByRole('button', { name: 'Log in' }).click();
      await expect(otherPage.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
      await other.close();
    });

    test('deletes the account and its posts, and the username can sign up again', async ({ page, browser }) => {
      const name = await signUp(page, `d${width}`);
      const slug = await writePost(page, { title: 'Soon gone', markdown: 'Bye.' });
      await page.goto('/settings');

      await page.getByLabel('Your password').fill('not my password');
      await page.getByRole('button', { name: 'Delete my account' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText(`${name} and its 1 post are deleted now.`);
      expect(await seriousA11yProblems(page)).toEqual([]);
      await dialog.getByRole('button', { name: 'Delete my account' }).click();
      await expect(page.getByText("That's not your current password.")).toBeVisible();

      await page.getByLabel('Your password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Delete my account' }).click();
      await dialog.getByRole('button', { name: 'Delete my account' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Latest posts' })).toBeVisible();

      const visitor = await browser.newContext({ viewport: { width, height: 900 } });
      const reader = await visitor.newPage();
      for (const path of [`/@${name}/${slug}`, `/@${name}`]) {
        await reader.goto(path);
        await expect(reader.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
      }
      await visitor.close();

      await page.goto('/signup');
      await page.getByLabel('Username').fill(name);
      await page.getByLabel('Email').fill(`${name}@example.com`);
      await page.getByLabel('Password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
    });
  });
}
