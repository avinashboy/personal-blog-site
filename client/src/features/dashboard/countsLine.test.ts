import { describe, expect, it } from 'vitest';
import { countsLine } from './countsLine.ts';

describe('countsLine', () => {
  it('names each kind, with "hidden by staff" only when there are some', () => {
    expect(countsLine({ published: 3, drafts: 4, hidden: 1 })).toBe('3 published · 4 drafts · 1 hidden by staff');
    expect(countsLine({ published: 0, drafts: 1, hidden: 0 })).toBe('0 published · 1 draft');
    expect(countsLine({ published: 1200, drafts: 0, hidden: 0 })).toBe('1,200 published · 0 drafts');
  });
});
