import { test, expect, type Page } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

const API = 'http://localhost:3100';

/** Signs up a writer and makes them an admin, as `npm run make-admin` does, then reloads so the app sees the role. */
async function signUpAdmin(page: Page, prefix: string) {
  const name = await signUp(page, prefix);
  const made = await (await page.request.get(`${API}/e2e/make-admin?email=${encodeURIComponent(`${name}@example.com`)}`)).json();
  expect(made).toMatchObject({ ok: true });
  await page.reload();
  return name;
}

test('a writer and a visitor opening /admin get Not found', async ({ page, browser }) => {
  await signUp(page, 'nosy');
  await expect(page.getByRole('link', { name: 'Staff' })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
  expect((await page.request.get('/api/admin/accounts')).status()).toBe(404);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/admin');
  await expect(visitor.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
  await visitor.context().close();
});

for (const width of [375, 1440]) {
  test.describe(`Staff accounts at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('an admin finds a writer, suspends them so their post is Not found, and unsuspends them', async ({ page, browser }) => {
      const writerContext = await browser.newContext({ viewport: { width, height: 900 } });
      const writer = await writerContext.newPage();
      const name = await signUp(writer, `w${width}`);
      const slug = await writePost(writer, { title: 'A post to suspend', markdown: 'Some text.' });

      await signUpAdmin(page, `boss${width}`);
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0); // My posts, with the Staff link in its toolbar
      await page.getByRole('link', { name: 'Staff' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible();
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);

      const find = page.getByLabel('Find by username or email');
      await find.fill('no-such-account-anywhere');
      await find.press('Enter');
      await expect(page.getByRole('heading', { name: 'No accounts start with “no-such-account-anywhere”' })).toBeVisible();
      await page.getByRole('link', { name: 'Clear search' }).click();
      await expect(find).toHaveValue('');

      await find.fill(name);
      await find.press('Enter');
      const row = page.getByRole('row').filter({ hasText: name });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('1 post');
      await expect(row).toContainText('Active');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);

      await row.getByRole('button', { name: `Suspend account ${name}` }).click();
      const dialog = page.getByRole('dialog', { name: `Suspend ${name}?` });
      await expect(dialog).toBeVisible();
      expect(await seriousA11yProblems(page)).toEqual([]);
      await dialog.getByRole('button', { name: 'Suspend account' }).click();
      await expect(dialog).toBeHidden();
      await expect(row).toContainText('Suspended');

      await writer.goto(`/@${name}/${slug}`);
      await expect(writer.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
      await writer.goto('/dashboard');
      await expect(writer).toHaveURL(/\/login\?next=\/dashboard$/);

      await row.getByRole('button', { name: `Unsuspend account ${name}` }).click();
      await expect(row).toContainText('Active');
      await writer.goto(`/@${name}/${slug}`);
      await expect(writer.getByRole('heading', { level: 1, name: 'A post to suspend' })).toBeVisible();
      await writerContext.close();
    });
  });
}

for (const width of [375, 1440]) {
  test.describe(`Staff posts at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('an admin hides a post so it is Not found and the writer sees the notice, then unhides it', async ({ page, browser }) => {
      const writerContext = await browser.newContext({ viewport: { width, height: 900 } });
      const writer = await writerContext.newPage();
      const name = await signUp(writer, `h${width}`);
      const title = `A post to hide ${width}`;
      const slug = await writePost(writer, { title, markdown: 'Some text.' });

      await signUpAdmin(page, `staff${width}`);
      await page.goto('/admin');
      await page.getByRole('navigation', { name: 'Staff lists' }).getByRole('link', { name: 'Posts' }).click();
      await expect(page).toHaveURL(/\/admin\/posts$/);
      const filter = page.getByLabel('Filter by writer username');
      await filter.fill(name);
      await filter.press('Enter');
      const row = page.getByRole('row').filter({ hasText: title });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('Published');
      expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(page)).toEqual([]);

      await row.getByRole('button', { name: `Hide post ${title}` }).click();
      await expect(row).toContainText('Hidden by staff');
      await expect(row.getByRole('button', { name: `Unhide post ${title}` })).toBeVisible();

      await writer.goto(`/@${name}/${slug}`);
      await expect(writer.getByRole('heading', { level: 1, name: "This page doesn't exist" })).toBeVisible();
      await writer.goto('/dashboard');
      await writer.getByRole('link', { name: `Edit ${title}` }).click();
      await expect(writer.getByRole('status').filter({ hasText: 'Hidden by staff.' }))
        .toContainText("Readers can't see this post. You can still edit, unpublish or delete it.");
      expect(await noSideScroll(writer)).toBeLessThanOrEqual(0);
      expect(await seriousA11yProblems(writer)).toEqual([]);

      await row.getByRole('button', { name: `Unhide post ${title}` }).click();
      await expect(row).toContainText('Published');
      await writer.goto(`/@${name}/${slug}`);
      await expect(writer.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await writerContext.close();
    });
  });
}
