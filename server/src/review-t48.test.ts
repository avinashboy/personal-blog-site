// Security review of who can see and change what (T48): probes across writers, visitors and staff.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from './test/setup.ts';
import { Post } from './posts/model.ts';
import { User } from './users/model.ts';
import { makeAdmin } from './admin/service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

type Client = Awaited<ReturnType<typeof browser>>;

async function writer(username: string): Promise<Client> {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: 'right password' });
  expect(res.status).toBe(201);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

async function admin(username: string): Promise<Client> {
  const agent = await writer(username);
  expect(await makeAdmin(`${username}@example.com`)).toMatchObject({ ok: true });
  return agent;
}

const idOf = async (username: string) => (await User.findOne({ username }).lean())!._id.toString();

async function publish(agent: Client, title: string, markdown = 'Some text.'): Promise<string> {
  const { id } = (await agent.post('/api/posts', { title, slug: '', markdown })).body.post;
  expect((await agent.post(`/api/posts/${id}/publish`)).status).toBe(200);
  return id;
}

function send(agent: Client, method: 'get' | 'post' | 'put', path: string, body: object = {}) {
  if (method === 'get') return agent.get(path);
  if (method === 'post') return agent.post(path, body);
  return request(app)
    .put(path)
    .send(body)
    .set({ 'X-Forwarded-Proto': 'https', Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken });
}

describe('T48: one writer against another writer\'s posts', () => {
  it('refuses every action on another writer\'s post, by its id in lower or upper case, and changes nothing', async () => {
    const tom = await writer('tom');
    const sara = await writer('sara');
    const draft = (await tom.post('/api/posts', { title: 'Tom draft', slug: '', markdown: 'Secret.' })).body.post.id as string;
    const live = await publish(tom, 'Tom live');
    const trashed = await publish(tom, 'Tom trashed');
    expect((await tom.post(`/api/posts/${trashed}/trash`)).status).toBe(204);
    const before = await Post.find().sort({ _id: 1 }).lean();
    for (const id of [draft, live, trashed]) {
      for (const shown of [id, id.toUpperCase()]) {
        const tries = [
          ['get', `/api/posts/${shown}`],
          ['put', `/api/posts/${shown}`],
          ['post', `/api/posts/${shown}/publish`],
          ['post', `/api/posts/${shown}/unpublish`],
          ['post', `/api/posts/${shown}/trash`],
          ['post', `/api/posts/${shown}/restore`],
        ] as const;
        for (const [method, path] of tries) {
          const res = await send(sara, method, path, { title: 'Owned', slug: 'owned', markdown: 'Owned.' });
          expect([method, path, res.status]).toEqual([method, path, 404]);
          expect(JSON.stringify(res.body)).not.toContain('Secret');
        }
      }
    }
    expect(await Post.find().sort({ _id: 1 }).lean()).toEqual(before);
    // Sara's own lists never carry Tom's posts.
    expect((await sara.get('/api/posts/mine')).body.posts).toEqual([]);
    expect((await sara.get('/api/posts/trash')).body.posts).toEqual([]);
  });

  it('a save cannot move a post to another owner or set its status or hidden flag', async () => {
    const sara = await writer('sara');
    await writer('tom');
    const tomId = await idOf('tom');
    const { id } = (await sara.post('/api/posts', { title: 'Mine', slug: '', markdown: 'x', userId: tomId, status: 'published', hidden: false })).body.post;
    await send(sara, 'put', `/api/posts/${id}`, { title: 'Mine', slug: '', markdown: 'x', userId: tomId, status: 'published', deletedAt: null, _id: tomId });
    const stored = (await Post.findById(id).lean())!;
    expect(stored.userId.toString()).toBe(await idOf('sara'));
    expect(stored.status).toBe('draft');
  });

  it('a hidden post stays hidden through anything its writer does', async () => {
    const boss = await admin('boss');
    const sara = await writer('sara');
    const id = await publish(sara, 'Hidden one');
    expect((await boss.post(`/api/admin/posts/${id}/hide`)).status).toBe(204);
    await send(sara, 'put', `/api/posts/${id}`, { title: 'Hidden one', slug: '', markdown: 'y', hidden: false });
    await sara.post(`/api/posts/${id}/unpublish`);
    await sara.post(`/api/posts/${id}/trash`);
    await sara.post(`/api/posts/${id}/restore`);
    await sara.post(`/api/posts/${id}/publish`);
    expect((await Post.findById(id).lean())!.hidden).toBe(true);
    const visitor = await browser(app);
    expect((await visitor.get('/api/writers/sara/posts/hidden-one')).status).toBe(404);
  });
});

