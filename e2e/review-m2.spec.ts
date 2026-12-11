// Findings from the milestone 2 review (T12). Each test is marked test.fail until its fix task lands.
import { expect, test } from '@playwright/test';
import { noSideScroll, signUp, writePost } from './helpers.ts';

// A long link with no spaces, as writers paste them.
const LONG = 'https://example.com/a/very/long/address/without/any/spaces/that/a/writer/pasted/into/the/post/' + 'x'.repeat(60);
// Over 200 characters of ordinary words first, so the long link stays out of the excerpt and Home (shared by every test) is untouched.
const INTRO = 'Some ordinary words before the link. '.repeat(7);

// T32: a long unbroken word widens the page past the phone screen (the same happens to titles and excerpts on Home and writer pages).
test("a long unbroken word in a post's text does not make the post page scroll sideways at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const name = await signUp(page, 'longword');
  const slug = await writePost(page, { title: 'A post with a long link', markdown: `${INTRO}\n\n${LONG}` });

  await page.goto(`/@${name}/${slug}`);
  await expect(page.getByText(LONG)).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

// T32: long titles and excerpts on Home and the writer page. The lists are stubbed, so no such post lands on the shared Home.
test('a long unbroken title and excerpt do not make Home or a writer page scroll sideways at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const post = { title: LONG, slug: 'long', excerpt: `${LONG} ${LONG}`, firstPublishedAt: new Date().toISOString(), username: 'longwriter' };
  const list = { posts: [post], page: 1, pageSize: 20, total: 1 };
  await page.route('**/api/feed*', (route) => route.fulfill({ json: list }));
  await page.route('**/api/writers/longwriter?*', (route) => route.fulfill({ json: { username: 'longwriter', ...list } }));
  await page.route('**/api/writers/longwriter', (route) => route.fulfill({ json: { username: 'longwriter', ...list } }));

  for (const path of ['/', '/@longwriter']) {
    await page.goto(path);
    await expect(page.getByRole('link', { name: LONG })).toBeVisible();
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  }
});
