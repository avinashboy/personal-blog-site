// Starts a throwaway copy of the API on an in-memory MongoDB for the Playwright tests. Never touches Atlas.
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/db/connect.ts';
import { createApp } from '../src/app.ts';
import { logger } from '../src/lib/logger.ts';
import { fakeSender } from '../src/email/fake.ts';
import { makeAdmin } from '../src/admin/service.ts';

const port = Number(process.env.E2E_API_PORT ?? 3100);
const clientOrigin = process.env.E2E_CLIENT_ORIGIN ?? 'http://localhost:5180';

// Every browser test comes from one address, so the per-source limits are raised here (never in the real entry).
const RAISED = { max: 10_000, windowMs: 60_000 };
const E2E_LIMITS = { wrongLogins: RAISED, logins: RAISED, signups: RAISED, forgotPasswords: RAISED };

const mongo = await MongoMemoryServer.create();
await connectDb(mongo.getUri());
const outbox = fakeSender();
const app = await createApp({ CLIENT_ORIGIN: clientOrigin, SESSION_SECRET: randomBytes(32).toString('hex'), APP_URL: clientOrigin }, outbox, E2E_LIMITS);
// Test-only: the browser tests read reset links from here. Outside /api, so the web app can't reach it through its proxy.
app.get('/e2e/emails', (req, res) => {
  res.json(outbox.outbox.filter((e) => e.to === req.query.to));
});
// Test-only stand-in for `npm run make-admin`. A GET, because the app's CSRF check guards every POST.
app.get('/e2e/make-admin', async (req, res) => {
  res.json(await makeAdmin(req.query.email));
});
const server = app.listen(port, () => logger.info('E2E API started', { port }));

async function shutdown() {
  server.close();
  await disconnectDb();
  await mongo.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
