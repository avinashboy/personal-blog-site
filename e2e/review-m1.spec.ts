// Findings from the milestone 1 review (T06). Each test is marked test.fail until its fix task lands.
import { test, expect } from '@playwright/test';

// T26: when the session check fails, the app treats the writer as logged out and shows no error.
test.fail('a failed session check shows an error instead of sending the writer to log in', async ({ page }) => {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Something went wrong. Please try again."}' }));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});
