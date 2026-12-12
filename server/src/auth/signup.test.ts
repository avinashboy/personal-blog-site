import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { User } from '../users/model.ts';
import { browser, clearDb, startTestApp, stopTestApp, TEST_ORIGIN } from '../test/setup.ts';
import { MESSAGES } from './validation.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const valid = { username: 'sara-lind', email: 'Sara.Lind@Example.com', password: 'correct horse' };

async function signUp(body: object) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', body);
  if (res.body.csrfToken) agent.csrfToken = res.body.csrfToken;
  return { agent, res };
}

describe('POST /api/auth/signup', () => {
  it('creates a writer account, logs in and keeps the session', async () => {
    const { agent, res } = await signUp(valid);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ username: 'sara-lind', role: 'writer' });
    expect(res.body.csrfToken).toEqual(expect.any(String));

    const me = await agent.get('/api/auth/session');
    expect(me.body.user).toMatchObject({ username: 'sara-lind' });

    const saved = await User.findOne({ username: 'sara-lind' }).lean();
    expect(saved?.email).toBe('sara.lind@example.com');
    expect(saved?.suspended).toBe(false);
  });

  it('stores only a bcrypt hash and never logs the password', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await signUp(valid);
    const saved = await User.findOne({ username: 'sara-lind' }).lean();
    expect(saved?.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify(saved)).not.toContain(valid.password);
    expect(JSON.stringify(log.mock.calls)).not.toContain(valid.password);
    log.mockRestore();
  });

  it.each([
    ['short username', { username: 'ab' }, 'username', MESSAGES.usernameLength],
    ['long username', { username: 'a'.repeat(31) }, 'username', MESSAGES.usernameLength],
    ['capital letters', { username: 'Sara' }, 'username', MESSAGES.usernameChars],
    ['reserved name', { username: 'admin' }, 'username', MESSAGES.usernameReserved],
    ['bad email', { email: 'not-an-email' }, 'email', MESSAGES.email],
    ['7-character password', { password: '1234567' }, 'password', MESSAGES.passwordLength],
    ['73-character password', { password: 'a'.repeat(73) }, 'password', MESSAGES.passwordLength],
    ['wrong type', { password: 12345678 }, 'password', MESSAGES.passwordLength],
    ['40-character password over 72 bytes', { password: 'é'.repeat(36) + 'aaaa' }, 'password', MESSAGES.passwordBytes],
  ])('refuses a %s with its own message and saves nothing', async (_name, change, field, message) => {
    const { res } = await signUp({ ...valid, ...change });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ [field]: message });
    expect(await User.countDocuments()).toBe(0);
  });

  it('accepts the edge lengths: 3 and 30 character usernames, 8 and 72 character passwords', async () => {
    expect((await signUp({ ...valid, username: 'abc', password: 'a'.repeat(8) })).res.status).toBe(201);
    expect((await signUp({ username: 'a'.repeat(30), email: 'b@example.com', password: 'a'.repeat(72) })).res.status).toBe(201);
  });

  it('refuses a taken username and a taken email in any letter case', async () => {
    await signUp(valid);
    const name = await signUp({ ...valid, email: 'other@example.com' });
    expect(name.res.status).toBe(409);
    expect(name.res.body.fields).toEqual({ username: MESSAGES.usernameTaken });

    const mail = await signUp({ ...valid, username: 'someone-else', email: 'SARA.LIND@example.COM' });
    expect(mail.res.status).toBe(409);
    expect(mail.res.body.fields).toEqual({ email: 'This email already has an account. Log in or reset your password.' });
    expect(await User.countDocuments()).toBe(1);
  });

  it('ignores a role or suspended flag sent with the sign-up', async () => {
    const { res } = await signUp({ ...valid, role: 'admin', suspended: true });
    expect(res.status).toBe(201);
    const saved = await User.findOne({ username: 'sara-lind' }).lean();
    expect(saved?.role).toBe('writer');
    expect(saved?.suspended).toBe(false);
  });

  it('refuses a request without a valid CSRF token with 403', async () => {
    const agent = await browser(app);
    const missing = await agent.post('/api/auth/signup', valid, {});
    expect(missing.status).toBe(403);
    const wrong = await agent.post('/api/auth/signup', valid, { 'X-CSRF-Token': 'forged' });
    expect(wrong.status).toBe(403);
    const noSession = await request(app).post('/api/auth/signup').set('X-CSRF-Token', 'forged').send(valid);
    expect(noSession.status).toBe(403);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('session cookie', () => {
  it('is HttpOnly, Secure and SameSite, and lasts 30 days', async () => {
    const res = await (await browser(app)).post('/api/auth/signup', valid); // a visit alone stores no session (T55)
    const cookie = String((res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('plainpost.sid=')));
    expect(cookie).toMatch(/^plainpost\.sid=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const expires = Date.parse(/Expires=([^;]+)/.exec(cookie)?.[1] ?? '');
    expect(expires - Date.now()).toBeGreaterThan(29.9 * 24 * 3600 * 1000);
  });

  it('is never sent over plain HTTP', async () => {
    const agent = await browser(app);
    const res = await request(app).post('/api/auth/signup').send(valid)
      .set({ Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken });
    expect(String(res.headers['set-cookie'] ?? '')).not.toMatch(/plainpost\.sid=/);
  });

  it('a new session id is issued at sign-up', async () => {
    const agent = await browser(app);
    const before = agent.cookie();
    const res = await agent.post('/api/auth/signup', valid);
    expect(res.status).toBe(201);
    expect(agent.cookie()).not.toBe(before);
    expect(res.body.csrfToken).not.toBe(agent.csrfToken);
  });
});

describe('CORS', () => {
  it('lets the app origin send cookies and refuses other sites', async () => {
    const ok = await request(app).options('/api/auth/signup').set('Origin', TEST_ORIGIN).set('Access-Control-Request-Method', 'POST');
    expect(ok.headers['access-control-allow-origin']).toBe(TEST_ORIGIN);
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const evil = await request(app).options('/api/auth/signup').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'POST');
    expect(evil.headers['access-control-allow-origin']).not.toBe('https://evil.example');
    expect(evil.headers['access-control-allow-origin']).not.toBe('*');
  });
});
