// Findings from the milestone 2 review (T12). Each test is marked it.fails until its fix task lands.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import mongoose from 'mongoose';
import { Post } from './model.ts';
import { SUFFIX_MAX } from './slug.ts';
import { SLUG_BUSY } from './routes.ts';
import { setOwnPostStatus } from './repository.ts';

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
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

function put(agent: Client, path: string, body: object) {
  return request(app)
    .put(path)
    .send(body)
    .set({ 'X-Forwarded-Proto': 'https', Cookie: agent.cookie(), 'X-CSRF-Token': agent.csrfToken });
}

describe('review M2', () => {
  // T29: publishing checks for a title and text, but "Update post" on a published post saves an empty one and it stays live.
  it('refuses to save a published post with no title or no text, and the public post keeps its words', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'Hello', markdown: 'Some text' })).body.post;
    await sara.post(`/api/posts/${id}/publish`, {});

    const res = await put(sara, `/api/posts/${id}`, { title: '  ', slug: 'hello', markdown: ' \n ' });

    expect(res.status).toBe(400);
    const visitor = await browser(app);
    const pub = await visitor.get('/api/writers/sara/posts/hello');
    expect(pub.body.post).toMatchObject({ title: 'Hello', markdown: 'Some text' });
  });

  it('still saves a published post that keeps its title and text, and a draft may be saved empty', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'Hello', markdown: 'Some text' })).body.post;
    await sara.post(`/api/posts/${id}/publish`, {});
    expect((await put(sara, `/api/posts/${id}`, { title: 'Hello again', slug: 'hello', markdown: 'More' })).status).toBe(200);

    const draft = (await sara.post('/api/posts', { title: 'Draft', markdown: 'x' })).body.post;
    expect((await put(sara, `/api/posts/${draft.id}`, { title: '', slug: 'draft', markdown: '' })).status).toBe(200);
  });

  it('the publish write itself refuses a post emptied after the check', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: '', markdown: '' })).body.post;
    const userId = (await Post.findById(id).lean())!.userId.toString();

    expect(await setOwnPostStatus(userId, id, { status: 'published', firstPublishedAt: new Date() })).toBeNull();
    expect((await Post.findById(id).lean())!.status).toBe('draft');
  });

  // T30: the slug race retries only 3 times, so more than 3 saves at once with the same title fail with 500.
  it('creates 10 posts with the same title sent at the same time, each with its own slug', async () => {
    const sara = await writer('sara');
    const saves = Array.from({ length: 10 }, () => sara.post('/api/posts', { title: 'Same title', markdown: 'x' }));

    const results = await Promise.all(saves);

    expect(results.map((r) => r.status)).toEqual(Array(10).fill(201));
    const slugs = (await Post.find({}).lean()).map((p) => p.slug).sort();
    expect(new Set(slugs).size).toBe(10);
  });

  // T33: each retry rescanned from -2 with one query per taken slug, and running out of retries gave a 500.
  async function takeSlugs(userId: string, count: number) {
    const slugs = ['post', ...Array.from({ length: count - 1 }, (_, i) => `post-${i + 2}`)];
    await Post.insertMany(slugs.map((slug) => ({ userId, slug, title: 'Post' })));
  }

  it('finds a free slug among many taken ones in a few queries', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'x', markdown: 'x' })).body.post;
    const userId = (await Post.findById(id).lean())!.userId.toString();
    await takeSlugs(userId, 200);
    let queries = 0;
    mongoose.set('debug', () => void queries++);

    const res = await sara.post('/api/posts', { title: 'Post', markdown: 'x' });

    mongoose.set('debug', false);
    expect(res.status).toBe(201);
    expect(res.body.post.slug).toBe('post-201');
    expect(queries).toBeGreaterThan(0);
    expect(queries).toBeLessThanOrEqual(5);
  });

  it('answers 409 with a plain message when every suffix is taken', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'x', markdown: 'x' })).body.post;
    const userId = (await Post.findById(id).lean())!.userId.toString();
    await takeSlugs(userId, SUFFIX_MAX);

    const res = await sara.post('/api/posts', { title: 'Post', markdown: 'x' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: SLUG_BUSY, fields: { slug: SLUG_BUSY } });
    expect(await Post.countDocuments({ userId })).toBe(SUFFIX_MAX + 1);
  });
});
