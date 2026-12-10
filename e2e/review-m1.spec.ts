// Findings from the milestone 1 review (T06), kept as regression tests now that their fixes have landed.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const FAILED = { status: 500, contentType: 'application/json', body: '{"error":"Something went wrong. Please try again."}' };

// T26: when the session check failed, the app treated the writer as logged out and showed no error.
test('a failed session check shows an error instead of sending the writer to log in', async ({ page }) => {
  await page.route('**/api/auth/session', (route) => route.fulfill(FAILED));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('the session check shows the skeleton while loading, and Try again asks again', async ({ page }) => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route('**/api/auth/session', async (route) => {
    calls += 1;
    if (calls === 1) return route.fulfill(FAILED);
    await held;
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"user":null,"csrfToken":"t"}' });
  });
  await page.goto('/dashboard');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText("Couldn't reach Plainpost.");
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.skeleton').first()).toBeVisible();
  release();
  await expect(page).toHaveURL(/\/login\?next=\/dashboard$/);
});
