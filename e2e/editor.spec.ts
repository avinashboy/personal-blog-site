import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let counter = 0;

async function signUp(page: Page, width: number) {
  const name = `e${width}-${Date.now().toString(36)}-${counter++}`;
  await page.goto('/signup');
  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function seriousA11yProblems(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  return axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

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
  let asked = '';
  page.once('dialog', (d) => {
    asked = d.message();
    void d.dismiss();
  });
  await page.getByRole('link', { name: 'Plainpost' }).click();
  await expect(page).toHaveURL(/\/write\/new$/);
  expect(asked).toBe('Leave without saving? Your changes will be lost.');
  await expect(page.getByLabel('Post text in Markdown')).toHaveValue('Unsaved words');

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved just now')).toBeVisible();
  await page.goto('/write/000000000000000000000000');
  await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
});
