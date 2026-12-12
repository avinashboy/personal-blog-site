// Test helpers: an in-memory MongoDB, an app wired to it, and a browser-like client that keeps cookies.
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../db/connect.ts';
import { createApp } from '../app.ts';
import { fakeSender } from '../email/fake.ts';

export const TEST_ORIGIN = 'http://localhost:5173';
export const TEST_ENV = { CLIENT_ORIGIN: TEST_ORIGIN, SESSION_SECRET: 'test-session-secret-at-least-32-chars-long', APP_URL: TEST_ORIGIN };
/** Every email the test app sends lands here. */
export const outbox = fakeSender();
let mongo: MongoMemoryServer | undefined;
/** The throwaway database's address, for scripts a test runs. */
export const testDbUri = () => mongo!.getUri();

export async function startTestApp() {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  return createApp(TEST_ENV, outbox);
}

export async function stopTestApp() {
  await disconnectDb();
  await mongo?.stop();
}

export async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

type App = Awaited<ReturnType<typeof startTestApp>>;

/**
 * A browser-like client over HTTPS (as behind the TLS front door) that keeps its cookies and the CSRF token.
 * supertest's own cookie jar drops Secure cookies over its plain-HTTP test socket, so the cookie is carried by hand.
 */
export async function browser(app: App) {
  const jar = new Map<string, string>();
  const cookieHeader = () => [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  const send = async (req: request.Test, headers: Record<string, string> = {}) => {
    const cookie = cookieHeader();
    const res = await req.set({ 'X-Forwarded-Proto': 'https', ...(cookie && { Cookie: cookie }), ...headers });
    const set = (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
    for (const line of set) {
      const [pair] = line.split(';');
      const at = pair!.indexOf('=');
      jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    return res;
  };
  const client: {
    csrfToken: string;
    cookie: () => string;
    get: (path: string) => Promise<request.Response>;
    post: (path: string, body?: object, headers?: Record<string, string>) => Promise<request.Response>;
    put: (path: string, body: object) => Promise<request.Response>;
  } = {
    csrfToken: '',
    cookie: cookieHeader,
    get: (path: string) => send(request(app).get(path)),
    /** POST with this client's CSRF token unless headers say otherwise. */
    post: (path: string, body?: object, headers: Record<string, string> = { 'X-CSRF-Token': client.csrfToken }) =>
      send(request(app).post(path).send(body ?? {}), headers),
    put: (path: string, body: object) => send(request(app).put(path).send(body), { 'X-CSRF-Token': client.csrfToken }),
  };
  client.csrfToken = (await client.get('/api/auth/session')).body.csrfToken;
  return client;
}
