import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from './app.ts';
import { startTestApp, stopTestApp, TEST_ORIGIN } from './test/setup.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);

describe('API routes', () => {
  it('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('an unknown /api path returns 404 as JSON, not the React page', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  it('a malformed JSON body returns 400 without the raw error', async () => {
    const res = await request(app).post('/api/health').set('content-type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Bad request' });
  });

  it('allows only the configured client origin', async () => {
    const ok = await request(app).get('/api/health').set('origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const other = await request(app).get('/api/health').set('origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
    expect(other.headers['access-control-allow-origin']).not.toBe('*');
  });
});

describe('createApp', () => {
  // Regression: the session store built its index in the background, and a fast test file closed the
  // connection under it ("MongoClientClosedError" at teardown).
  it('resolves only after the session store has finished its setup', async () => {
    await mongoose.connection.dropCollection('sessions').catch(() => undefined);
    await createApp({ CLIENT_ORIGIN: TEST_ORIGIN, SESSION_SECRET: 'test-session-secret-at-least-32-chars-long' });
    const indexes = await mongoose.connection.collection('sessions').indexes();
    expect(indexes.some((i) => i.key.expires === 1 && i.expireAfterSeconds === 0)).toBe(true);
  });
});
