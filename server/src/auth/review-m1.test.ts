// Findings from the milestone 1 review (T06). Each test is marked it.fails until its fix task lands.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from './service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

async function logIn(body: object) {
  const agent = await browser(app);
  return agent.post('/api/auth/login', body);
}

describe('review M1', () => {
  // T24: the miss counter was read-then-write, so guesses sent at the same time each counted as one miss.
  it('locks the email after 10 wrong passwords sent at the same time', async () => {
    await signUp({ username: 'sara', email: 'sara@example.com', password: 'right password' });
    const guesses = Array.from({ length: 10 }, (_, i) => logIn({ email: 'sara@example.com', password: `guess ${i}` }));
    await Promise.all(guesses);

    const res = await logIn({ email: 'sara@example.com', password: 'right password' });
    expect(res.status).toBe(429);
  });

  // T25: the limit counted characters, bcrypt counts bytes, so the end of a long non-ASCII password was ignored.
  it('refuses a password that differs only after its first 72 bytes', async () => {
    const start = 'é'.repeat(36); // 36 characters, 72 bytes
    expect((await signUp({ username: 'sara', email: 'sara@example.com', password: `${start}aaaa` })).ok).toBe(false);

    const res = await logIn({ email: 'sara@example.com', password: `${start}zzzz` });
    expect(res.status).toBe(401);
  });
});
