import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post } from './model.ts';
import { User } from '../users/model.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 12));

async function writer(username: string, suspended = false) {
  return User.create({ username, email: `${username}@example.com`, passwordHash: 'x', suspended });
}

/** A post stored straight in the database: published on day `n` unless `extra` says otherwise. */
async function post(userId: mongoose.Types.ObjectId, slug: string, n: number, extra: object = {}) {
  return Post.create({ userId, title: `Title ${slug}`, slug, markdown: 'text', excerpt: `Excerpt ${slug}`, status: 'published', firstPublishedAt: day(n), ...extra });
}

const get = (path: string) => request(app).get(path);
const slugs = (res: request.Response) => res.body.posts.map((p: { slug: string }) => p.slug);

describe('Home feed', () => {
  it('lists only published, not-hidden, not-trashed posts of active writers, newest first by first-published date', async () => {
    const sara = await writer('sara');
    const tom = await writer('tom', true);
    await post(sara._id, 'old', 1);
    await post(sara._id, 'new', 5);
    await post(sara._id, 'middle', 3);
    await post(sara._id, 'draft', 6, { status: 'draft', firstPublishedAt: null });
    await post(sara._id, 'hidden', 7, { hidden: true });
    await post(sara._id, 'trashed', 8, { deletedAt: new Date() });
    await post(tom._id, 'suspended', 9);

    const res = await get('/api/feed');
    expect(res.status).toBe(200);
    expect(slugs(res)).toEqual(['new', 'middle', 'old']);
    expect(res.body).toMatchObject({ page: 1, pageSize: 20, total: 3 });
    expect(res.body.posts[0]).toEqual({ title: 'Title new', slug: 'new', excerpt: 'Excerpt new', username: 'sara', firstPublishedAt: day(5).toISOString() });
  });

  it('loads 20 a page, and page 2 has the next ones', async () => {
    const sara = await writer('sara');
    for (let n = 1; n <= 25; n++) await post(sara._id, `p${n}`, n);

    const first = await get('/api/feed');
    expect(first.body.posts).toHaveLength(20);
    expect(first.body.total).toBe(25);
    expect(first.body.posts[0].slug).toBe('p25');

    const second = await get('/api/feed?page=2');
    expect(slugs(second)).toEqual(['p5', 'p4', 'p3', 'p2', 'p1']);
  });

  it('drops a writer’s posts at once when they are suspended', async () => {
    const sara = await writer('sara');
    await post(sara._id, 'hello', 1);
    expect(slugs(await get('/api/feed'))).toEqual(['hello']);
    await User.updateOne({ _id: sara._id }, { suspended: true });
    expect(slugs(await get('/api/feed'))).toEqual([]);
  });

  it('refuses a bad page number with 400', async () => {
    for (const page of ['0', '-1', 'abc', '1.5']) {
      const res = await get(`/api/feed?page=${page}`);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Use a page number of 1 or more.');
    }
  });
});

describe('query count', () => {
  let commands = 0;
  beforeEach(() => {
    commands = 0;
    mongoose.set('debug', () => {
      commands++;
    });
  });
  afterEach(() => {
    mongoose.set('debug', false);
  });

  async function countFor(path: string) {
    commands = 0;
    const res = await get(path);
    expect(res.status).toBe(200);
    return commands;
  }

  it('Home with 20 posts from 20 writers runs the same number of queries as with 1', async () => {
    const first = await writer('w0');
    await post(first._id, 'p0', 1);
    const one = await countFor('/api/feed');

    for (let i = 1; i < 20; i++) await post((await writer(`w${i}`))._id, `p${i}`, 1);
    const twenty = await countFor('/api/feed');

    expect((await get('/api/feed')).body.posts).toHaveLength(20);
    expect(one).toBe(1); // one aggregate: posts joined to their writers
    expect(twenty).toBe(one);
  });

  it('a writer page with 20 posts runs the same number of queries as with 1', async () => {
    const sara = await writer('sara');
    await post(sara._id, 'p0', 1);
    const one = await countFor('/api/writers/sara');
    for (let i = 1; i < 20; i++) await post(sara._id, `p${i}`, 1);
    expect(await countFor('/api/writers/sara')).toBe(one);
  });
});

describe('writer page', () => {
  it('lists one writer’s public posts newest first, with their username', async () => {
    const sara = await writer('sara');
    const mei = await writer('mei');
    await post(sara._id, 'a', 1);
    await post(sara._id, 'b', 2);
    await post(sara._id, 'hidden', 3, { hidden: true });
    await post(mei._id, 'other', 4);

    const res = await get('/api/writers/sara');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ username: 'sara', page: 1, pageSize: 20, total: 2 });
    expect(slugs(res)).toEqual(['b', 'a']);
  });

  it('is an empty list for a writer with no published posts', async () => {
    const sara = await writer('sara');
    await post(sara._id, 'draft', 1, { status: 'draft', firstPublishedAt: null });
    const res = await get('/api/writers/sara');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ username: 'sara', posts: [], total: 0 });
  });

  it('is the same 404 for an unknown, a suspended or an over-long username', async () => {
    await post((await writer('tom', true))._id, 'hello', 1);
    for (const name of ['nobody', 'tom', 'x'.repeat(300)]) {
      const res = await get(`/api/writers/${name}`);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Not found' });
    }
  });

  it('refuses a bad page number with 400', async () => {
    await writer('sara');
    expect((await get('/api/writers/sara?page=0')).status).toBe(400);
  });
});
