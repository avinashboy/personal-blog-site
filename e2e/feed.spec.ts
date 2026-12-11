import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

// One at a time: each width publishes 21 posts, which would push the other's newest post off Home's first page.
test.describe.configure({ mode: 'default' });

for (const width of [375, 1440]) {
  test(`a visitor pages through Home and a writer page at ${width}px`, async ({ page, browser }) => {
    test.setTimeout(90_000);
    const name = await signUp(page, 'feed');
    for (let n = 1; n <= 21; n++) await writePost(page, { title: `Post ${n} at ${width}`, markdown: `Text of post ${n}.` });
    await writePost(page, { title: `Draft at ${width}`, markdown: 'Not ready.' }, false);

    const visitor = await browser.newContext({ viewport: { width, height: 900 } });
    const reader = await visitor.newPage();

    // Home: newest first, 20 a page, with Older posts.
    await reader.goto('/');
    const feed = reader.locator('.feed-item');
    await expect(feed).toHaveCount(20);
    await expect(reader.getByRole('link', { name: `Post 21 at ${width}`, exact: true })).toBeVisible();
    await expect(reader.getByRole('link', { name: `Draft at ${width}` })).toHaveCount(0);
    expect(await noSideScroll(reader)).toBeLessThanOrEqual(0);
    expect(await seriousA11yProblems(reader)).toEqual([]);
    await reader.getByRole('link', { name: 'Older posts' }).click();
    await expect(reader).toHaveURL(/\/\?page=2$/);
    await expect(reader.getByRole('link', { name: 'Newer posts' })).toBeVisible();

    // The writer page, opened from a post's writer link.
    await reader.goto('/');
    await reader.locator('.feed-item', { hasText: `Post 21 at ${width}` }).getByRole('link', { name }).click();
    await expect(reader).toHaveURL(new RegExp(`/@${name}$`));
    await expect(reader.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(feed).toHaveCount(20);
    await expect(feed.first()).toContainText(`Post 21 at ${width}`);
    expect(await noSideScroll(reader)).toBeLessThanOrEqual(0);
    expect(await seriousA11yProblems(reader)).toEqual([]);
    await reader.getByRole('link', { name: 'Older posts' }).click();
    await expect(feed).toHaveCount(1);
    await expect(feed.first()).toContainText(`Post 1 at ${width}`);

    // An unknown writer is Not found.
    await reader.goto(`/@${name}-nobody`);
    await expect(reader.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
    await visitor.close();
  });
}

test('a writer with no published posts has an empty page', async ({ page }) => {
  const name = await signUp(page, 'nofeed');
  await page.goto(`/@${name}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText(`${name} hasn't published anything yet.`)).toBeVisible();
});

test('when posts fail to load, Home says so and Try again loads them', async ({ page }) => {
  let fail = true;
  await page.route('**/api/feed*', (route) => (fail ? route.fulfill({ status: 500, json: { error: 'Something went wrong' } }) : route.fallback()));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText("Couldn't load posts");
  expect(await seriousA11yProblems(page)).toEqual([]);
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Latest posts' })).toBeVisible();
});

test('the writer page shows the loading state while posts load', async ({ page }) => {
  const name = await signUp(page, 'slow');
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/writers/*', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto(`/@${name}`);
  await expect(page.getByRole('status', { name: 'Loading posts' })).toBeVisible();
  release();
  await expect(page.getByText(`${name} hasn't published anything yet.`)).toBeVisible();
});
