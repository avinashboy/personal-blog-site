import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { User, type UserDoc } from '../users/model.ts';
import { claimLoginAttempt } from '../users/repository.ts';
import { clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { attemptUpdate, MAX_FAILED_LOGINS, notLockedAt, WINDOW_MS } from './lockout.ts';

const t0 = new Date('2026-01-01T10:00:00Z');
const at = (ms: number) => new Date(t0.getTime() + ms);

beforeAll(async () => {
  await startTestApp(); // not returned: vitest would treat the app function as a teardown
});
afterAll(stopTestApp);
beforeEach(clearDb);

async function newUser() {
  return User.create({ username: 'sara', email: 'sara@example.com', passwordHash: 'x' });
}

/** One attempt that stays a miss. Null when the account is locked. */
const miss = (id: UserDoc['_id'], now: Date) => claimLoginAttempt(id, notLockedAt(now), attemptUpdate(now));

describe('lockout rule', () => {
  it('locks on the 5th miss within 15 minutes, for 15 minutes', async () => {
    const { _id } = await newUser();
    for (let i = 0; i < 5; i++) expect(await miss(_id, at(i * 60_000))).not.toBeNull();
    const lockedAt = 4 * 60_000;
    expect(await miss(_id, at(lockedAt + 1))).toBeNull();
    expect(await miss(_id, at(lockedAt + WINDOW_MS - 1))).toBeNull();
    expect(await miss(_id, at(lockedAt + WINDOW_MS + 1))).not.toBeNull();
  });

  it('starts a new count when the earlier misses are older than 15 minutes', async () => {
    const { _id } = await newUser();
    for (let i = 0; i < 4; i++) await miss(_id, t0);
    const c = await miss(_id, at(WINDOW_MS + 1));
    expect(c!.failedLogins).toBe(1);
    expect(c!.lockUntil).toBeNull();
  });

  it('lets only 5 of many attempts sent at the same time through', async () => {
    const { _id } = await newUser();
    const claims = await Promise.all(Array.from({ length: 40 }, () => miss(_id, t0)));
    expect(claims.filter((c) => c !== null)).toHaveLength(MAX_FAILED_LOGINS);
    expect(await miss(_id, at(1))).toBeNull();
  });
});