describe('T48: what the public routes give out', () => {
  it('gives 404 for drafts, trashed, hidden and suspended writers\' posts, and lists none of them', async () => {
    const boss = await admin('boss');
    const sara = await writer('sara');
    const tom = await writer('tom');
    await sara.post('/api/posts', { title: 'Draft', slug: '', markdown: 'x' });
    const trashed = await publish(sara, 'Trashed');
    await sara.post(`/api/posts/${trashed}/trash`);
    const hidden = await publish(sara, 'Hidden');
    await boss.post(`/api/admin/posts/${hidden}/hide`);
    const unpublished = await publish(sara, 'Unpublished');
    await sara.post(`/api/posts/${unpublished}/unpublish`);
    await publish(tom, 'Suspended');
    await boss.post(`/api/admin/accounts/${await idOf('tom')}/suspend`);
    const visitor = await browser(app);
    for (const path of ['sara/posts/draft', 'sara/posts/trashed', 'sara/posts/hidden', 'sara/posts/unpublished', 'tom/posts/suspended', 'SARA/posts/hidden', 'tom']) {
      expect([path, (await visitor.get(`/api/writers/${path}`)).status]).toEqual([path, 404]);
    }
    // Other writers and the staff see the same through public routes.
    for (const who of [boss, await writer('ann')]) {
      expect((await who.get('/api/writers/sara/posts/draft')).status).toBe(404);
    }
    expect((await visitor.get('/api/feed')).body.total).toBe(0);
    expect((await visitor.get('/api/writers/sara')).body.total).toBe(0);
  });

  it('public answers carry no ids, emails or roles', async () => {
    const sara = await writer('sara');
    await publish(sara, 'Open');
    const visitor = await browser(app);
    const bodies = [
      (await visitor.get('/api/feed')).body,
      (await visitor.get('/api/writers/sara')).body,
      (await visitor.get('/api/writers/sara/posts/open')).body,
    ].map((b) => JSON.stringify(b));
    for (const b of bodies) {
      expect(b).not.toMatch(/[0-9a-f]{24}|@example|"role"|"email"|userId|passwordHash/);
    }
  });
});

describe('T48: staff routes', () => {
  it('a writer gets 404 on staff routes however the path is written', async () => {
    await writer('target');
    const sara = await writer('sara');
    const target = await idOf('target');
    for (const path of [
      '/api/ADMIN/accounts', '/api/admin/accounts/', '/api/Admin/posts', `/api/ADMIN/accounts/${target}/suspend`,
      `/api/admin/accounts/${target}/suspend/`, `/api/admin/accounts/${target.toUpperCase()}/SUSPEND`,
    ]) {
      const res = path.includes('suspend') ? await sara.post(path) : await sara.get(path);
      expect([path, res.status]).toEqual([path, 404]);
    }
    expect((await User.findById(target).lean())!.suspended).toBe(false);
  });

  it('an admin cannot suspend another admin or themselves, by id in any casing', async () => {
    const boss = await admin('boss');
    await admin('other');
    for (const id of [await idOf('other'), (await idOf('other')).toUpperCase(), await idOf('boss')]) {
      expect((await boss.post(`/api/admin/accounts/${id}/suspend`)).status).toBe(400);
    }
    expect(await User.countDocuments({ suspended: true })).toBe(0);
  });

  it('an admin gets no more than a writer on writers\' own routes: drafts and trash stay private', async () => {
    const boss = await admin('boss');
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'Private', slug: '', markdown: 'x' })).body.post;
    expect((await boss.get(`/api/posts/${id}`)).status).toBe(404);
    expect((await boss.post(`/api/posts/${id}/publish`)).status).toBe(404);
    expect((await boss.post(`/api/posts/${id}/trash`)).status).toBe(404);
    expect((await boss.post(`/api/admin/posts/${id}/hide`)).status).toBe(404);
    expect(JSON.stringify((await boss.get('/api/admin/posts')).body)).not.toContain('Private');
  });
});

describe('T48: settings belong to their own account', () => {
  it('ignores any other account named in the body or query', async () => {
    const sara = await writer('sara');
    await writer('tom');
    const tomId = await idOf('tom');
    const account = (await sara.get(`/api/settings?userId=${tomId}&id=${tomId}`)).body.account;
    expect(account.username).toBe('sara');
    const tomHash = (await User.findById(tomId).lean())!.passwordHash;
    await sara.post(`/api/settings/password?userId=${tomId}`, { currentPassword: 'right password', newPassword: 'another password', userId: tomId });
    expect((await User.findById(tomId).lean())!.passwordHash).toBe(tomHash);
    await sara.post(`/api/settings/delete-account?userId=${tomId}`, { password: 'another password', userId: tomId });
    expect(await User.exists({ _id: tomId })).not.toBeNull();
    expect(await User.exists({ username: 'sara' })).toBeNull();
  });
});

describe('T48: logged-out requests to every logged-in route', () => {
  it('answers 401 (writer routes) or 404 (staff routes) to a visitor holding a valid CSRF token, and changes nothing', async () => {
    const sara = await writer('sara');
    const id = await publish(sara, 'Kept');
    const saraId = await idOf('sara');
    const visitor = await browser(app);
    const writerRoutes = [
      ['get', '/api/posts/mine'], ['get', '/api/posts/trash'], ['post', '/api/posts'], ['get', `/api/posts/${id}`],
      ['put', `/api/posts/${id}`], ['post', `/api/posts/${id}/publish`], ['post', `/api/posts/${id}/unpublish`],
      ['post', `/api/posts/${id}/trash`], ['post', `/api/posts/${id}/restore`], ['get', '/api/settings'],
      ['post', '/api/settings/password'], ['post', '/api/settings/delete-account'], ['get', '/api/POSTS/mine'], ['get', '/api/posts/mine/'],
    ] as const;
    for (const [method, path] of writerRoutes) {
      const res = await send(visitor, method, path, { title: 'x', slug: '', markdown: 'x', password: 'right password' });
      expect([method, path, res.status]).toEqual([method, path, 401]);
    }
    for (const path of ['/api/admin/accounts', '/api/admin/posts', `/api/admin/accounts/${saraId}/suspend`, `/api/admin/posts/${id}/hide`]) {
      const res = path.includes('/hide') || path.includes('/suspend') ? await visitor.post(path) : await visitor.get(path);
      expect([path, res.status]).toEqual([path, 404]);
    }
    expect((await Post.findById(id).lean())!).toMatchObject({ status: 'published', hidden: false, deletedAt: null });
    expect(await Post.countDocuments()).toBe(1);
  });
});

