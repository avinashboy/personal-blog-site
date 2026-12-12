import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { User } from '../users/model.ts';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { authRouter } from './routes.ts';
import { sessionMiddleware } from './session.ts';
import { csrfProtection } from './csrf.ts';
import { requireUser } from './requireUser.ts';
import { signUp } from './service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  await clearDb();
  await signUp({ username: 'sara', email: 'sara@example.com', password: 'right password' });
});
afterEach(() => {
  vi.useRealTimers();
});

const right = { email: 'Sara@Example.com', password: 'right password' };
const wrong = { email: 'sara@example.com', password: 'wrong password' };

async function logIn(body: object) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/login', body);
  if (res.body.csrfToken) agent.csrfToken = res.body.csrfToken;
  return { agent, res };
}

describe('POST /api/auth/login', () => {
  it('logs in with the right details, case-insensitive email, and issues a new session', async () => {
    const agent = await browser(app);
    const before = agent.cookie();
    const res = await agent.post('/api/auth/login', right);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'sara', role: 'writer' });
    expect(agent.cookie()).not.toBe(before);
    expect((await agent.get('/api/auth/session')).body.user).toMatchObject({ username: 'sara' });
  });

  it('gives the same message and status for a wrong email and a wrong password', async () => {
    const badPassword = (await logIn(wrong)).res;
    const badEmail = (await logIn({ email: 'nobody@example.com', password: 'right password' })).res;
    expect(badPassword.status).toBe(401);
    expect(badEmail.status).toBe(401);
    expect(badPassword.body.error).toBe('Email or password is wrong.');
    expect(badEmail.body).toEqual(badPassword.body);
  });

  it('refuses malformed input as wrong details without saving a session user', async () => {
    const { agent, res } = await logIn({ email: ['x'], password: 5 });
    expect(res.status).toBe(401);
    expect((await agent.get('/api/auth/session')).body.user).toBeNull();
  });

  it('locks the email after 5 wrong passwords within 15 minutes, and unlocks 15 minutes later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'));
    app.set('trust proxy', true); // guesses from 5 addresses, so the per-source limit (T54) does not stop them first
    for (let i = 0; i < 5; i++) {
      const agent = await browser(app);
      const res = await agent.post('/api/auth/login', wrong, { 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': `203.0.113.${i}` });
      expect(res.status).toBe(401);
    }
    app.set('trust proxy', false);

    const sixth = (await logIn(right)).res;
    expect(sixth.status).toBe(429);
    expect(sixth.body.error).toBe('Too many wrong passwords. Try again in 15 minutes, or reset your password.');

    vi.setSystemTime(new Date('2026-06-01T10:14:00Z'));
    expect((await logIn(right)).res.status).toBe(429);

    vi.setSystemTime(new Date('2026-06-01T10:15:01Z'));
    expect((await logIn(right)).res.status).toBe(200);
    const saved = await User.findOne({ username: 'sara' }).lean();
    expect(saved).toMatchObject({ failedLogins: 0, lockUntil: null });
  });

  it('a suspended account with the right password gets the suspended message and no session', async () => {
    await User.updateOne({ username: 'sara' }, { suspended: true });
    const { agent, res } = await logIn(right);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('This account is suspended.');
    expect((await agent.get('/api/auth/session')).body.user).toBeNull();
  });

  it('requires the CSRF token', async () => {
    const agent = await browser(app);
    const res = await agent.post('/api/auth/login', right, {});
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('csrf'); // lets the client fetch the current token and try once more (T43)
  });
});

describe('POST /api/auth/logout', () => {
  it('ends the session on the server, so the old cookie no longer works', async () => {
    const { agent } = await logIn(right);
    const oldCookie = agent.cookie();
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(204);

    const reused = await request(app).get('/api/auth/session').set({ 'X-Forwarded-Proto': 'https', Cookie: oldCookie });
    expect(reused.body.user).toBeNull();
  });
});

describe('requireUser', () => {
  async function guarded() {
    const g = express();
    g.use(express.json(), await sessionMiddleware('test-session-secret-at-least-32-chars-long'), csrfProtection);
    g.use('/api', authRouter());
    g.get('/api/private', requireUser, (req, res) => {
      res.json({ username: req.user?.username });
    });
    return g as unknown as typeof app;
  }

  it('refuses a visitor and lets a logged-in writer through', async () => {
    const g = await guarded();
    const visitor = await browser(g);
    expect((await visitor.get('/api/private')).status).toBe(401);

    const writer = await browser(g);
    await writer.post('/api/auth/login', right);
    expect((await writer.get('/api/private')).body).toEqual({ username: 'sara' });
  });

  it('refuses a session whose account has since been suspended', async () => {
    const g = await guarded();
    const writer = await browser(g);
    await writer.post('/api/auth/login', right);
    await User.updateOne({ username: 'sara' }, { suspended: true });
    expect((await writer.get('/api/private')).status).toBe(401);
  });
});
