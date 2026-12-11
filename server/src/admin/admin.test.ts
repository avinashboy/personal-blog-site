import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp, testDbUri } from '../test/setup.ts';
import { Post } from '../posts/model.ts';
import { User } from '../users/model.ts';
import { makeAdmin } from './service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const PASSWORD = 'right password';

async function writer(username: string) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: PASSWORD });
  expect(res.status).toBe(201);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

async function admin(username = 'boss') {
  const agent = await writer(username);
  expect(await makeAdmin(`${username}@example.com`)).toMatchObject({ ok: true });
  return agent;
}

type Agent = Awaited<ReturnType<typeof writer>>;

/** Saves and publishes a post; returns its id. */
async function publish(agent: Agent, title: string) {
  const { id } = (await agent.post('/api/posts', { title, slug: '', markdown: 'Text.' })).body.post;
  expect((await agent.post(`/api/posts/${id}/publish`)).status).toBe(200);
  return id as string;
}

const idOf = async (username: string) => (await User.findOne({ username }).lean())!._id.toString();

describe('make-admin', () => {
  it('makes the account with that email an admin, and says so when it already is one', async () => {
    await writer('sara');
    expect(await makeAdmin('SARA@example.com')).toEqual({ ok: true, username: 'sara', already: false });
    expect((await User.findOne({ username: 'sara' }).lean())!.role).toBe('admin');
    expect(await makeAdmin('sara@example.com')).toEqual({ ok: true, username: 'sara', already: true });
  });

  it('refuses an unknown or malformed email and changes nothing', async () => {
    await writer('sara');
    expect(await makeAdmin('nobody@example.com')).toEqual({ ok: false, reason: 'no-account' });
    expect(await makeAdmin('not an email')).toEqual({ ok: false, reason: 'invalid' });
    expect(await makeAdmin(undefined)).toEqual({ ok: false, reason: 'invalid' });
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });

  describe('the npm script', () => {
    const script = fileURLToPath(new URL('../../scripts/make-admin.ts', import.meta.url));
    const run = (...args: string[]) =>
      promisify(execFile)(process.execPath, [script, ...args], { env: { ...process.env, MONGODB_URI: testDbUri() } })
        .then(({ stdout }) => ({ code: 0, stdout, stderr: '' }))
        .catch((err: { code: number; stdout: string; stderr: string }) => ({ code: err.code, stdout: err.stdout, stderr: err.stderr }));

    it('prints a clear message and exits 0 when it makes an admin', async () => {
      await writer('sara');
      const out = await run('sara@example.com');
      expect(out).toMatchObject({ code: 0, stdout: expect.stringContaining('Done: sara is now an admin.') });
      expect((await User.findOne({ username: 'sara' }).lean())!.role).toBe('admin');
    }, 30_000);

    it('prints an error, exits 1 and changes nothing for an unknown email or none', async () => {
      await writer('sara');
      expect(await run('nobody@example.com')).toMatchObject({ code: 1, stderr: expect.stringContaining('No account uses nobody@example.com') });
      expect(await run()).toMatchObject({ code: 1, stderr: expect.stringContaining('npm run make-admin -- you@example.com') });
      expect(await User.countDocuments({ role: 'admin' })).toBe(0);
    }, 30_000);
  });
});

