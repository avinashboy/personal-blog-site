// Findings from the whole-app review (T21). Each test is marked test.fail until its fix task lands.
import { expect, test, type Page } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

const PASSWORD = 'correct horse battery'; // the password helpers.signUp uses

async function logInAs(page: Page, name: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My posts' })).toBeVisible();
}

/** Ends this browser's login from a second tab (Log out there), as a password change or the 30-day expiry would. */
async function logOutInAnotherTab(other: Page) {
  await other.goto('/dashboard');
  await other.getByRole('button', { name: 'Log out' }).click();
  await expect(other.getByRole('link', { name: 'Log in' })).toBeVisible();
}

// T43: an open tab keeps the CSRF token of a session that has ended; every change from it gets 403 for good.
test('T43: when the login ends mid-edit, the editor says so, and Retry save works after logging in again in another tab', async ({ page, context }) => {
  const name = await signUp(page, 'stale');
  await page.goto('/write/new');
  await page.getByLabel('Title').fill('Typed before the login ended');
  await page.getByLabel('Post text in Markdown').fill('Words the writer must not lose.');

  const other = await context.newPage();
  await logOutInAnotherTab(other);

  await page.getByRole('button', { name: 'Save draft' }).click();
  // The editor's own message for an ended login, not "Check your connection".
  await expect(page.getByRole('alert')).toContainText('Your login has expired');

  await logInAs(other, name);
  await page.getByRole('button', { name: 'Retry save' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText(/Saved/)).toBeVisible();
  await expect(other.request.get('/api/posts/mine').then((r) => r.json())).resolves.toMatchObject({ total: 1 });
});

test('T43: Log out in a tab whose login already ended elsewhere still logs out', async ({ page, context }) => {
  await signUp(page, 'staleout');
  const other = await context.newPage();
  await logOutInAnotherTab(other);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

// T44: the rail's post dates are --ink-3 on --rail in light mode, 4.19:1 against the 4.5:1 the scan asks for.
test('T44: the editor and Settings at desktop width in light mode have no serious accessibility problems once the rail lists posts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signUp(page, 'railscan');
  await writePost(page, { title: 'A post in the rail', markdown: 'Some text.' });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const path of ['/write/new', '/settings']) {
      await page.goto(path);
      await expect(page.getByRole('link', { name: /A post in the rail/ })).toBeVisible();
      expect(await seriousA11yProblems(page), `${colorScheme} ${path}`).toEqual([]);
    }
    // The open post's row sits on --selected.
    await page.getByRole('link', { name: /A post in the rail/ }).click();
    await expect(page.getByRole('link', { name: /A post in the rail/ })).toHaveAttribute('aria-current', 'page');
    expect(await seriousA11yProblems(page), `${colorScheme} open post`).toEqual([]);
  }
});

// T45: on phones the editor's title and slug fields are 31 px and 28 px tall; docs/design.md asks 44 px for every control.
test('T45: the editor title and slug fields are at least 44 px tall at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signUp(page, 'tapsize');
  await page.goto('/write/new');

  for (const label of ['Title', 'Link to the post']) {
    const box = await page.getByLabel(label, { exact: true }).boundingBox();
    expect(box?.height, label).toBeGreaterThanOrEqual(44);
  }
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});
