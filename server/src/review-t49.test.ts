// Security review of hostile input (T49): wrong types, oversized fields, operator injection, CSRF and CORS probes.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp, TEST_ORIGIN } from './test/setup.ts';
import { Post } from './posts/model.ts';
import { User } from './users/model.ts';
import { makeAdmin } from './admin/service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  app.set('trust proxy', false);
  await clearDb();
});

type Client = Awaited<ReturnType<typeof browser>>;

async function writer(username: string): Promise<Client> {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: 'right password' });
  expect(res.status).toBe(201);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

// Each probe from its own address (trust proxy on for that test), so the per-source limits (T60) do not answer before validation.
let nextSource = 0;
const freshSource = (agent: Client) => ({ 'X-CSRF-Token': agent.csrfToken, 'X-Forwarded-For': `203.0.113.${nextSource++ % 250}` });

const INJECTIONS: unknown[] = [{ $gt: '' }, { $ne: null }, ['a', 'b'], 42, true, null, { toString: 'x' }];

describe('T49: wrong types and operator injection in JSON bodies', () => {
  it('refuses operator objects and wrong types in sign-up fields with 400 and saves nothing', async () => {
    const agent = await browser(app);
    app.set('trust proxy', true);
    for (const bad of INJECTIONS) {
      for (const field of ['username', 'email', 'password']) {
        const body = { username: 'tom', email: 'tom@example.com', password: 'right password', [field]: bad };
        const res = await agent.post('/api/auth/signup', body, freshSource(agent));
        expect(res.status, `${field}=${JSON.stringify(bad)}`).toBe(400);
        expect(res.body.fields[field]).toEqual(expect.any(String));
      }
    }
    expect(await User.countDocuments()).toBe(0);
  });

  it('cannot log in with an operator object for the email or password', async () => {
    await writer('tom');
    const visitor = await browser(app);
    for (const bad of INJECTIONS) {
      for (const body of [{ email: bad, password: 'right password' }, { email: 'tom@example.com', password: bad }]) {
        const res = await visitor.post('/api/auth/login', body);
        expect([401, 429]).toContain(res.status); // 429 once the per-source limit (T54) is reached; never a login
        expect(res.body.user).toBeUndefined();
      }
    }
  });

  it('refuses operator objects in forgot-password (400) and reset-password (410, unusable link)', async () => {
    const visitor = await browser(app);
    app.set('trust proxy', true);
    for (const bad of INJECTIONS) {
      expect((await visitor.post('/api/auth/forgot-password', { email: bad }, freshSource(visitor))).status).toBe(400);
      const res = await visitor.post('/api/auth/reset-password', { token: bad, password: 'new password!' });
      expect(res.status).toBe(410); // a mangled token is an unusable link by design
      expect(res.body.user).toBeUndefined();
    }
  });

  it('refuses wrong types in post fields, and ignores fields a save may not set', async () => {
    const tom = await writer('tom');
    for (const bad of INJECTIONS) {
      for (const field of ['title', 'slug', 'markdown']) {
        const res = await tom.post('/api/posts', { title: 'T', slug: '', markdown: 'x', [field]: bad });
        expect(res.status, `${field}=${JSON.stringify(bad)}`).toBe(400);
        expect(res.body.fields[field]).toEqual(expect.any(String));
      }
    }
    expect(await Post.countDocuments()).toBe(0);
    const sneaky = await tom.post('/api/posts', {
      title: 'T', markdown: 'x', status: 'published', hidden: true, userId: '0123456789abcdef01234567', firstPublishedAt: '2000-01-01',
      __proto__: { status: 'published' }, constructor: { prototype: { status: 'published' } },
    });
    expect(sneaky.status).toBe(201);
    expect(sneaky.body.post.status).toBe('draft');
    const saved = (await Post.findOne().lean())!;
    expect(saved.status).toBe('draft');
    expect(saved.hidden).toBe(false);
    expect(({} as Record<string, unknown>).status).toBeUndefined();
  });

  it('ignores role and suspended on sign-up, also through __proto__', async () => {
    const agent = await browser(app);
    const body = JSON.parse('{"username":"tom","email":"tom@example.com","password":"right password","role":"admin","__proto__":{"role":"admin"}}');
    const res = await request(app).post('/api/auth/signup').send(JSON.stringify(body)).set({
      'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken,
    });
    expect(res.status).toBe(201);
    expect((await User.findOne({ username: 'tom' }).lean())!.role).toBe('writer');
  });

  it('refuses a top-level array or a non-JSON body', async () => {
    const tom = await writer('tom');
    const arr = await request(app).post('/api/posts').send([{ title: 'x' }]).set({
      'X-Forwarded-Proto': 'https', Cookie: tom.cookie(), 'X-CSRF-Token': tom.csrfToken,
    });
    expect(arr.status).toBe(400);
    const broken = await request(app).post('/api/auth/login').set({
      'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', Cookie: tom.cookie(), 'X-CSRF-Token': tom.csrfToken,
    }).send('{"email": ');
    expect(broken.status).toBe(400);
    expect(JSON.stringify(broken.body)).not.toMatch(/SyntaxError|at .*\.js|stack/i);
  });
});

