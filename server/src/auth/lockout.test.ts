import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { User, type UserDoc } from '../users/model.ts';
import { updateLoginCounters } from '../users/repository.ts';
import { clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { failedLoginUpdate, isLocked, WINDOW_MS } from './lockout.ts';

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

async function miss(id: UserDoc['_id'], now: Date) {
  await updateLoginCounters(id, failedLoginUpdate(now));
  return (await User.findById(id).lean<UserDoc>())!;
}

describe('lockout rule', () => {
  it('locks on the 5th miss within 15 minutes, for 15 minutes', async () => {
    const { _id } = await newUser();
    let c = await miss(_id, at(0));
    for (let i = 1; i < 4; i++) c = await miss(_id, at(i * 60_000));
    expect(isLocked(c, at(4 * 60_000))).toBe(false);
    c = await miss(_id, at(4 * 60_000));
    expect(isLocked(c, at(4 * 60_000 + 1))).toBe(true);
    expect(isLocked(c, at(4 * 60_000 + WINDOW_MS + 1))).toBe(false);
  });

  it('starts a new count when the earlier misses are older than 15 minutes', async () => {
    const { _id } = await newUser();
    for (let i = 0; i < 4; i++) await miss(_id, t0);
    const c = await miss(_id, at(WINDOW_MS + 1));
    expect(c.failedLogins).toBe(1);
    expect(isLocked(c, at(WINDOW_MS + 2))).toBe(false);
  });

  it('counts every miss sent at the same time', async () => {
    const { _id } = await newUser();
    await Promise.all(Array.from({ length: 10 }, () => updateLoginCounters(_id, failedLoginUpdate(t0))));
    const c = (await User.findById(_id).lean<UserDoc>())!;
    expect(c.failedLogins).toBe(10);
    expect(isLocked(c, at(1))).toBe(true);
  });
});
