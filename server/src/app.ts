// Builds the Express app: middleware, feature routes, JSON 404 for unknown API paths, and the error handler.
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import type { Env } from './config/env.ts';
import { healthRouter } from './health/routes.ts';
import { logger, errorDetail } from './lib/logger.ts';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) logger.error('Request failed', { method: req.method, path: req.path, ...errorDetail(err) });
  res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : 'Bad request' });
};

export function createApp(env: Pick<Env, 'CLIENT_ORIGIN'>) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '200kb' }));

  const api = express.Router();
  api.use(healthRouter);
  api.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use('/api', api);
  app.use(errorHandler);
  return app;
}
