import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp } from './helpers.ts';

const markdown = `## What changed

Some **bold** text and a [link](https://example.com).

- one
- two

<script>alert('xss')</script>
<img src=x onerror="alert('img')">
[bad](javascript:alert('link'))

![cat](https://example.com/cat.jpg)`;

for (const width of [375, 1440]) {
  test.describe(`Preview at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('renders the Markdown safely as it is typed', async ({ page }) => {
      const dialogs: string[] = [];
      page.on('dialog', (d) => {
        dialogs.push(d.message());
        void d.dismiss();
      });
      const name = await signUp(page, `p${width}`);
      await page.goto('/write/new');
      await page.getByLabel('Title').fill('A safe post');
      await page.getByLabel('Post text in Markdown').fill(markdown);

      const preview = page.locator('section.preview');
      if (width < 768) {
        const write = page.getByRole('button', { name: 'Write' });
        const show = page.getByRole('button', { name: 'Preview' });
        await expect(write).toHaveAttribute('aria-pressed', 'true');
        await expect(preview).toBeHidden();
        await show.click();
        await expect(show).toHaveAttribute('aria-pressed', 'true');
        await expect(write).toHaveAttribute('aria-pressed', 'false');
        await expect(page.getByLabel('Post text in Markdown')).toBeHidden();
      } else {
        await expect(page.getByRole('group', { name: 'View' })).toBeHidden();
      }

      await expect(preview.getByRole('heading', { level: 2, name: 'A safe post' })).toBeVisible();
      await expect(preview.getByText(`${name} · Draft, not published yet`)).toBeVisible();
      await expect(preview.getByRole('heading', { level: 3, name: 'What changed' })).toBeVisible();
      await expect(preview.locator('strong')).toHaveText('bold');
      await expect(preview.locator('li')).toHaveCount(2);
      await expect(preview.getByRole('link', { name: 'link', exact: true })).toHaveAttribute('rel', 'nofollow ugc noopener');
      await expect(preview.getByRole('link', { name: 'cat' })).toHaveAttribute('href', 'https://example.com/cat.jpg');
      await expect(preview.locator('script, img, iframe')).toHaveCount(0);
      await expect(preview.locator('a[href^="javascript"]')).toHaveCount(0);
      expect(dialogs).toEqual([]);
      expect(await seriousA11yProblems(page)).toEqual([]);
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      if (width < 768) {
        await page.getByRole('button', { name: 'Write' }).click();
        await expect(page.getByLabel('Post text in Markdown')).toBeVisible();
        await expect(preview).toBeHidden();
      }
    });
  });
}