describe('who may use the staff API', () => {
  const routes = (targetId: string, postId = '0123456789abcdef01234567') => [
    ['get', '/api/admin/accounts'],
    ['post', `/api/admin/accounts/${targetId}/suspend`],
    ['post', `/api/admin/accounts/${targetId}/unsuspend`],
    ['get', '/api/admin/posts'],
    ['post', `/api/admin/posts/${postId}/hide`],
    ['post', `/api/admin/posts/${postId}/unhide`],
  ] as const;

  it('answers 404 to a visitor, a writer and a suspended admin on every route, and changes nothing', async () => {
    const targetAgent = await writer('target');
    const target = await idOf('target');
    const postId = await publish(targetAgent, 'Target post');
    const visitor = await browser(app);
    const sara = await writer('sara');
    const exAdmin = await admin('exadmin');
    await User.updateOne({ username: 'exadmin' }, { $set: { suspended: true } });
    for (const who of [visitor, sara, exAdmin]) {
      for (const [method, path] of routes(target, postId)) {
        const res = method === 'get' ? await who.get(path) : await who.post(path);
        expect(res.status, `${method} ${path}`).toBe(404);
        expect(res.body).toEqual({ error: 'Not found' });
      }
    }
    expect((await User.findById(target).lean())!.suspended).toBe(false);
    expect((await Post.findById(postId).lean())!.hidden).toBe(false);
  });

  it('lets an admin use every route', async () => {
    const boss = await admin();
    await writer('target');
    const [list, suspend, unsuspend, posts, hide, unhide] = routes(await idOf('target'), await publish(await writer('sara'), 'Hi'));
    expect((await boss.get(list[1])).status).toBe(200);
    expect((await boss.post(suspend[1])).status).toBe(204);
    expect((await boss.post(unsuspend[1])).status).toBe(204);
    expect((await boss.get(posts[1])).status).toBe(200);
    expect((await boss.post(hide[1])).status).toBe(204);
    expect((await boss.post(unhide[1])).status).toBe(204);
  });
});

describe('suspending an account', () => {
  it('ends its sessions at once, refuses login and hides its posts; unsuspending brings them back', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'Hello world', slug: '', markdown: 'Text.' })).body.post;
    expect((await sara.post(`/api/posts/${id}/publish`)).status).toBe(200);
    const saraId = await idOf('sara');

    expect((await boss.post(`/api/admin/accounts/${saraId}/suspend`)).status).toBe(204);
    expect((await sara.get('/api/posts/mine')).status).toBe(401);
    expect((await sara.get('/api/auth/session')).body.user).toBeNull();
    const login = await (await browser(app)).post('/api/auth/login', { email: 'sara@example.com', password: PASSWORD });
    expect(login.status).toBe(403);
    expect((await request(app).get('/api/writers/sara/posts/hello-world')).status).toBe(404);
    expect((await request(app).get('/api/writers/sara')).status).toBe(404);
    expect((await request(app).get('/api/feed')).body.total).toBe(0);
    expect((await boss.get('/api/admin/accounts?q=sara')).body.accounts[0]).toMatchObject({ suspended: true });

    expect((await boss.post(`/api/admin/accounts/${saraId}/unsuspend`)).status).toBe(204);
    expect((await (await browser(app)).post('/api/auth/login', { email: 'sara@example.com', password: PASSWORD })).status).toBe(200);
    expect((await request(app).get('/api/writers/sara/posts/hello-world')).status).toBe(200);
    expect((await request(app).get('/api/feed')).body.total).toBe(1);
  });

  it('refuses to suspend an admin, the caller included, with 400; an unknown or malformed id gets 404', async () => {
    const boss = await admin();
    await admin('other');
    expect((await boss.post(`/api/admin/accounts/${await idOf('boss')}/suspend`)).status).toBe(400);
    const res = await boss.post(`/api/admin/accounts/${await idOf('other')}/suspend`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Admins can't be suspended.");
    expect(await User.countDocuments({ suspended: true })).toBe(0);
    expect((await boss.get('/api/admin/accounts')).status).toBe(200); // still logged in
    expect((await boss.post('/api/admin/accounts/0123456789abcdef01234567/suspend')).status).toBe(404);
    expect((await boss.post('/api/admin/accounts/not-an-id/suspend')).status).toBe(404);
  });
});