describe('T49: oversized fields', () => {
  it('refuses each field one past its limit and saves nothing', async () => {
    const visitor = await browser(app);
    const signups = [
      { username: 'a'.repeat(31), email: 'a@example.com', password: 'right password' },
      { username: 'tom', email: `${'a'.repeat(250)}@x.co`, password: 'right password' },
      { username: 'tom', email: 'tom@example.com', password: 'p'.repeat(73) },
      { username: 'tom', email: 'tom@example.com', password: 'é'.repeat(37) },
    ];
    for (const body of signups) expect((await visitor.post('/api/auth/signup', body)).status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
    const tom = await writer('tom');
    for (const body of [{ title: 't'.repeat(201) }, { slug: 's'.repeat(500) }, { markdown: 'm'.repeat(100_001) }]) {
      expect((await tom.post('/api/posts', body)).status).toBe(400);
    }
    expect(await Post.countDocuments()).toBe(0);
  });

  it('answers a body over 1 MB with a 4xx JSON error and no stack', async () => {
    const tom = await writer('tom');
    const res = await tom.post('/api/posts', { markdown: 'x'.repeat(1_100_000) });
    expect(res.status).toBe(413);
    expect(res.body.error).toEqual(expect.any(String));
    expect(JSON.stringify(res.body)).not.toMatch(/PayloadTooLarge|stack|node_modules/);
  });

  it('refuses a huge search or page number on staff and public lists', async () => {
    const boss = await writer('boss');
    expect(await makeAdmin('boss@example.com')).toMatchObject({ ok: true });
    expect((await boss.get(`/api/admin/accounts?q=${'a'.repeat(255)}`)).status).toBe(400);
    expect((await boss.get(`/api/admin/posts?writer=${'a'.repeat(31)}`)).status).toBe(400);
    for (const page of ['0', '-1', '1.5', 'abc', '1e9', '100001']) {
      expect((await boss.get(`/api/feed?page=${page}`)).status, page).toBe(400);
    }
  });
});

describe('T49: operator and regex injection in query strings and paths', () => {
  it('treats bracketed and repeated query keys as plain text, never as operators', async () => {
    const boss = await writer('boss');
    await writer('tom');
    expect(await makeAdmin('boss@example.com')).toMatchObject({ ok: true });
    const all = (await boss.get('/api/admin/accounts?q[$regex]=.*')).body.accounts;
    expect(all).toHaveLength(2); // the bracketed key is not "q", so the search is empty
    expect((await boss.get('/api/admin/accounts?q=a&q=b')).status).toBe(400);
    expect((await boss.get('/api/feed?page[$gt]=0')).status).toBe(200);
    expect((await boss.get('/api/feed?page=1&page=2')).status).toBe(400);
  });

  it('matches admin search text literally and does not hang on a catastrophic pattern', async () => {
    const boss = await writer('boss');
    expect(await makeAdmin('boss@example.com')).toMatchObject({ ok: true });
    for (const q of ['.*', '^', '(a+)+$', '[', '\\', '$where', 'b.ss', '(?=b)']) {
      const started = Date.now();
      const res = await boss.get(`/api/admin/accounts?q=${encodeURIComponent(q)}`);
      expect(res.status, q).toBe(200);
      expect(res.body.accounts, q).toEqual([]);
      expect(Date.now() - started).toBeLessThan(2000);
    }
  });

  it('answers odd path ids and usernames with 404 or 400, never 500', async () => {
    const tom = await writer('tom');
    for (const id of ['%7B%22%24gt%22%3A%22%22%7D', 'aaaaaaaaaaaa', '%00', '..%2F..%2Fetc', '%E0%A4%A', 'x'.repeat(5000)]) {
      const res = await tom.get(`/api/posts/${id}`);
      expect([400, 404], id).toContain(res.status);
      expect(JSON.stringify(res.body)).not.toMatch(/stack|Cast|ObjectId/);
    }
    for (const name of ['%7B%22%24ne%22%3Anull%7D', '.*', '%3Cscript%3E']) {
      expect((await tom.get(`/api/writers/${name}`)).status, name).toBe(404);
      expect((await tom.get(`/api/writers/${name}/posts/${name}`)).status, name).toBe(404);
    }
  });
});

describe('T49: CSRF', () => {
  it('refuses every changing request without the token, with a wrong one, and with another session\'s token', async () => {
    const tom = await writer('tom');
    const sara = await writer('sara');
    const id = (await tom.post('/api/posts', { title: 'Mine', markdown: 'x' })).body.post.id as string;
    const changes = [
      '/api/posts', `/api/posts/${id}/publish`, `/api/posts/${id}/trash`, '/api/settings/password',
      '/api/settings/delete-account', '/api/auth/logout', '/api/auth/login', '/api/auth/signup',
    ];
    for (const path of changes) {
      for (const headers of [{} as Record<string, string>, { 'X-CSRF-Token': '' }, { 'X-CSRF-Token': 'x' }, { 'X-CSRF-Token': sara.csrfToken }]) {
        const res = await tom.post(path, { password: 'right password' }, headers);
        expect(res.status, `${path} ${JSON.stringify(headers)}`).toBe(403);
      }
    }
    const put = await request(app).put(`/api/posts/${id}`).send({ title: 'Changed' })
      .set({ 'X-Forwarded-Proto': 'https', Cookie: tom.cookie(), 'X-CSRF-Token': sara.csrfToken });
    expect(put.status).toBe(403);
    expect((await Post.findById(id).lean())!).toMatchObject({ title: 'Mine', status: 'draft', deletedAt: null });
    expect((await tom.get('/api/settings')).status).toBe(200);
  });

  it('refuses a form-encoded cross-site post even with the cookie', async () => {
    const tom = await writer('tom');
    const res = await request(app).post('/api/posts').type('form').send('title=x&markdown=y')
      .set({ 'X-Forwarded-Proto': 'https', Cookie: tom.cookie(), Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('gives a new token at login, so a token learned before login stops working', async () => {
    await writer('tom');
    const agent = await browser(app);
    const before = agent.csrfToken;
    const res = await agent.post('/api/auth/login', { email: 'tom@example.com', password: 'right password' });
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).not.toBe(before);
    expect((await agent.post('/api/posts', { title: 'x' }, { 'X-CSRF-Token': before })).status).toBe(403);
  });
});

describe('T49: CORS', () => {
  it('names only the app\'s own origin, with and without the login cookie, and on preflight', async () => {
    const tom = await writer('tom');
    for (const origin of ['https://evil.example', 'null', `${TEST_ORIGIN}.evil.example`, 'http://localhost:5174']) {
      for (const cookie of ['', tom.cookie()]) {
        const res = await request(app).get('/api/auth/session').set({ Origin: origin, 'X-Forwarded-Proto': 'https', ...(cookie && { Cookie: cookie }) });
        expect(res.headers['access-control-allow-origin']).not.toBe(origin);
        expect(res.headers['access-control-allow-origin']).not.toBe('*');
      }
      const pre = await request(app).options('/api/posts').set({
        Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'x-csrf-token,content-type',
      });
      expect(pre.headers['access-control-allow-origin']).not.toBe(origin);
    }
    const own = await request(app).get('/api/feed').set({ Origin: TEST_ORIGIN });
    expect(own.headers['access-control-allow-origin']).toBe(TEST_ORIGIN);
    expect(own.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('T49: HTML in titles is stored as text and returned unchanged for the screen to escape', () => {
  it('keeps a script title as plain data in the public API and the excerpt', async () => {
    const tom = await writer('tom');
    const title = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const id = (await tom.post('/api/posts', { title, markdown: '<b onmouseover=alert(3)>hi</b> text' })).body.post.id as string;
    expect((await tom.post(`/api/posts/${id}/publish`)).status).toBe(200);
    const page = await request(app).get('/api/feed');
    expect(page.headers['content-type']).toMatch(/^application\/json/);
    expect(page.body.posts[0].title).toBe(title);
    expect(page.body.posts[0].excerpt).not.toMatch(/<b|onmouseover/);
  });
});
