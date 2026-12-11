import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post } from './model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);
const originalTz = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTz;
});

type Client = Awaited<ReturnType<typeof browser>>;

async function writer(username: string): Promise<Client> {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: 'right password' });
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

function put(agent: Client, path: string, body: object) {
  return request(app)
    .put(path)
    .send(body)
    .set({ 'X-Forwarded-Proto': 'https', Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken });
}

describe('saving drafts', () => {
  it('creates a draft on the first save and updates it on the next, storing the excerpt', async () => {
    const sara = await writer('sara');
    const created = await sara.post('/api/posts', { title: 'My First Post', slug: '', markdown: '# Hi\n\nSome **text**.' });
    expect(created.status).toBe(201);
    const { id } = created.body.post;
    expect(created.body.post).toMatchObject({ title: 'My First Post', slug: 'my-first-post', status: 'draft', hidden: false, excerpt: 'Hi Some text.' });

    const updated = await put(sara, `/api/posts/${id}`, { title: 'My First Post', slug: 'my-first-post', markdown: 'Changed' });
    expect(updated.status).toBe(200);
    expect(updated.body.post).toMatchObject({ id, markdown: 'Changed', excerpt: 'Changed' });
    expect(await Post.countDocuments()).toBe(1);

    const read = await sara.get(`/api/posts/${id}`);
    expect(read.body.post.markdown).toBe('Changed');
  });

  it('saves a draft with an empty title as "untitled"', async () => {
    const sara = await writer('sara');
    const a = await sara.post('/api/posts', {});
    const b = await sara.post('/api/posts', { title: '' });
    expect(a.body.post).toMatchObject({ title: '', slug: 'untitled' });
    expect(b.body.post.slug).toBe('untitled-2');
  });

  it('refuses a 201-character title or 100,001-character text and saves nothing', async () => {
    const sara = await writer('sara');
    const longTitle = await sara.post('/api/posts', { title: 'x'.repeat(201) });
    expect(longTitle.status).toBe(400);
    expect(longTitle.body.fields.title).toBe('Use 200 characters or fewer for the title.');
    const longText = await sara.post('/api/posts', { markdown: 'x'.repeat(100_001) });
    expect(longText.status).toBe(400);
    expect(longText.body.fields.markdown).toBe('Use 100,000 characters or fewer for the text.');
    expect(await Post.countDocuments()).toBe(0);

    const ok = await sara.post('/api/posts', { title: 'x'.repeat(200), markdown: 'é'.repeat(100_000) });
    expect(ok.status).toBe(201);
    const tooLong = await put(sara, `/api/posts/${ok.body.post.id}`, { markdown: 'x'.repeat(100_001) });
    expect(tooLong.status).toBe(400);
    expect((await Post.findById(ok.body.post.id))!.markdown).toBe('é'.repeat(100_000));
  });

  it('refuses wrong types and ignores fields a save may not set', async () => {
    const sara = await writer('sara');
    expect((await sara.post('/api/posts', { title: 5 })).status).toBe(400);
    const res = await sara.post('/api/posts', { title: 'T', status: 'published', hidden: true, userId: '000000000000000000000000' });
    expect(res.body.post).toMatchObject({ status: 'draft', hidden: false });
  });

  it('needs a login and the CSRF token', async () => {
    const visitor = await browser(app);
    expect((await visitor.get('/api/posts/mine')).status).toBe(401);
    expect((await visitor.post('/api/posts', { title: 'x' })).status).toBe(401);
    const sara = await writer('sara');
    expect((await sara.post('/api/posts', { title: 'x' }, {})).status).toBe(403);
  });
});

describe('slugs', () => {
  it('refuses invalid characters', async () => {
    const sara = await writer('sara');
    for (const slug of ['Has Caps', 'spaces here', 'ünï', '---', 'a'.repeat(101)]) {
      const res = await sara.post('/api/posts', { title: 'T', slug });
      expect(res.status, slug).toBe(400);
      expect(res.body.fields.slug).toBe('Use only lowercase letters, numbers and -, up to 100 characters.');
    }
  });

  it('keeps an edited slug, and gives a duplicate -2, -3', async () => {
    const sara = await writer('sara');
    expect((await sara.post('/api/posts', { title: 'Hello', slug: 'my-own-link' })).body.post.slug).toBe('my-own-link');
    expect((await sara.post('/api/posts', { title: 'Hello' })).body.post.slug).toBe('hello');
    expect((await sara.post('/api/posts', { title: 'Hello' })).body.post.slug).toBe('hello-2');
    expect((await sara.post('/api/posts', { title: 'Other', slug: 'hello' })).body.post.slug).toBe('hello-3');
  });

  it('keeps a post its own slug when it is saved again', async () => {
    const sara = await writer('sara');
    await sara.post('/api/posts', { title: 'Hello' });
    const second = (await sara.post('/api/posts', { title: 'Hello' })).body.post;
    const again = await put(sara, `/api/posts/${second.id}`, { title: 'Hello', slug: 'hello-2', markdown: 'more' });
    expect(again.body.post.slug).toBe('hello-2');
  });

  it("counts a trashed post's slug as taken, but not another writer's", async () => {
    const sara = await writer('sara');
    const tom = await writer('tom');
    const first = (await sara.post('/api/posts', { title: 'Hello' })).body.post;
    await Post.updateOne({ _id: first.id }, { deletedAt: new Date() });
    expect((await sara.post('/api/posts', { title: 'Hello' })).body.post.slug).toBe('hello-2');
    expect((await tom.post('/api/posts', { title: 'Hello' })).body.post.slug).toBe('hello');
  });
});

