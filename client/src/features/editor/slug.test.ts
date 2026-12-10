import { describe, expect, it } from 'vitest';
import { followsTitle, slugify } from './slug.ts';

describe('editor slug', () => {
  it('makes the same slug as the server', () => {
    expect(slugify('What a Year of Walking -- to Work!')).toBe('what-a-year-of-walking-to-work');
    expect(slugify('Café au lait, 2026')).toBe('cafe-au-lait-2026');
    expect(slugify('a'.repeat(300))).toHaveLength(90);
  });

  it('knows when a slug still follows its title', () => {
    expect(followsTitle('hello-world', 'Hello world')).toBe(true);
    expect(followsTitle('hello-world-2', 'Hello world')).toBe(true);
    expect(followsTitle('untitled-3', '')).toBe(true);
    expect(followsTitle('my-own-link', 'Hello world')).toBe(false);
    expect(followsTitle('hello-world-x', 'Hello world')).toBe(false);
  });
});
