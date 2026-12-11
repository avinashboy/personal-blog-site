import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post } from './model.ts';
import { User } from '../users/model.ts';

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

/** Sara writes a post with this title and publishes it; returns its id. */
async function published(title = 'Hello world', markdown = 'Some **text**.') {
  const sara = await writer('sara');
  const { id } = (await sara.post('/api/posts', { title, slug: '', markdown })).body.post;
  expect((await sara.post(`/api/posts/${id}/publish`)).status).toBe(200);
  return { sara, id };
}

const read = (path = '/api/writers/sara/posts/hello-world') => request(app).get(path);

describe('the public post', () => {
  it('shows a published post to a visitor with no login', async () => {
    await published();
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.body.post).toMatchObject({ title: 'Hello world', slug: 'hello-world', markdown: 'Some **text**.', username: 'sara' });
    expect(res.body.post).not.toHaveProperty('userId');
  });

  it('stores the first-published date in UTC and sends it as a UTC ISO string', async () => {
    const { id } = await published();
    const stored = await Post.findById(id).lean();
    expect(stored!.firstPublishedAt).toBeInstanceOf(Date);
    expect((await read()).body.post.firstPublishedAt).toBe(stored!.firstPublishedAt!.toISOString());
    expect((await read()).body.post.firstPublishedAt).toMatch(/Z$/);
  });

  it('is the same 404 for a missing post, a missing writer, a draft, a trashed, a hidden post and a suspended writer', async () => {
    const { sara, id } = await published();
    const notFound = async (path?: string) => {
      const res = await read(path);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Not found' });
    };
    await notFound('/api/writers/sara/posts/nope');
    await notFound('/api/writers/nobody/posts/hello-world');
    await notFound(`/api/writers/sara/posts/${'x'.repeat(300)}`);

    await Post.updateOne({ _id: id }, { hidden: true });
    await notFound();
    await Post.updateOne({ _id: id }, { hidden: false, deletedAt: new Date() });
    await notFound();
    await Post.updateOne({ _id: id }, { deletedAt: null });
    await User.updateOne({ username: 'sara' }, { suspended: true });
    await notFound();
    await User.updateOne({ username: 'sara' }, { suspended: false });
    expect((await read()).status).toBe(200);

    // The writer's own draft is not public either, even to the writer.
    await sara.post(`/api/posts/${id}/unpublish`);
    await notFound();
    expect((await sara.get('/api/writers/sara/posts/hello-world')).status).toBe(404);
  });
});
