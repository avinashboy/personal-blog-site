// Findings from the security review of logins, sessions and password reset (T47).
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { hashPassword } from './passwords.ts';
import { User } from '../users/model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);
afterEach(() => {
  app.set('trust proxy', false);
  vi.useRealTimers();
});

const mostCommon = (values: number[]) =>
  [...new Set(values)].sort((a, b) => values.filter((v) => v === b).length - values.filter((v) => v === a).length)[0];

describe('T47 security review: logins', () => {
  // high (fixed, T63): guesses sent together were all checked; the right one was the only answer that differed (429 among 401s),
  // so an attacker learned the password from one batch, waited out the lock and logged in.
  it('the right password, sent among 19 wrong ones at the same time, gets the same answer as the wrong guesses', async () => {
    await User.create({ username: 'sara', email: 'sara@example.com', passwordHash: await hashPassword('right password') });
    // From 20 addresses, so the per-source limit (T54) does not answer first and this tests the account's own lock.
    app.set('trust proxy', true);
    const agents = await Promise.all(Array.from({ length: 20 }, () => browser(app)));
    const res = await Promise.all(agents.map((a, i) =>
      a.post('/api/auth/login', { email: 'sara@example.com', password: i === 19 ? 'right password' : `wrong guess ${i}` },
        { 'X-CSRF-Token': a.csrfToken, 'X-Forwarded-For': `203.0.113.${i}` })));
    const wrongStatuses = res.slice(0, 19).map((r) => r.status);
    expect(res[19]!.status).toBe(mostCommon(wrongStatuses));
  });

  it('of 40 guesses sent at once from 40 sources only 5 are checked, and the owner still logs in before and after the lock', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = new Date('2026-06-01T10:00:00Z').getTime();
    vi.setSystemTime(start);
    await User.create({ username: 'sara', email: 'sara@example.com', passwordHash: await hashPassword('right password') });
    app.set('trust proxy', true);
    const loginFrom = async (ip: string) => {
      const agent = await browser(app);
      return (password: string) => agent.post('/api/auth/login', { email: 'sara@example.com', password }, { 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': ip });
    };
    const counters = async () => (await User.findOne({ username: 'sara' }).lean())!;

    const mistyped = await loginFrom('198.51.100.2');
    expect((await mistyped('right pasword')).status).toBe(401);
    expect((await mistyped('right password')).status).toBe(200);
    expect(await counters()).toMatchObject({ failedLogins: 0, lockUntil: null });

    const sources = await Promise.all(Array.from({ length: 40 }, (_, i) => loginFrom(`203.0.113.${i}`)));
    const late = await loginFrom('203.0.113.200');
    const wrong = Promise.all(sources.map((login, i) => login(`wrong guess ${i}`)));
    await vi.waitFor(async () => expect((await counters()).lockUntil).not.toBeNull(), { timeout: 10_000 }); // the 5 places are taken
    const right = await late('right password');
    const answers = await wrong;
    expect(answers.filter((r) => r.status === 401)).toHaveLength(5);
    const refused = answers.filter((r) => r.status === 429);
    expect(refused).toHaveLength(35);
    expect([right.status, right.body]).toEqual([429, refused[0]!.body]);

    vi.setSystemTime(start + 15 * 60 * 1000 + 1000);
    expect((await (await loginFrom('198.51.100.3'))('right password')).status).toBe(200);
    expect(await counters()).toMatchObject({ failedLogins: 0, lockUntil: null });
  });

  // medium: one source can try a common password on every account without ever being slowed (password spraying).
  it('one source trying one wrong password on each of 20 accounts is slowed down or refused', async () => {
    const passwordHash = await hashPassword('a strong password');
    await User.insertMany(Array.from({ length: 20 }, (_, i) => ({ username: `writer${i}`, email: `writer${i}@example.com`, passwordHash })));
    const agent = await browser(app);
    const statuses: number[] = [];
    for (let i = 0; i < 20; i++) statuses.push((await agent.post('/api/auth/login', { email: `writer${i}@example.com`, password: 'Password1' })).status);
    expect(statuses).toContain(429);
  });
});
