import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

for (const width of [375, 1440]) {
  test.describe(`Trash at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('trashes a published post, which leaves its public page, then restores it as a draft', async ({ page }) => {
      const name = await signUp(page, `t${width}`);
      await expect(page.getByRole('link', { name: 'Trash' })).toBeVisible();
      await page.getByRole('link', { name: 'Trash' }).click();
      await expect(page.getByRole('heading', { name: 'The trash is empty' })).toBeVisible();
      expect(await seriousA11yProblems(page)).toEqual([]);

      const slug = await writePost(page, { title: 'Going away', markdown: 'Soon gone.' });
      await page.goto('/dashboard');
      const trashButton = page.getByRole('button', { name: 'Move to trash Going away' });

      // Cancelling the question changes nothing.
      await trashButton.click();
      const dialog = page.getByRole('dialog', { name: 'Move to trash?' });
      await expect(dialog).toContainText('‘Going away’ will leave your blog and go to the trash.');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('cell', { name: 'Going away', exact: true })).toBeVisible();
      await page.goto(`/@${name}/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Going away' })).toBeVisible();

      // Escape cancels too; then confirm.
      await page.goto('/dashboard');
      await trashButton.click();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await trashButton.click();
      await dialog.getByRole('button', { name: 'Move to trash' }).click();
      await expect(page.getByRole('heading', { name: 'No posts yet' })).toBeVisible();

      await page.goto(`/@${name}/${slug}`);
      await expect(page.getByRole('heading', { name: "This page doesn't exist" })).toBeVisible();
      await page.goto(`/@${name}`);
      await expect(page.getByText('Going away')).toHaveCount(0);

      await page.goto('/dashboard/trash');
      await expect(page.getByText('Posts in the trash are deleted for good after 30 days. Restored posts come back as drafts.')).toBeVisible();
      await expect(page.getByRole('cell', { name: /Deleted \w{3} \d+ · 30 days left/ })).toBeVisible();
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);

      await page.getByRole('button', { name: 'Restore Going away' }).click();
      await expect(page.getByRole('heading', { name: 'The trash is empty' })).toBeVisible();
      await page.getByRole('link', { name: 'Posts' }).click();
      const row = page.getByRole('row', { name: /Going away/ });
      await expect(row).toContainText('Draft');
      await page.goto(`/@${name}/${slug}`);
      await expect(page.getByRole('heading', { name: "This page doesn't exist" })).toBeVisible();
    });

    test('moves a post to the trash from the editor', async ({ page }) => {
      await signUp(page, `te${width}`);
      await writePost(page, { title: 'From the editor', markdown: 'Text.' }, false);
      await page.goto('/dashboard');
      await page.getByRole('link', { name: 'Edit From the editor' }).click();
      await page.getByRole('button', { name: 'Move to trash' }).click();
      const dialog = page.getByRole('dialog', { name: 'Move to trash?' });
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      await dialog.getByRole('button', { name: 'Move to trash' }).click();
      await expect(page.getByRole('heading', { name: 'No posts yet' })).toBeVisible();
      await page.goto('/dashboard/trash');
      await expect(page.getByRole('cell', { name: 'From the editor', exact: true })).toBeVisible();
    });
  });
}
