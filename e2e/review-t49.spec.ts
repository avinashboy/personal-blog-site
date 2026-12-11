// Security review of hostile input (T49) in a real browser: HTML titles on every screen, and login ?next= values.
import { test, expect, type Page } from '@playwright/test';
import { signUp, writePost } from './helpers.ts';

const API = 'http://localhost:3100';
const TITLE = '<img src=x onerror="window.__ran=1"><script>window.__ran=1</script> & "quoted"';
const ran = (page: Page) => page.evaluate(() => (window as unknown as { __ran?: number }).__ran);

test('a title full of HTML shows as plain text on every screen and nothing runs', async ({ page, browser }) => {
  const name = await signUp(page, 'xss');
  const slug = await writePost(page, { title: TITLE, markdown: 'Body text.' });
  await writePost(page, { title: TITLE, markdown: 'Draft body.' }, false);

  for (const path of ['/dashboard', '/write/new']) {
    await page.goto(path);
    await expect(page.getByText(TITLE).first()).toBeVisible();
    expect(await ran(page)).toBeUndefined();
  }

  const reader = await (await browser.newContext()).newPage();
  for (const path of ['/', `/@${name}`, `/@${name}/${slug}`]) {
    await reader.goto(path);
    await expect(reader.getByText(TITLE).first()).toBeVisible();
    expect(await reader.locator('main img, main script').count()).toBe(0);
    expect(await ran(reader)).toBeUndefined();
  }
  await reader.context().close();

  const staff = await (await browser.newContext()).newPage();
  const boss = await signUp(staff, 'boss');
  expect(await (await staff.request.get(`${API}/e2e/make-admin?email=${encodeURIComponent(`${boss}@example.com`)}`)).json()).toMatchObject({ ok: true });
  await staff.goto('/admin/posts');
  await expect(staff.getByText(TITLE).first()).toBeVisible();
  expect(await ran(staff)).toBeUndefined();
  await staff.context().close();
});

test('login ?next= never leaves the site, however it is written', async ({ page }) => {
  const name = await signUp(page, 'nxt');
  for (const next of ['%2F%2Fevil.example', '%2F%5Cevil.example', '/%09/evil.example', 'javascript:window.__ran=1', '%6A%61vascript:window.__ran=1', 'https:%2F%2Fevil.example', '%2F%2F%2Fevil.example']) {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto(`/login?next=${next}`);
    await page.getByLabel('Email').fill(`${name}@example.com`);
    await page.getByLabel('Password').fill('correct horse battery');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page, next).toHaveURL(/localhost:\d+\/dashboard$/);
    expect(await ran(page)).toBeUndefined();
  }
});