describe('the accounts list', () => {
  /** `n` writers joined a minute apart, w0 the oldest. */
  async function manyWriters(n: number) {
    const start = Date.now() - n * 60_000;
    await User.insertMany(Array.from({ length: n }, (_, i) => ({
      username: `w${i}`, email: `w${i}@example.com`, passwordHash: 'x', createdAt: new Date(start + i * 60_000),
    })));
  }

  it('loads 50 accounts a page, newest first, with "Older" pages after', async () => {
    await manyWriters(55);
    const boss = await admin(); // the newest
    const first = (await boss.get('/api/admin/accounts')).body;
    expect(first).toMatchObject({ page: 1, pageSize: 50, total: 56 });
    expect(first.accounts).toHaveLength(50);
    expect(first.accounts.slice(0, 3).map((a: { username: string }) => a.username)).toEqual(['boss', 'w54', 'w53']);
    const second = (await boss.get('/api/admin/accounts?page=2')).body;
    expect(second.accounts.map((a: { username: string }) => a.username)).toEqual(['w5', 'w4', 'w3', 'w2', 'w1', 'w0']);
    expect((await boss.get('/api/admin/accounts?page=0')).status).toBe(400);
    expect((await boss.get(`/api/admin/accounts?q=${'a'.repeat(255)}`)).status).toBe(400);
  });

  it('shows role, published post count, joined date and status, and never the password hash', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    for (const title of ['One', 'Two', 'Draft', 'Trashed']) {
      const { id } = (await sara.post('/api/posts', { title, slug: '', markdown: 'Text.' })).body.post;
      if (title !== 'Draft') await sara.post(`/api/posts/${id}/publish`);
      if (title === 'Trashed') await sara.post(`/api/posts/${id}/trash`);
    }
    const res = await boss.get('/api/admin/accounts');
    expect(res.body.accounts).toEqual([
      { id: await idOf('sara'), username: 'sara', email: 'sara@example.com', role: 'writer', suspended: false, posts: 2, createdAt: expect.any(String) },
      expect.objectContaining({ username: 'boss', role: 'admin', posts: 0 }),
    ]);
    expect(res.text).not.toContain('passwordHash');
    expect(res.text).not.toContain('$2');
  });

  it('finds accounts whose username or email starts with the search, and nothing else', async () => {
    const boss = await admin();
    await writer('sara');
    await writer('tom');
    await User.updateOne({ username: 'tom' }, { $set: { email: 'thomas.sara@example.com' } });
    const names = async (q: string) =>
      (await boss.get(`/api/admin/accounts?q=${encodeURIComponent(q)}`)).body.accounts.map((a: { username: string }) => a.username);
    expect(await names('sa')).toEqual(['sara']);
    expect(await names('THOMAS.')).toEqual(['tom']);
    expect(await names('  tom ')).toEqual(['tom']);
    expect(await names('ara')).toEqual([]);
    expect(await names('.*')).toEqual([]);
    expect((await boss.get('/api/admin/accounts?q=zzz')).body).toMatchObject({ accounts: [], total: 0, q: 'zzz' });
  });
});

describe('hiding a post', () => {
  it('takes it off Home, the writer page and its post page at once; unhiding brings it back', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const id = await publish(sara, 'Hello world');
    const isPublic = async () => [
      (await request(app).get('/api/writers/sara/posts/hello-world')).status,
      (await request(app).get('/api/feed')).body.total,
      (await request(app).get('/api/writers/sara')).body.total,
    ];
    expect(await isPublic()).toEqual([200, 1, 1]);

    expect((await boss.post(`/api/admin/posts/${id}/hide`)).status).toBe(204);
    expect(await isPublic()).toEqual([404, 0, 0]);
    expect((await sara.get(`/api/posts/${id}`)).body.post).toMatchObject({ status: 'published', hidden: true });
    expect((await boss.get('/api/admin/posts')).body.posts[0]).toMatchObject({ id, hidden: true });

    expect((await boss.post(`/api/admin/posts/${id}/unhide`)).status).toBe(204);
    expect(await isPublic()).toEqual([200, 1, 1]);
  });

  it('lets the writer edit, unpublish and trash a hidden post, and keeps it hidden after republishing', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const id = await publish(sara, 'Hello world');
    await boss.post(`/api/admin/posts/${id}/hide`);

    expect((await sara.put(`/api/posts/${id}`, { title: 'Hello again', slug: 'hello-world', markdown: 'New text.' })).status).toBe(200);
    expect((await sara.post(`/api/posts/${id}/unpublish`)).status).toBe(200);
    const again = await sara.post(`/api/posts/${id}/publish`);
    expect(again.body.post).toMatchObject({ status: 'published', hidden: true, title: 'Hello again' });
    expect((await request(app).get('/api/writers/sara/posts/hello-world')).status).toBe(404);
    expect((await sara.post(`/api/posts/${id}/trash`)).status).toBe(204);
  });

  it('answers 404 for drafts, trashed posts, unknown and malformed ids, and changes nothing', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const draft = (await sara.post('/api/posts', { title: 'Draft', slug: '', markdown: 'Text.' })).body.post.id;
    const trashed = await publish(sara, 'Trashed');
    await sara.post(`/api/posts/${trashed}/trash`);
    for (const id of [draft, trashed, '0123456789abcdef01234567', 'not-an-id']) {
      expect((await boss.post(`/api/admin/posts/${id}/hide`)).status, id).toBe(404);
    }
    expect(await Post.countDocuments({ hidden: true })).toBe(0);
  });
});

