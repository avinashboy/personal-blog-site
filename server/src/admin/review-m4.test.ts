// Findings from the milestone 4 review (T20). Each failing finding is marked it.fails until its fix task lands.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { logger } from '../lib/logger.ts';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { User } from '../users/model.ts';
import { makeAdmin } from './service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

async function writer(username: string) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: 'right password' });
  expect(res.status).toBe(201);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

async function admin(username = 'boss') {
  const agent = await writer(username);
  expect(await makeAdmin(`${username}@example.com`)).toMatchObject({ ok: true });
  return agent;
}

const idOf = async (username: string) => (await User.findOne({ username }).lean())!._id.toString();

describe('M4 review probes that hold', () => {
  it('refuses a staff change sent without the CSRF token', async () => {
    const boss = await admin();
    await writer('sara');
    const res = await boss.post(`/api/admin/accounts/${await idOf('sara')}/suspend`, {}, {});
    expect(res.status).toBe(403);
    expect((await User.findOne({ username: 'sara' }).lean())!.suspended).toBe(false);
  });

  it('answers 400, not 500, to repeated or odd list parameters', async () => {
    const boss = await admin();
    for (const q of ['q=a&q=b', 'page=0', 'page=abc']) {
      expect([q, (await boss.get(`/api/admin/accounts?${q}`)).status]).toEqual([q, 400]);
    }
    // Express's simple query parser keeps bracket keys as plain names, so they are unknown and ignored.
    expect((await boss.get('/api/admin/accounts?q[$ne]=x')).body.accounts).toHaveLength(1);
    expect((await boss.get('/api/admin/posts?writer=a&writer=b')).status).toBe(400);
    expect((await boss.get('/api/admin/accounts?q=(.*')).status).toBe(200); // regex characters are literal
  });
});

describe('T39: suspending by an id written in capitals', () => {
  // The same ObjectId in capitals passes the id check and suspends the account, then endSessionsOf refuses the id and
  // throws: the admin gets a 500 and an error log for a change that was made, and the account's sessions stay stored.
  it('suspends the writer, ends their sessions and answers 204', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const saraId = await idOf('sara');
    const errors = vi.spyOn(logger, 'error');
    try {
      const res = await boss.post(`/api/admin/accounts/${saraId.toUpperCase()}/suspend`);
      expect(res.status).toBe(204);
      expect(errors).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
    const sessions = mongoose.connection.collection('sessions');
    expect(await sessions.countDocuments({ session: { $regex: `"userId":"${saraId}"` } })).toBe(0);
    expect((await sara.get('/api/posts/mine')).status).toBe(401);
  });

  it('an id in capitals that matches no account still answers 404', async () => {
    const boss = await admin();
    expect((await boss.post(`/api/admin/accounts/${'ABCDEF0123456789ABCDEF01'}/suspend`)).status).toBe(404);
  });
});
