// T53: a login session ends at a fixed total age from log in, however often it is used; within it, it still rolls.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from './service.ts';
import { SESSION_MAX_AGE_MS } from './session.ts';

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

const DAY_MS = 24 * 60 * 60 * 1000;
const START = new Date('2026-06-01T10:00:00Z').getTime();
const sessions = () => mongoose.connection.collection('sessions').countDocuments();

async function loggedIn() {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/login', { email: 'sara@example.com', password: 'right password' });
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

describe('session total age', () => {
  it('a session used every day is refused with 401 once its login is older than the cap, and its stored copy is removed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START);
    const agent = await loggedIn();
    const days = Math.floor(SESSION_MAX_AGE_MS / DAY_MS);
    for (let day = 1; day < days; day++) {
      vi.setSystemTime(START + day * DAY_MS);
      expect((await agent.get('/api/posts/mine')).status).toBe(200);
    }
    vi.setSystemTime(START + SESSION_MAX_AGE_MS + 1000);
    const res = await agent.get('/api/posts/mine');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Please log in to continue.');
    expect(await sessions()).toBe(0);
  });

  it('within the cap, the session still rolls 30 days from the last visit', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START);
    const agent = await loggedIn();
    vi.setSystemTime(START + 29 * DAY_MS);
    expect((await agent.get('/api/posts/mine')).status).toBe(200);
    vi.setSystemTime(START + 58 * DAY_MS);
    expect((await agent.get('/api/posts/mine')).status).toBe(200);
  });

  it('a new log in after the cap starts a fresh session that works', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START);
    const old = await loggedIn();
    vi.setSystemTime(START + SESSION_MAX_AGE_MS + DAY_MS);
    expect((await old.get('/api/posts/mine')).status).toBe(401);
    const fresh = await loggedIn();
    expect((await fresh.get('/api/posts/mine')).status).toBe(200);
  });
});