describe("another writer's posts", () => {
  it("gives Sara 404 for opening, saving or listing Tom's draft", async () => {
    const tom = await writer('tom');
    const sara = await writer('sara');
    const draft = (await tom.post('/api/posts', { title: 'Secret', markdown: 'private' })).body.post;

    expect((await sara.get(`/api/posts/${draft.id}`)).status).toBe(404);
    const save = await put(sara, `/api/posts/${draft.id}`, { title: 'Mine now', markdown: 'x' });
    expect(save.status).toBe(404);
    expect((await sara.get('/api/posts/mine')).body.posts).toEqual([]);
    expect((await Post.findById(draft.id))!.title).toBe('Secret');
  });

  it('gives 404 for a missing, malformed or trashed id', async () => {
    const sara = await writer('sara');
    const post = (await sara.post('/api/posts', { title: 'T' })).body.post;
    expect((await sara.get('/api/posts/not-an-id')).status).toBe(404);
    expect((await put(sara, '/api/posts/000000000000000000000000', { title: 'x' })).status).toBe(404);
    await Post.updateOne({ _id: post.id }, { deletedAt: new Date() });
    expect((await sara.get(`/api/posts/${post.id}`)).status).toBe(404);
  });
});

describe('ids (Guessable IDs)', () => {
  it('uses ids that are not counting numbers, and an id changed by one finds nothing', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'T' })).body.post;
    expect(id).toMatch(/^[0-9a-f]{24}$/);
    expect(id).not.toMatch(/^\d+$/);
    const last = parseInt(id.slice(-1), 16);
    const neighbour = id.slice(0, -1) + ((last + 1) % 16).toString(16);
    expect((await sara.get(`/api/posts/${neighbour}`)).status).toBe(404);
    expect((await sara.get('/api/posts/1')).status).toBe(404);
  });
});

