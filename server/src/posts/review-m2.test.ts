// Findings from the milestone 2 review (T12). Each test is marked it.fails until its fix task lands.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { browser, clearDb, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post } from './model.ts';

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
  it.fails('refuses to save a published post with no title or no text, and the public post keeps its words', async () => {
    const sara = await writer('sara');
    const { id } = (await sara.post('/api/posts', { title: 'Hello', markdown: 'Some text' })).body.post;
    await sara.post(`/api/posts/${id}/publish`, {});

    const res = await put(sara, `/api/posts/${id}`, { title: '  ', slug: 'hello', markdown: ' \n ' });

    expect(res.status).toBe(400);
    const visitor = await browser(app);
    const pub = await visitor.get('/api/writers/sara/posts/hello');
    expect(pub.body.post).toMatchObject({ title: 'Hello', markdown: 'Some text' });
  });

  // T30: the slug race retries only 3 times, so more than 3 saves at once with the same title fail with 500.
  it.fails('creates 10 posts with the same title sent at the same time, each with its own slug', async () => {
    const sara = await writer('sara');
    const saves = Array.from({ length: 10 }, () => sara.post('/api/posts', { title: 'Same title', markdown: 'x' }));

    const results = await Promise.all(saves);

    expect(results.map((r) => r.status)).toEqual(Array(10).fill(201));
    const slugs = (await Post.find({}).lean()).map((p) => p.slug).sort();
    expect(new Set(slugs).size).toBe(10);
  });
});
