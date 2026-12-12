// T56: a screen that fails while drawing shows a plain message in the app's look, never the error or its stack.
import { test, expect } from '@playwright/test';
import { noSideScroll, seriousA11yProblems, signUp, writePost } from './helpers.ts';

for (const width of [375, 1440]) {
  test(`a post that overflows the Markdown renderer shows a plain message at ${width}px`, async ({ page, browser }) => {
    const name = await signUp(page, 'deep');
    const slug = await writePost(page, { title: 'Very deep quote', markdown: '>'.repeat(99_000) });

    const visitor = await browser.newContext({ viewport: { width, height: 900 } });
    const reader = await visitor.newPage();
    const logged: string[] = [];
    reader.on('console', (m) => { if (m.type() === 'error') logged.push(m.text()); });
    await reader.goto(`/@${name}/${slug}`);
    await expect(reader.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeVisible();
    const text = await reader.locator('body').innerText();
    expect(text).not.toContain('Unexpected Application Error');
    expect(text).not.toMatch(/Maximum call stack|at \w+ \(|\.js:\d+/);
    expect(logged.join('\n')).toMatch(/Maximum call stack/); // the detail goes to the console instead

    expect(await noSideScroll(reader)).toBeLessThanOrEqual(0);
    expect(await seriousA11yProblems(reader)).toEqual([]);
    await reader.keyboard.press('Tab');
    await expect(reader.getByRole('link', { name: 'Go to the home page' })).toBeFocused();
    await reader.keyboard.press('Enter');
    await expect(reader.getByRole('heading', { level: 1, name: 'Latest posts' })).toBeVisible();
    await visitor.close();
  });
}
