// T67: the review's open findings about Change password, each marked as an expected failure until it is fixed.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from './test/setup.ts';
import { signUp } from './auth/service.ts';

// Runs once, after the next password has been hashed and before the request that asked for it goes on.
const meanwhile = vi.hoisted(() => ({ run: null as null | (() => Promise<void>) }));
vi.mock('./auth/passwords.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./auth/passwords.ts')>();
  return {
    ...real,
    hashPassword: async (plain: string) => {
      const hash = await real.hashPassword(plain);
      const run = meanwhile.run;
      meanwhile.run = null;
      await run?.();
      return hash;
    },
  };
});

const EMAIL = 'sara@example.com';
const OLD = 'old password';
const CHANGE = { currentPassword: OLD, newPassword: 'brand new password' };

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  meanwhile.run = null;
  await clearDb();
  await signUp({ username: 'sara', email: EMAIL, password: OLD });
});

async function loggedIn() {
  const agent = await browser(app);
  agent.csrfToken = (await agent.post('/api/auth/login', { email: EMAIL, password: OLD })).body.csrfToken;
  return agent;
}

/** What someone holding a copy of this cookie gets from a page for logged-in writers. */
const statusWith = async (cookie: string) =>
  (await request(app).get('/api/posts/mine').set({ 'X-Forwarded-Proto': 'https', Cookie: cookie })).status;

describe('changing the password in Settings', () => {
  it.fails('F1: ends a login that was copied from this browser before the change', async () => {
    const sara = await loggedIn();
    const copied = sara.cookie();

    const res = await sara.post('/api/settings/password', CHANGE);

    expect(res.status).toBe(200);
    expect((await sara.get('/api/posts/mine')).status).toBe(200);
    expect(await statusWith(copied)).toBe(401);
  });

  it.fails('F2: does not bring back a login that was logged out while the change was running', async () => {
    const sara = await loggedIn();
    const cookie = sara.cookie();
    let loggedOut = 0;
    meanwhile.run = async () => {
      loggedOut = (await sara.post('/api/auth/logout')).status;
    };

    await sara.post('/api/settings/password', CHANGE);

    expect(loggedOut).toBe(204);
    expect([await statusWith(cookie), (await sara.get('/api/posts/mine')).status]).toEqual([401, 401]);
  });
});
