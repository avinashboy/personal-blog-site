// T54/T60: one source (the connection's address) is refused past a limit, so it cannot keep another person's account locked.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from './service.ts';
import { User } from '../users/model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  app.set('trust proxy', false);
  await clearDb();
  await signUp({ username: 'sara', email: 'sara@example.com', password: 'right password' });
});
afterEach(() => {
  vi.useRealTimers();
});

const right = { email: 'sara@example.com', password: 'right password' };
const wrong = { email: 'sara@example.com', password: 'wrong password' };
const QUARTER_HOUR_MS = 15 * 60 * 1000;
const START = new Date('2026-06-01T10:00:00Z').getTime();

/** A fresh browser whose requests come from `ip` (the test app trusts X-Forwarded-For only where a test says so). */
async function from(ip: string) {
  const agent = await browser(app);
  const login = async (body: object) => {
    const res = await agent.post('/api/auth/login', body, { 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': ip });
    if (res.body.csrfToken) agent.csrfToken = res.body.csrfToken;
    return res;
  };
  return { login };
}

describe('wrong log ins per source', () => {
  it('one source sending 5 wrong passwords every 15 minutes cannot keep the owner locked out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const stranger = await from('203.0.113.7');
    for (let round = 0; round < 3; round++) {
      vi.setSystemTime(START + round * QUARTER_HOUR_MS);
      for (let i = 0; i < 5; i++) await stranger.login(wrong);
      expect((await User.findOne({ username: 'sara' }).lean())!.lockUntil ?? null).toBeNull();
    }
    const res = await stranger.login(wrong);
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too many wrong passwords. Try again in 15 minutes, or reset your password.');
    app.set('trust proxy', true); // the owner, from another address
    const owner = await from('198.51.100.2');
    expect((await owner.login(right)).status).toBe(200);
  });

  it('a client cannot pick a new source with its own X-Forwarded-For', async () => {
    for (let i = 0; i < 5; i++) await (await from(`203.0.113.${i}`)).login(wrong);
    expect((await (await from('203.0.113.99')).login(wrong)).status).toBe(429);
  });

  it('the account lock still triggers for guesses spread across sources', async () => {
    app.set('trust proxy', true);
    for (let i = 0; i < 5; i++) expect((await (await from(`203.0.113.${i}`)).login(wrong)).status).toBe(401);
    expect((await (await from('198.51.100.2')).login(right)).status).toBe(429);
  });

  it('right passwords do not count toward the source limit', async () => {
    const agent = await from('203.0.113.7');
    for (let i = 0; i < 8; i++) expect((await agent.login(right)).status).toBe(200);
  });
  it('an email with spaces or capitals around it counts as the same email (T54 reopened)', async () => {
    const stranger = await from('203.0.113.7');
    const padded = ['sara@example.com', ' sara@example.com', 'SARA@example.com ', '\tsara@example.com', '  Sara@Example.com  '];
    for (const email of padded.slice(0, 4)) expect((await stranger.login({ ...wrong, email })).status).toBe(401);
    expect((await stranger.login({ ...wrong, email: padded[4] })).status).toBe(429);
    expect((await User.findOne({ username: 'sara' }).lean())!.lockUntil ?? null).toBeNull();
  });

  it('misses on both sides of a window boundary still stay under the account lock (T54 reopened)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const stranger = await from('203.0.113.7');
    vi.setSystemTime(START);
    expect((await stranger.login(right)).status).toBe(200); // a claim that is taken back, so a fixed window would open here
    vi.setSystemTime(START + 14 * 60 * 1000);
    for (let i = 0; i < 4; i++) expect((await stranger.login(wrong)).status).toBe(401);
    vi.setSystemTime(START + 16 * 60 * 1000);
    expect((await stranger.login(wrong)).status).toBe(429);
    expect((await User.findOne({ username: 'sara' }).lean())!.lockUntil ?? null).toBeNull();
  });
  it('the source window outlasts the account lock window, so clock drift cannot reopen the gap (T54 reopened)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const stranger = await from('203.0.113.7');
    vi.setSystemTime(START);
    for (let i = 0; i < 4; i++) expect((await stranger.login(wrong)).status).toBe(401);
    vi.setSystemTime(START + QUARTER_HOUR_MS + 1); // the account's count has started over; the source's has not
    expect((await stranger.login(wrong)).status).toBe(429);
  });
});
