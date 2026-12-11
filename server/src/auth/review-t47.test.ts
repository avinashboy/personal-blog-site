// Findings from the security review of logins, sessions and password reset (T47). Each failing finding is marked it.fails until its fix task lands.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { hashPassword } from './passwords.ts';
import { User } from '../users/model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const mostCommon = (values: number[]) =>
  [...new Set(values)].sort((a, b) => values.filter((v) => v === b).length - values.filter((v) => v === a).length)[0];

describe('T47 security review: logins', () => {
  // high: guesses sent together are all checked; the right one is the only answer that differs (429 among 401s),
  // so an attacker learns the password from one batch, waits out the lock and logs in.
  it.fails('the right password, sent among 19 wrong ones at the same time, gets the same answer as the wrong guesses', async () => {
    await User.create({ username: 'sara', email: 'sara@example.com', passwordHash: await hashPassword('right password') });
    const agents = await Promise.all(Array.from({ length: 20 }, () => browser(app)));
    const res = await Promise.all(agents.map((a, i) =>
      a.post('/api/auth/login', { email: 'sara@example.com', password: i === 19 ? 'right password' : `wrong guess ${i}` })));
    const wrongStatuses = res.slice(0, 19).map((r) => r.status);
    expect(res[19]!.status).toBe(mostCommon(wrongStatuses));
  });

  // medium: one source can try a common password on every account without ever being slowed (password spraying).
  it.fails('one source trying one wrong password on each of 20 accounts is slowed down or refused', async () => {
    const passwordHash = await hashPassword('a strong password');
    await User.insertMany(Array.from({ length: 20 }, (_, i) => ({ username: `writer${i}`, email: `writer${i}@example.com`, passwordHash })));
    const agent = await browser(app);
    const statuses: number[] = [];
    for (let i = 0; i < 20; i++) statuses.push((await agent.post('/api/auth/login', { email: `writer${i}@example.com`, password: 'Password1' })).status);
    expect(statuses).toContain(429);
  });
});
