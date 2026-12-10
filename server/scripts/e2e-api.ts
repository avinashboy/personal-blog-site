// Starts a throwaway copy of the API on an in-memory MongoDB for the Playwright tests. Never touches Atlas.
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/db/connect.ts';
import { createApp } from '../src/app.ts';
import { logger } from '../src/lib/logger.ts';

const port = Number(process.env.E2E_API_PORT ?? 3100);
const clientOrigin = process.env.E2E_CLIENT_ORIGIN ?? 'http://localhost:5180';

const mongo = await MongoMemoryServer.create();
await connectDb(mongo.getUri());
const server = createApp({ CLIENT_ORIGIN: clientOrigin }).listen(port, () => logger.info('E2E API started', { port }));

async function shutdown() {
  server.close();
  await disconnectDb();
  await mongo.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
