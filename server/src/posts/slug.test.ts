import { describe, expect, it } from 'vitest';
import { slugify, uniqueSlug } from './slug.ts';

describe('slugify', () => {
  it('keeps lowercase letters, numbers and single dashes', () => {
    expect(slugify('What a Year of Walking -- to Work!')).toBe('what-a-year-of-walking-to-work');
    expect(slugify('Café au lait, 2026')).toBe('cafe-au-lait-2026');
    expect(slugify('  ¿¡ !! ')).toBe('');
  });

  it('stays short enough for a suffix', () => {
    expect(slugify('a'.repeat(300)).length).toBe(90);
  });
});

describe('uniqueSlug', () => {
  it('adds -2, -3... until the slug is free', async () => {
    const taken = new Set(['post', 'post-2']);
    expect(await uniqueSlug('post', async (s) => taken.has(s))).toBe('post-3');
    expect(await uniqueSlug('free', async (s) => taken.has(s))).toBe('free');
  });
});
