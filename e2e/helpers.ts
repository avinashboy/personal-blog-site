// Shared steps for the browser tests: a fresh account, the side-scroll check and the accessibility scan.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let counter = 0;

/** A username no other test has, even one started in the same millisecond by another worker. */
export const uniqueName = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${test.info().workerIndex}-${counter++}`;

/** Signs up a brand-new writer and waits for My posts. Returns the username. */
export async function signUp(page: Page, prefix: string) {
  const name = uniqueName(prefix);
  await page.goto('/signup');
  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
  return name;
}

export const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

export async function seriousA11yProblems(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  return axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

/** Saves a post through the API as the logged-in writer on `page`, and publishes it unless told not to. Returns its slug. */
export async function writePost(page: Page, post: { title: string; markdown: string }, publish = true): Promise<string> {
  const csrf = { 'X-CSRF-Token': (await (await page.request.get('/api/auth/session')).json()).csrfToken };
  const saved = await page.request.post('/api/posts', { data: { ...post, slug: '' }, headers: csrf });
  expect(saved.status()).toBe(201);
  const { id, slug } = (await saved.json()).post;
  if (publish) expect((await page.request.post(`/api/posts/${id}/publish`, { headers: csrf })).status()).toBe(200);
  return slug;
}
