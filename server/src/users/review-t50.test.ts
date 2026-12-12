// Security review of private data in answers, logs and errors (T50). These checks held when written; they guard against regressions.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import request from 'supertest';
import { User } from './model.ts';
import * as feed from '../posts/publicService.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const PASSWORD = 'sara secret words';
const NEW_PASSWORD = 'sara newer secret';
const PRIVATE_FIELDS = ['passwordHash', 'passwordVersion', 'deletingAt', 'failedLogins', 'failedLoginsSince', 'lockUntil', 'resetEmailsAt', '__v', '$2'];

let logs: string[] = [];
afterEach(() => vi.restoreAllMocks());
function captureLogs() {
  logs = [];
  const keep = (...args: unknown[]) => void logs.push(args.map(String).join(' '));
  vi.spyOn(console, 'log').mockImplementation(keep);
  vi.spyOn(console, 'error').mockImplementation(keep);
  vi.spyOn(console, 'warn').mockImplementation(keep);
}

async function sara() {
  const s = await browser(app);
  const res = await s.post('/api/auth/signup', { username: 'sara', email: 'sara@example.com', password: PASSWORD });
  s.csrfToken = res.body.csrfToken;
  const post = await s.post('/api/posts', { title: 'Hello', slug: '', markdown: 'Some text' });
  await s.post(`/api/posts/${post.body.post.id}/publish`);
  return { s, id: res.body.user.id as string, postId: post.body.post.id as string };
}

describe('T50 security review: what answers expose', () => {
  it('a visitor and another writer see no email, hash, counters or account id of a writer', async () => {
    const { id } = await sara();
    const visitor = await browser(app);
    const tom = await browser(app);
    tom.csrfToken = (await tom.post('/api/auth/signup', { username: 'tom', email: 'tom@example.com', password: 'tom secret words' })).body.csrfToken;
    for (const who of [visitor, tom]) {
      for (const path of ['/api/feed', '/api/writers/sara', '/api/writers/sara/posts/hello', '/api/auth/session', '/api/posts/mine', '/api/settings']) {
        const body = JSON.stringify((await who.get(path)).body);
        for (const secret of ['sara@example.com', id, ...PRIVATE_FIELDS]) expect(body, `${path} shows ${secret}`).not.toContain(secret);
      }
    }
  });

  it('staff see emails but never a hash or login counters', async () => {
    await sara();
    const admin = await browser(app);
    admin.csrfToken = (await admin.post('/api/auth/signup', { username: 'boss', email: 'boss@example.com', password: 'boss secret words' })).body.csrfToken;
    await User.updateOne({ username: 'boss' }, { role: 'admin' });
    for (const path of ['/api/admin/accounts', '/api/admin/posts', '/api/admin/accounts?q=sara']) {
      const body = JSON.stringify((await admin.get(path)).body);
      for (const secret of PRIVATE_FIELDS) expect(body, `${path} shows ${secret}`).not.toContain(secret);
    }
  });
});

describe('T50 security review: what the logs hold', () => {
  it('login failures, a lock, a reset and a password change log no password, token, cookie or email', async () => {
    const { s } = await sara();
    captureLogs();
    const guesser = await browser(app);
    for (let i = 0; i < 7; i++) await guesser.post('/api/auth/login', { email: 'sara@example.com', password: `wrong guess ${i}` });
    await guesser.post('/api/auth/login', { email: 'nobody@example.com', password: 'nobody password' });
    await guesser.post('/api/auth/forgot-password', { email: 'sara@example.com' });
    await vi.waitFor(() => expect(outbox.outbox.at(-1)?.to).toBe('sara@example.com'));
    const token = /token=([\w-]+)/.exec(outbox.outbox.at(-1)!.text)![1]!;
    await guesser.post('/api/auth/reset-password', { token, password: NEW_PASSWORD });
    await s.post('/api/settings/password', { currentPassword: 'not it at all', newPassword: 'another new one' });
    expect(logs.length).toBeGreaterThan(5);
    const text = logs.join('\n');
    for (const secret of [PASSWORD, NEW_PASSWORD, 'wrong guess', 'nobody password', token, 'sara@example.com', 'nobody@example.com', guesser.cookie().split('=')[1]!]) {
      expect(text).not.toContain(secret);
    }
    for (const line of logs) expect(Object.keys(JSON.parse(line))).toEqual(expect.arrayContaining(['time', 'level', 'msg']));
  });

  it('a failure that quotes the database address answers a plain message and logs it without the password', async () => {
    captureLogs();
    vi.spyOn(feed, 'getHomeFeed').mockRejectedValue(new Error('connect failed: mongodb+srv://dbuser:pa55word-x@cluster0.example.net/plainpost'));
    const res = await (await browser(app)).get('/api/feed');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Something went wrong. Please try again.' });
    expect(logs.join('\n')).toContain('Request failed');
    expect(logs.join('\n')).not.toContain('pa55word-x');
  });

  it('a badly formed body or address gets a plain 400 with no parser text or stack', async () => {
    const agent = await browser(app);
    const bad = await request(app).post('/api/auth/login')
      .set({ 'X-Forwarded-Proto': 'https', Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken, 'Content-Type': 'application/json' })
      .send('{"email": "x');
    const raw = await agent.get('/api/writers/%E0%A4%A');
    expect(bad.status).toBe(400);
    for (const res of [bad, raw]) {
      expect(res.status).toBeLessThan(500);
      expect(JSON.stringify(res.body)).not.toMatch(/at \w+ \(|SyntaxError|URIError|node_modules/);
    }
  });
});
