// Builds the Express app: middleware, feature routes, JSON 404 for unknown API paths, and the error handler.
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import type { Env } from './config/env.ts';
import { healthRouter } from './health/routes.ts';
import { authRouter } from './auth/routes.ts';
import { resetRouter } from './auth/resetRoutes.ts';
import type { EmailSender } from './email/sender.ts';
import { postsRouter } from './posts/routes.ts';
import { publicPostsRouter } from './posts/publicRoutes.ts';
import { settingsRouter } from './settings/routes.ts';
import { adminRouter } from './admin/routes.ts';
import { sessionMiddleware } from './auth/session.ts';
import { csrfProtection } from './auth/csrf.ts';
import { SOURCE_LIMITS, type SourceLimits } from './auth/sourceLimits.ts';
import { ensureRateLimitIndex } from './lib/rateLimit.ts';
import { logger, errorDetail } from './lib/logger.ts';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) logger.error('Request failed', { method: req.method, path: req.path, ...errorDetail(err) });
  res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : 'Bad request' });
};

/** Call after connectDb: sessions are stored through the open MongoDB connection. */
/** `limits` is raised only by the throwaway e2e API, whose tests all come from one address; the real entry keeps the defaults. */
export async function createApp(
  env: Pick<Env, 'CLIENT_ORIGIN' | 'SESSION_SECRET' | 'APP_URL'>, mailer: EmailSender, limits: SourceLimits = SOURCE_LIMITS,
) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '1mb' })); // a 100,000-character post can be 400 kB in UTF-8, more once JSON-escaped
  await ensureRateLimitIndex();
  app.use(await sessionMiddleware(env.SESSION_SECRET));
  app.use(csrfProtection);

  const api = express.Router();
  api.use(healthRouter);
  api.use(authRouter(limits));
  api.use(resetRouter({ mailer, appUrl: env.APP_URL, limits }));
  api.use(publicPostsRouter);
  api.use(postsRouter);
  api.use(settingsRouter);
  api.use(adminRouter);
  api.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use('/api', api);
  app.use(errorHandler);
  return app;
}
