import { describe, expect, it } from 'vitest';
import { shortDate, timeAgo } from './dates.ts';

describe('dates (Store times in UTC)', () => {
  it('shows one stored UTC moment in each reader’s own time zone', () => {
    // Saved at 23:30 on Dec 10 in New York, which is the same moment as Dec 11 in Tokyo.
    const saved = new Date('2026-12-10T23:30:00-05:00').toISOString();
    expect(saved).toBe('2026-12-11T04:30:00.000Z');
    expect(shortDate(saved, 'America/New_York')).toBe('Dec 10');
    expect(shortDate(saved, 'Asia/Tokyo')).toBe('Dec 11');
    const time = (tz: string) => new Intl.DateTimeFormat('en', { timeZone: tz, timeStyle: 'short', hour12: false }).format(new Date(saved));
    expect(time('America/New_York')).toBe('23:30');
    expect(time('Asia/Tokyo')).toBe('13:30');
  });

  it('says how long ago something was saved', () => {
    const now = Date.parse('2026-12-11T12:00:00Z');
    expect(timeAgo('2026-12-11T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-12-11T11:58:00Z', now)).toBe('2 min ago');
    expect(timeAgo('2026-12-11T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-01T09:00:00Z', now, 'UTC')).toBe('Dec 1');
  });
});
