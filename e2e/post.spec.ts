import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

const wideTable = `| ${Array.from({ length: 12 }, (_, i) => `Column number ${i}`).join(' | ')} |\n|${' --- |'.repeat(12)}\n| ${Array.from({ length: 12 }, () => 'a fairly long cell value').join(' | ')} |`;
const longCode = '```\n' + 'const x = "a very long line of code that goes on and on without any break at all";'.repeat(6) + '\n```';
const markdown = `Opening paragraph.\n\n## A section\n\n${wideTable}\n\n${longCode}\n\nTyped as code: \`<script>window.__ran = true</script>\`\n\n<script>window.__ran = true</script>\n\n<img src=x onerror="window.__ran = true">`;

for (const width of [375, 1440]) {
  test(`a visitor reads a published post at ${width}px, and a draft's address is Not found`, async ({ page, browser }) => {
    const name = await signUp(page, 'reader');
    const slug = await writePost(page, { title: 'A post to read', markdown });
    const draft = await writePost(page, { title: 'Still a draft', markdown: 'Not ready.' }, false);

    // The writer's own draft is not at the public address either.
    await page.goto(`/@${name}/${draft}`);
    await expect(page.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();

    const visitor = await browser.newContext({ viewport: { width, height: 900 } });
    const reader = await visitor.newPage();
    await reader.goto(`/@${name}/${slug}`);
    await expect(reader.getByRole('heading', { level: 1, name: 'A post to read' })).toBeVisible();
    await expect(reader.getByRole('heading', { level: 2, name: 'A section' })).toBeVisible();
    await expect(reader.locator('.prose-byline').getByRole('link', { name })).toHaveAttribute('href', `/@${name}`);
    await expect(reader.locator('.prose-byline time')).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    await expect(reader.getByRole('link', { name: `More from ${name}` })).toBeVisible();
    // A script typed as code shows as text; a raw one is cleaned away. Neither runs.
    await expect(reader.locator('.prose code', { hasText: '<script>window.__ran = true</script>' })).toBeVisible();
    expect(await reader.evaluate(() => (window as unknown as { __ran?: boolean }).__ran)).toBeUndefined();
    expect(await reader.locator('.prose script, .prose img').count()).toBe(0);

    expect(await noSideScroll(reader)).toBeLessThanOrEqual(0);
    expect(await seriousA11yProblems(reader)).toEqual([]);

    await reader.goto(`/@${name}/${draft}`);
    await expect(reader.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
    await reader.getByRole('link', { name: 'Go to the home page' }).click();
    await expect(reader.getByRole('heading', { level: 1, name: 'Latest posts' })).toBeVisible();
    await visitor.close();
  });
}

test('an unknown address shows the Not found page', async ({ page }) => {
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
});