describe('the staff posts list', () => {
  it('lists published posts only, hidden ones included, never drafts or trash, even with crafted queries', async () => {
    const boss = await admin();
    const sara = await writer('sara');
    const hidden = await publish(sara, 'Hidden');
    await boss.post(`/api/admin/posts/${hidden}/hide`);
    await publish(sara, 'Shown');
    await sara.post('/api/posts', { title: 'Draft', slug: '', markdown: 'Text.' });
    await sara.post(`/api/posts/${await publish(sara, 'Trashed')}/trash`);
    const titles = async (query: string) => (await boss.get(`/api/admin/posts${query}`)).body.posts.map((p: { title: string }) => p.title);
    expect(await titles('')).toEqual(['Shown', 'Hidden']);
    for (const crafted of ['?status=draft', '?deletedAt=x', '?status[$ne]=published', '?writer[$ne]=x']) {
      const res = await boss.get(`/api/admin/posts${crafted}`);
      expect(res.status === 400 || res.body.posts.every((p: { title: string }) => ['Shown', 'Hidden'].includes(p.title)), crafted).toBe(true);
    }
    const res = await boss.get('/api/admin/posts');
    expect(res.body.posts[0]).toEqual({ id: expect.any(String), title: 'Shown', slug: 'shown', username: 'sara', hidden: false, firstPublishedAt: expect.any(String) });
    expect(res.text).not.toContain('markdown');
  });

  it('filters by writer username; an unknown writer gives an empty list', async () => {
    const boss = await admin();
    await publish(await writer('sara'), 'Sara post');
    await publish(await writer('tom'), 'Tom post');
    const titles = async (w: string) => (await boss.get(`/api/admin/posts?writer=${w}`)).body.posts.map((p: { title: string }) => p.title);
    expect(await titles('tom')).toEqual(['Tom post']);
    expect(await titles('%20SARA%20')).toEqual(['Sara post']);
    expect(await titles('sa')).toEqual([]);
    expect((await boss.get('/api/admin/posts?writer=nobody')).body).toMatchObject({ posts: [], total: 0, writer: 'nobody' });
    expect((await boss.get(`/api/admin/posts?writer=${'a'.repeat(31)}`)).status).toBe(400);
  });

  it('loads 50 posts a page, newest first', async () => {
    const boss = await admin();
    await writer('sara');
    const userId = await idOf('sara');
    const start = Date.now() - 60 * 60_000;
    await Post.insertMany(Array.from({ length: 53 }, (_, i) => ({
      userId, title: `p${i}`, slug: `p${i}`, markdown: 'x', status: 'published', firstPublishedAt: new Date(start + i * 60_000),
    })));
    const first = (await boss.get('/api/admin/posts')).body;
    expect(first).toMatchObject({ page: 1, pageSize: 50, total: 53 });
    expect(first.posts).toHaveLength(50);
    expect(first.posts[0].title).toBe('p52');
    const second = (await boss.get('/api/admin/posts?page=2&writer=sara')).body;
    expect(second.posts.map((p: { title: string }) => p.title)).toEqual(['p2', 'p1', 'p0']);
    expect((await boss.get('/api/admin/posts?page=0')).status).toBe(400);
  });
});
