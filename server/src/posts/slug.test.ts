import { describe, expect, it } from 'vitest';
import { freeSlugs, slugify, SUFFIX_MAX } from './slug.ts';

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

describe('freeSlugs', () => {
  it('lists base, then -2, -3... skipping the taken ones', () => {
    const taken = new Set(['post', 'post-2', 'post-4']);
    expect(freeSlugs('post', taken, 3)).toEqual(['post-3', 'post-5', 'post-6']);
    expect(freeSlugs('free', taken, 2)).toEqual(['free', 'free-2']);
  });

  it('stops at the suffix limit', () => {
    const taken = new Set(['post', ...Array.from({ length: SUFFIX_MAX - 1 }, (_, i) => `post-${i + 2}`)]);
    expect(freeSlugs('post', taken, 10)).toEqual([]);
  });
});
