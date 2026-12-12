import { test, expect, type Page } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp as signUpAs } from './helpers.ts';

const signUp = (page: Page, width: number) => signUpAs(page, `e${width}`);

for (const width of [375, 1440]) {
  test.describe(`Editor at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('writes a draft, reloads, sees it in the rail, and keeps the text when a save fails', async ({ page, context }) => {
      await signUp(page, width);
      await page.getByRole('link', { name: 'New post' }).first().click();
      await expect(page).toHaveURL(/\/write\/new$/);

      await page.getByLabel('Title').fill('A walk to work');
      await expect(page.getByLabel('Link to the post')).toHaveValue('a-walk-to-work');
      await page.getByLabel('Post text in Markdown').fill('First line of my **draft**.');
      await expect(page.getByText('27 / 100,000 characters')).toBeVisible();
      await page.getByRole('button', { name: 'Save draft' }).click();
      await expect(page).toHaveURL(/\/write\/[0-9a-f]{24}$/);
      await expect(page.getByText('Saved just now')).toBeVisible();

      await page.reload();
      await expect(page.getByLabel('Title')).toHaveValue('A walk to work');
      await expect(page.getByLabel('Post text in Markdown')).toHaveValue('First line of my **draft**.');
      const rail = page.getByRole('navigation', { name: 'Your posts' });
      if (width < 768) {
        await expect(rail).toBeHidden();
        await page.getByRole('button', { name: 'Posts' }).click();
      }
      const row = rail.getByRole('link', { name: /A walk to work/ });
      await expect(row).toBeVisible();
      await expect(row).toContainText('Draft');
      expect(await seriousA11yProblems(page)).toEqual([]);
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      // A failed save keeps the text and offers a retry.
      await page.getByLabel('Post text in Markdown').fill('Text typed while offline.');
      await context.setOffline(true);
      await page.getByRole('button', { name: 'Save draft' }).click();
      await expect(page.getByRole('alert')).toContainText("Couldn't save. Your text is still here.");
      await expect(page.getByLabel('Post text in Markdown')).toHaveValue('Text typed while offline.');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      await context.setOffline(false);
      await page.getByRole('button', { name: 'Retry save' }).click();
      await expect(page.getByText('Saved just now')).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  });
}

test('asks before leaving with unsaved changes, and shows Not found for a post that is not yours', async ({ page }) => {
  await signUp(page, 1440);
  await page.goto('/write/new');
  await page.getByLabel('Post text in Markdown').fill('Unsaved words');
  // The question opens a moment after the click returns, so wait for it; the address alone proves nothing, as it starts out the same.
  const asked = page.waitForEvent('dialog').then(async (d) => {
    await d.dismiss();
    return d.message();
  });
  await page.getByRole('link', { name: 'Plainpost' }).click();
  expect(await asked).toBe('Leave without saving? Your changes will be lost.');
  await expect(page).toHaveURL(/\/write\/new$/);
  await expect(page.getByLabel('Post text in Markdown')).toHaveValue('Unsaved words');

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved just now')).toBeVisible();
  await page.goto('/write/000000000000000000000000');
  await expect(page.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
});
