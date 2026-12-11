import { test, expect, type Page } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp } from './helpers.ts';

const statusLine = (page: Page) => page.locator('.status-line');

for (const width of [375, 1440]) {
  test.describe(`Publishing at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('a new writer sees the empty My posts', async ({ page }) => {
      await signUp(page, `e${width}`);
      await expect(page.getByRole('heading', { name: 'No posts yet' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Write your first post' })).toHaveAttribute('href', '/write/new');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);
    });

    test('publishes, updates and unpublishes from the editor and from My posts', async ({ page }) => {
      await signUp(page, `w${width}`);
      await page.goto('/write/new');
      const publish = page.getByRole('button', { name: 'Publish post' });
      await expect(publish).toBeDisabled();
      await expect(page.getByText('Add a title to publish')).toBeVisible();
      await page.getByLabel('Title').fill('Walking to work');
      await expect(page.getByText('Add some text to publish')).toBeVisible();
      await page.getByLabel('Post text in Markdown').fill('First version.');

      await publish.click();
      await expect(statusLine(page)).toContainText('Published');
      await expect(page.getByRole('button', { name: 'Update post' })).toBeVisible();
      const id = page.url().split('/').pop()!;

      // Changing a published post's link warns before anything is saved.
      await page.getByLabel('Link to the post').fill('walking');
      await expect(page.getByText('Changing the link breaks the old one.')).toBeVisible();
      await page.getByLabel('Link to the post').fill('walking-to-work');
      await expect(page.getByText('Changing the link breaks the old one.')).toBeHidden();

      // A published post can't be updated without text (T29).
      await page.getByLabel('Post text in Markdown').fill('  ');
      await expect(page.getByRole('button', { name: 'Update post' })).toBeDisabled();
      await expect(page.getByText('Add some text to publish')).toBeVisible();

      await page.getByLabel('Post text in Markdown').fill('Second version.');
      await page.getByRole('button', { name: 'Update post' }).click();
      await expect(statusLine(page)).toContainText('Updated');
      const live = (await (await page.request.get(`/api/posts/${id}`)).json()).post;
      expect(live).toMatchObject({ status: 'published', markdown: 'Second version.' });
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);

      await page.getByRole('button', { name: 'Unpublish' }).click();
      await expect(page.getByRole('button', { name: 'Publish post' })).toBeEnabled();
      await expect(statusLine(page)).toContainText('Draft');

      await page.goto('/dashboard');
      await expect(page.locator('.dash-count')).toHaveText('0 published · 1 draft');
      const row = page.getByRole('row', { name: /Walking to work/ });
      await expect(row).toContainText('Draft');
      await row.getByRole('button', { name: 'Publish post Walking to work' }).click();
      await expect(page.locator('.dash-count')).toHaveText('1 published · 0 drafts');
      await expect(row).toContainText('Published');
      await row.getByRole('button', { name: 'Unpublish Walking to work' }).click();
      await expect(page.locator('.dash-count')).toHaveText('0 published · 1 draft');
      const again = (await (await page.request.get(`/api/posts/${id}`)).json()).post;
      expect(again.firstPublishedAt).toBe(live.firstPublishedAt);
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);
    });
  });
}
