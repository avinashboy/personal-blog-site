import { describe, expect, it } from 'vitest';
import { daysLeft } from './dates.ts';

describe('daysLeft (trash countdown, with a fake clock)', () => {
  const deleted = '2026-12-02T10:00:00Z';
  const at = (iso: string) => Date.parse(iso);

  it('is 30 on the day of deletion and counts down a day at a time', () => {
    expect(daysLeft(deleted, 30, at('2026-12-02T10:00:00Z'))).toBe(30);
    expect(daysLeft(deleted, 30, at('2026-12-03T09:59:00Z'))).toBe(30);
    expect(daysLeft(deleted, 30, at('2026-12-03T10:00:00Z'))).toBe(29);
    expect(daysLeft(deleted, 30, at('2026-12-10T10:00:00Z'))).toBe(22);
  });

  it('shows 1 in the last day and never goes below 0', () => {
    expect(daysLeft(deleted, 30, at('2027-01-01T09:00:00Z'))).toBe(1);
    expect(daysLeft(deleted, 30, at('2027-01-01T10:00:00Z'))).toBe(0);
    expect(daysLeft(deleted, 30, at('2027-02-01T00:00:00Z'))).toBe(0);
  });
});
