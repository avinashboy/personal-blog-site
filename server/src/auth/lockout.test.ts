import { describe, expect, it } from 'vitest';
import { afterFailedLogin, CLEARED, isLocked, WINDOW_MS } from './lockout.ts';

const t0 = new Date('2026-01-01T10:00:00Z');
const at = (ms: number) => new Date(t0.getTime() + ms);

describe('lockout rule', () => {
  it('locks on the 5th miss within 15 minutes, for 15 minutes', () => {
    let c = CLEARED;
    for (let i = 0; i < 4; i++) c = afterFailedLogin(c, at(i * 60_000));
    expect(isLocked(c, at(4 * 60_000))).toBe(false);
    c = afterFailedLogin(c, at(4 * 60_000));
    expect(isLocked(c, at(4 * 60_000 + 1))).toBe(true);
    expect(isLocked(c, at(4 * 60_000 + WINDOW_MS + 1))).toBe(false);
  });

  it('starts a new count when the earlier misses are older than 15 minutes', () => {
    let c = CLEARED;
    for (let i = 0; i < 4; i++) c = afterFailedLogin(c, t0);
    c = afterFailedLogin(c, at(WINDOW_MS + 1));
    expect(c.failedLogins).toBe(1);
    expect(isLocked(c, at(WINDOW_MS + 2))).toBe(false);
  });
});
