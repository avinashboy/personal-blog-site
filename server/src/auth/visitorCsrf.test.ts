// T55: a visit without a cookie gets its CSRF token without a stored session, so a script cannot fill the session store.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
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

const storedSessions = () => mongoose.connection.collection('sessions').countDocuments();

describe('visitor CSRF token', () => {
  it('50 cookie-less visits store no session', async () => {
    for (let i = 0; i < 50; i++) {
      const res = await request(app).get('/api/auth/session').set('X-Forwarded-Proto', 'https');
      expect(res.body.csrfToken).toMatch(/^[\w-]{43}$/);
    }
    expect(await storedSessions()).toBe(0);
  });

  it('a visitor keeps one token across visits and logs in with it on a stored session', async () => {
    const agent = await browser(app);
    expect((await agent.get('/api/auth/session')).body.csrfToken).toBe(agent.csrfToken);
    const res = await agent.post('/api/auth/login', { email: 'sara@example.com', password: 'right password' });
    expect(res.status).toBe(200);
    expect(agent.cookie()).toMatch(/plainpost\.sid=/);
    expect(await storedSessions()).toBe(1);
  });

  it('a change sent without the visitor token, or with a token from another visitor, is refused', async () => {
    const agent = await browser(app);
    const other = await browser(app);
    const login = { email: 'sara@example.com', password: 'right password' };
    expect((await agent.post('/api/auth/login', login, {})).status).toBe(403);
    expect((await agent.post('/api/auth/login', login, { 'X-CSRF-Token': other.csrfToken })).status).toBe(403);
  });

  it('the visitor cookie is HttpOnly, Secure and SameSite', async () => {
    const res = await request(app).get('/api/auth/session').set('X-Forwarded-Proto', 'https');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/^plainpost\.csrf=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });
});
