// Starts the API: loads .env, checks settings, connects to MongoDB, listens.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './config/env.ts';
import { connectDb } from './db/connect.ts';
import { createApp } from './app.ts';
import { resendSender } from './email/sender.ts';
import { logger, errorDetail } from './lib/logger.ts';
import { warnIfNoTrustedProxy } from './auth/sourceLimits.ts';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

try {
  const env = loadEnv();
  await connectDb(env.MONGODB_URI);
  const app = await createApp(env, resendSender(env.RESEND_API_KEY, env.EMAIL_FROM));
  warnIfNoTrustedProxy(app, env.NODE_ENV);
  app.listen(env.PORT, () => logger.info('API started', { port: env.PORT }));
} catch (err) {
  logger.error('API failed to start', errorDetail(err));
  process.exit(1);
}
