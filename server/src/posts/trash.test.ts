import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post, TRASH_DAYS } from './model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

async function writer(username: string) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password: 'right password' });
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

async function publishedPost(agent: Awaited<ReturnType<typeof writer>>, title = 'Hello world') {
  const created = await agent.post('/api/posts', { title, markdown: 'Some text' });
  await agent.post(`/api/posts/${created.body.post.id}/publish`);
  return created.body.post.id as string;
}

describe('trash and restore', () => {
  it('takes a trashed post off My posts and public pages, lists it in Trash, and restores it as a draft with its slug', async () => {
    const sara = await writer('sara');
    const id = await publishedPost(sara);
    expect((await sara.get('/api/writers/sara/posts/hello-world')).status).toBe(200);

    expect((await sara.post(`/api/posts/${id}/trash`)).status).toBe(204);
    expect((await sara.get('/api/posts/mine')).body.total).toBe(0);
    expect((await sara.get(`/api/posts/${id}`)).status).toBe(404);
    expect((await sara.get('/api/writers/sara/posts/hello-world')).status).toBe(404);
    expect((await sara.get('/api/feed')).body.posts).toHaveLength(0);
    const trash = await sara.get('/api/posts/trash');
    expect(trash.body).toMatchObject({ total: 1, posts: [{ id, title: 'Hello world' }] });
    expect(Date.parse(trash.body.posts[0].deletedAt)).toBeGreaterThan(Date.now() - 60_000);

    const restored = await sara.post(`/api/posts/${id}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body.post).toMatchObject({ id, slug: 'hello-world', status: 'draft' });
    expect((await sara.get('/api/posts/trash')).body.total).toBe(0);
    expect((await sara.get('/api/writers/sara/posts/hello-world')).status).toBe(404);
    expect((await sara.get('/api/posts/mine')).body.total).toBe(1);
  });

  it("refuses another writer's trash and restore with 404 and changes nothing", async () => {
    const sara = await writer('sara');
    const omar = await writer('omar');
    const id = await publishedPost(sara);
    expect((await omar.post(`/api/posts/${id}/trash`)).status).toBe(404);
    expect((await Post.findById(id))!.deletedAt).toBeNull();

    await sara.post(`/api/posts/${id}/trash`);
    expect((await omar.post(`/api/posts/${id}/restore`)).status).toBe(404);
    expect((await omar.get('/api/posts/trash')).body.total).toBe(0);
    expect((await Post.findById(id))!.deletedAt).not.toBeNull();
  });

  it('answers 404 for a bad id, a post already in the trash, or restoring one that is not', async () => {
    const sara = await writer('sara');
    const id = await publishedPost(sara);
    expect((await sara.post('/api/posts/nope/trash')).status).toBe(404);
    expect((await sara.post(`/api/posts/${id}/restore`)).status).toBe(404);
    await sara.post(`/api/posts/${id}/trash`);
    expect((await sara.post(`/api/posts/${id}/trash`)).status).toBe(404);
  });

  it('refuses a visitor and a request without the CSRF token', async () => {
    const sara = await writer('sara');
    const id = await publishedPost(sara);
    const visitor = await browser(app);
    expect((await visitor.get('/api/posts/trash')).status).toBe(401);
    expect((await sara.post(`/api/posts/${id}/trash`, {}, {})).status).toBe(403);
    expect((await Post.findById(id))!.deletedAt).toBeNull();
  });

  it('keeps the trashed slug taken, so a new post gets -2 and the restore never clashes', async () => {
    const sara = await writer('sara');
    const id = await publishedPost(sara);
    await sara.post(`/api/posts/${id}/trash`);
    const next = await sara.post('/api/posts', { title: 'Hello world' });
    expect(next.body.post.slug).toBe('hello-world-2');
    expect((await sara.post(`/api/posts/${id}/restore`)).body.post.slug).toBe('hello-world');
  });

  it('has a TTL index on deletedAt of 30 days, which skips posts that are not trashed', async () => {
    await Post.syncIndexes();
    const ttl = (await Post.collection.indexes()).find((i) => i.key.deletedAt === 1);
    expect(TRASH_DAYS).toBe(30);
    expect(ttl?.expireAfterSeconds).toBe(30 * 24 * 60 * 60);
    // MongoDB's TTL monitor only removes documents whose field is a date; a live post keeps deletedAt null.
    const sara = await writer('sara');
    const id = await publishedPost(sara);
    expect((await Post.findById(id))!.deletedAt).toBeNull();
  });

  it('refuses a bad page number for the trash', async () => {
    const sara = await writer('sara');
    expect((await sara.get('/api/posts/trash?page=0')).status).toBe(400);
  });
});
