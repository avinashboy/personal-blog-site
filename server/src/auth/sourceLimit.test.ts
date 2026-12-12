// T54/T60: one source (the connection's address) is refused past a limit, so it cannot keep another person's account locked.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from './service.ts';
import { User } from '../users/model.ts';
import { logger } from '../lib/logger.ts';
import { SOURCE_LIMITS, sourceAddress, warnIfNoTrustedProxy } from './sourceLimits.ts';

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
  vi.restoreAllMocks();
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

describe('all log ins, sign ups and reset requests per source (T60)', () => {
  const post = async (ip: string, path: string, body: object) => {
    const agent = await browser(app);
    return agent.post(path, body, { 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': ip });
  };
  const signupBody = (i: number) => ({ username: `writer${i}`, email: `writer${i}@example.com`, password: 'a strong password' });

  it('one source past the sign up limit gets 429 with a plain message, and nothing is saved', async () => {
    for (let i = 0; i < SOURCE_LIMITS.signups.max; i++) expect((await post('203.0.113.7', '/api/auth/signup', signupBody(i))).status).toBe(201);
    const res = await post('203.0.113.7', '/api/auth/signup', signupBody(99));
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too many attempts from your connection. Try again in an hour.');
    expect(await User.exists({ username: 'writer99' })).toBeNull();
    app.set('trust proxy', true); // a fresh source still signs up
    expect((await post('198.51.100.2', '/api/auth/signup', signupBody(99))).status).toBe(201);
  });

  it('a faked X-Forwarded-For does not reset the sign up count', async () => {
    for (let i = 0; i < SOURCE_LIMITS.signups.max; i++) await post(`203.0.113.${i}`, '/api/auth/signup', signupBody(i));
    expect((await post('203.0.113.99', '/api/auth/signup', signupBody(99))).status).toBe(429);
  });

  it('one source past the reset request limit gets 429; a fresh source still asks for a link', async () => {
    const forgot = (ip: string) => post(ip, '/api/auth/forgot-password', { email: 'sara@example.com' });
    for (let i = 0; i < SOURCE_LIMITS.forgotPasswords.max; i++) expect((await forgot('203.0.113.7')).status).toBe(202);
    const res = await forgot('203.0.113.7');
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too many attempts from your connection. Try again in an hour.');
    app.set('trust proxy', true);
    expect((await forgot('198.51.100.2')).status).toBe(202);
  });

  it('wrong log ins on many accounts from one source are refused, logged without the email or password', async () => {
    const warn = vi.spyOn(logger, 'warn');
    const statuses: number[] = [];
    for (let i = 0; i <= SOURCE_LIMITS.logins.max; i++) {
      statuses.push((await post('203.0.113.7', '/api/auth/login', { email: `writer${i}@example.com`, password: 'Password1' })).status);
    }
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.slice(0, -1).every((s) => s === 401)).toBe(true);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toMatch(/Source past its limit/);
    expect(logged).not.toMatch(/writer\d+@example\.com|Password1/);
    app.set('trust proxy', true);
    expect((await post('198.51.100.2', '/api/auth/login', right)).status).toBe(200);
  });

  it.each(['one after another', 'at the same time'])('log ins to your own account between wrong guesses on others, %s, give no extra guesses', async (order) => {
    const source = await from('203.0.113.7'); // sara is the attacker's own account here
    const guess = (i: number) => () => source.login({ email: `writer${i}@example.com`, password: 'Password1' });
    const ownLogin = () => source.login(right);
    const attempts = Array.from({ length: SOURCE_LIMITS.logins.max * 2 }, (_, i) => [ownLogin, guess(i)]).flat();
    const statuses: { own: boolean; status: number }[] = [];
    const run = async (attempt: () => ReturnType<typeof ownLogin>) => statuses.push({ own: attempt === ownLogin, status: (await attempt()).status });
    if (order === 'at the same time') await Promise.all(attempts.map(run));
    else for (const attempt of attempts) await run(attempt);

    const guesses = statuses.filter((s) => !s.own).map((s) => s.status);
    const checked = guesses.filter((s) => s === 401).length;
    expect(guesses.filter((s) => s !== 401).every((s) => s === 429)).toBe(true);
    expect(statuses.some((s) => s.own && s.status === 200)).toBe(true);
    // Sent together, own log ins still being checked hold places too, so fewer guesses may fit; never more.
    if (order === 'at the same time') expect(checked).toBeLessThanOrEqual(SOURCE_LIMITS.logins.max);
    else expect(checked).toBe(SOURCE_LIMITS.logins.max);
  });
});

describe('the source address (T60 review)', () => {
  it.each([
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['::FFFF:203.0.113.7', '203.0.113.7'],
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:DB8:1:2::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    [undefined, 'unknown'],
  ])('%s counts as %s', (ip, expected) => {
    expect(sourceAddress(ip)).toBe(expected);
  });

  it('two addresses in one IPv6 /64 share a count', async () => {
    app.set('trust proxy', true);
    const signup = async (ip: string, i: number) => {
      const agent = await browser(app);
      return agent.post('/api/auth/signup', { username: `v6writer${i}`, email: `v6writer${i}@example.com`, password: 'a strong password' },
        { 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': ip });
    };
    for (let i = 0; i < SOURCE_LIMITS.signups.max; i++) expect((await signup(`2001:db8:1:2::${i + 1}`, i)).status).toBe(201);
    expect((await signup('2001:db8:1:2:ffff:ffff:ffff:ffff', 99)).status).toBe(429);
    expect((await signup('2001:db8:1:3::1', 98)).status).toBe(201); // the next /64 is another source
  });
});

describe('the startup warning about trust proxy (T60 review)', () => {
  it('warns in production when trust proxy is off, and not in development or once it is set', () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    expect(warnIfNoTrustedProxy(app, 'production')).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/trust proxy is off in production/));
    expect(warnIfNoTrustedProxy(app, 'development')).toBe(false);
    app.set('trust proxy', 1);
    expect(warnIfNoTrustedProxy(app, 'production')).toBe(false);
  });
});