describe('times (Store times in UTC)', () => {
  it('stores times in UTC: saved in one time zone and read in another, both are the same moment', async () => {
    const sara = await writer('sara');
    process.env.TZ = 'America/New_York';
    const before = Date.now();
    const saved = (await sara.post('/api/posts', { title: 'T' })).body.post;
    process.env.TZ = 'Asia/Tokyo';
    const read = (await sara.get(`/api/posts/${saved.id}`)).body.post;

    expect(saved.createdAt).toMatch(/Z$/);
    expect(read.createdAt).toBe(saved.createdAt);
    expect(new Date(read.createdAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
    const raw = await Post.collection.findOne({});
    expect(raw!.createdAt.toISOString()).toBe(saved.createdAt);
  });
});

describe('the rail list', () => {
  it("lists only the writer's own, not-trashed posts, newest first, without their text", async () => {
    const sara = await writer('sara');
    const tom = await writer('tom');
    await sara.post('/api/posts', { title: 'Older' });
    const trashed = (await sara.post('/api/posts', { title: 'Gone' })).body.post;
    await sara.post('/api/posts', { title: 'Newer', markdown: 'body' });
    await tom.post('/api/posts', { title: 'Toms' });
    await Post.updateOne({ _id: trashed.id }, { deletedAt: new Date() });

    const { posts } = (await sara.get('/api/posts/mine')).body;
    expect(posts.map((p: { title: string }) => p.title)).toEqual(['Newer', 'Older']);
    expect(posts[0]).toMatchObject({ status: 'draft', hidden: false });
    expect(posts[0].markdown).toBeUndefined();
  });
});

describe('publishing', () => {
  async function draft(agent: Client, body: object) {
    return (await agent.post('/api/posts', body)).body.post as { id: string };
  }

  it('publishes, unpublishes and publishes again, keeping the first-published date', async () => {
    const sara = await writer('sara');
    const { id } = await draft(sara, { title: 'Hello', markdown: 'Some text' });

    const published = await sara.post(`/api/posts/${id}/publish`, {});
    expect(published.status).toBe(200);
    expect(published.body.post.status).toBe('published');
    const first = published.body.post.firstPublishedAt;
    expect(first).toEqual(expect.any(String));

    const unpublished = await sara.post(`/api/posts/${id}/unpublish`, {});
    expect(unpublished.status).toBe(200);
    expect(unpublished.body.post).toMatchObject({ status: 'draft', firstPublishedAt: first });

    await new Promise((r) => setTimeout(r, 5));
    const again = await sara.post(`/api/posts/${id}/publish`, {});
    expect(again.body.post).toMatchObject({ status: 'published', firstPublishedAt: first });
  });

  it('refuses to publish without a title or without text (400) and leaves the post a draft', async () => {
    const sara = await writer('sara');
    const noTitle = await draft(sara, { title: '', markdown: 'text' });
    const noText = await draft(sara, { title: 'Title', markdown: '  \n ' });

    const a = await sara.post(`/api/posts/${noTitle.id}/publish`, {});
    expect(a.status).toBe(400);
    expect(a.body).toMatchObject({ error: 'Add a title to publish', fields: { title: 'Add a title to publish' } });
    const b = await sara.post(`/api/posts/${noText.id}/publish`, {});
    expect(b.status).toBe(400);
    expect(b.body.fields).toEqual({ markdown: 'Add some text to publish' });
    expect(await Post.countDocuments({ status: 'published' })).toBe(0);
  });

  it('Update post on a published post changes it at once and keeps one copy', async () => {
    const sara = await writer('sara');
    const { id } = await draft(sara, { title: 'Hello', markdown: 'v1' });
    await sara.post(`/api/posts/${id}/publish`, {});
    const updated = await put(sara, `/api/posts/${id}`, { title: 'Hello', slug: 'hello', markdown: 'v2' });
    expect(updated.body.post).toMatchObject({ status: 'published', markdown: 'v2' });
    expect(await Post.countDocuments()).toBe(1);
    expect((await Post.findById(id).lean())?.markdown).toBe('v2');
  });

  it("refuses another writer's publish and unpublish with 404 and changes nothing", async () => {
    const sara = await writer('sara');
    const tom = await writer('tom');
    const { id } = await draft(sara, { title: 'Hello', markdown: 'text' });
    expect((await tom.post(`/api/posts/${id}/publish`, {})).status).toBe(404);
    await sara.post(`/api/posts/${id}/publish`, {});
    expect((await tom.post(`/api/posts/${id}/unpublish`, {})).status).toBe(404);
    expect((await Post.findById(id).lean())?.status).toBe('published');
    expect((await tom.post('/api/posts/not-an-id/publish', {})).status).toBe(404);
  });

  it('needs a login and the CSRF token', async () => {
    const sara = await writer('sara');
    const { id } = await draft(sara, { title: 'Hello', markdown: 'text' });
    const visitor = await browser(app);
    expect((await visitor.post(`/api/posts/${id}/publish`, {})).status).toBe(401);
    const noToken = await request(app)
      .post(`/api/posts/${id}/publish`)
      .set({ 'X-Forwarded-Proto': 'https', Cookie: sara.cookie() });
    expect(noToken.status).toBe(403);
  });
});

describe('My posts list', () => {
  it('returns 50 a page with the total and the counts line, ignoring a bigger limit', async () => {
    const sara = await writer('sara');
    const me = (await sara.get('/api/auth/session')).body.user.id;
    const base = Date.now();
    await Post.insertMany(
      Array.from({ length: 53 }, (_, i) => ({
        userId: me, title: `Post ${i}`, slug: `post-${i}`, createdAt: new Date(base + i * 1000),
        status: i < 3 ? 'published' : 'draft', hidden: i === 0,
      })),
    );
    const one = (await sara.get('/api/posts/mine?limit=1000')).body;
    expect(one.posts).toHaveLength(50);
    expect(one).toMatchObject({ page: 1, pageSize: 50, total: 53, counts: { published: 2, drafts: 50, hidden: 1 } });
    expect(one.posts[0].title).toBe('Post 52');
    const two = (await sara.get('/api/posts/mine?page=2')).body;
    expect(two.posts.map((p: { title: string }) => p.title)).toEqual(['Post 2', 'Post 1', 'Post 0']);
  });

  it('refuses a page that is not a positive number (400)', async () => {
    const sara = await writer('sara');
    expect((await sara.get('/api/posts/mine?page=0')).status).toBe(400);
    expect((await sara.get('/api/posts/mine?page=abc')).status).toBe(400);
  });
});
