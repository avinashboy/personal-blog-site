// CSRF: every request that changes something must echo the session's token in the X-CSRF-Token header.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Session, SessionData } from 'express-session';
import { logger } from '../lib/logger.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_HEADER = 'x-csrf-token';
/** Tells the client its token is stale, so it can fetch the current one and try again once. */
export const CSRF_ERROR_CODE = 'csrf';

export function issueCsrfToken(session: Session & Partial<SessionData>): string {
  session.csrfToken ??= randomBytes(32).toString('base64url');
  return session.csrfToken;
}

function sameToken(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const csrfProtection: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const expected = req.session?.csrfToken;
  const given = req.get(CSRF_HEADER);
  if (expected && given && sameToken(expected, given)) return next();
  logger.warn('CSRF token missing or wrong', { method: req.method, path: req.path });
  res.status(403).json({ error: 'Your session has expired. Reload the page and try again.', code: CSRF_ERROR_CODE });
};
