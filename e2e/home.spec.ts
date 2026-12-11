import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const widths = [375, 1440];
const schemes = ['light', 'dark'] as const;

for (const width of widths) {
  for (const colorScheme of schemes) {
    test.describe(`Home at ${width}px, ${colorScheme}`, () => {
      test.use({ viewport: { width, height: 900 }, colorScheme });

      test('shows the site frame and the empty Home, with no serious accessibility problems', async ({ page }) => {
        // Other tests publish posts in parallel, so the empty Home is forced rather than assumed.
        await page.route('**/api/feed*', (route) => route.fulfill({ json: { posts: [], page: 1, pageSize: 20, total: 0 } }));
        await page.goto('/');

        const header = page.getByRole('banner');
        await expect(header.getByRole('link', { name: 'Plainpost' })).toBeVisible();
        await expect(header.getByRole('link', { name: 'Log in' })).toBeVisible();
        await expect(header.getByRole('link', { name: 'Sign up' })).toBeVisible();
        await expect(page.getByRole('heading', { level: 1, name: 'Latest posts' })).toBeVisible();
        await expect(page.getByText('No posts yet. Be the first to write one.')).toBeVisible();
        await expect(page.getByRole('contentinfo')).toBeVisible();

        // The theme follows the device setting.
        const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        expect(background).toBe(colorScheme === 'dark' ? 'rgb(25, 25, 25)' : 'rgb(255, 255, 255)');

        // The design fonts are applied, with their fallbacks behind them.
        const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
        expect(font).toContain('IBM Plex Sans');
        expect(await page.evaluate(() => document.fonts.check('14px "IBM Plex Sans"'))).toBe(true);

        // Nothing scrolls sideways.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);

        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      });
    });
  }
}

test('header links are reachable by keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Plainpost' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeFocused();
});

test('the API answers through the app, and unknown API paths get JSON 404', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  const missing = await request.get('/api/nope');
  expect(missing.status()).toBe(404);
  expect(missing.headers()['content-type']).toContain('application/json');
  expect(await missing.json()).toEqual({ error: 'Not found' });
});
