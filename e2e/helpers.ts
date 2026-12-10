// Shared steps for the browser tests: a fresh account, the side-scroll check and the accessibility scan.
import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let counter = 0;

/** Signs up a brand-new writer and waits for My posts. Returns the username. */
export async function signUp(page: Page, prefix: string) {
  const name = `${prefix}-${Date.now().toString(36)}-${counter++}`;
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
