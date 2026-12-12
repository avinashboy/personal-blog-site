// CSRF: every request that changes something must echo its token in the X-CSRF-Token header. A stored session keeps the
// token; a visitor without one keeps it in an HttpOnly cookie instead, so a visit never stores a session (T55).
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { logger } from '../lib/logger.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_HEADER = 'x-csrf-token';
/** Tells the client its token is stale, so it can fetch the current one and try again once. */
export const CSRF_ERROR_CODE = 'csrf';

const VISITOR_COOKIE = 'plainpost.csrf';
const TOKEN_PATTERN = /^[\w-]{43}$/; // 32 random bytes in base64url
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const newToken = () => randomBytes(32).toString('base64url');

/** The visitor's token from its cookie, if well formed. */
function visitorToken(req: Request): string | undefined {
  const value = /(?:^|;\s*)plainpost\.csrf=([^;]*)/.exec(req.get('cookie') ?? '')?.[1];
  return value && TOKEN_PATTERN.test(value) ? value : undefined;
}

/** A logged-in (or already stored) session keeps its token in the session; anyone else gets it in the visitor cookie. */
function hasStoredToken(req: Request): boolean {
  return Boolean(req.session.userId || req.session.csrfToken);
}

export function issueCsrfToken(req: Request, res: Response): string {
  if (hasStoredToken(req)) return (req.session.csrfToken ??= newToken());
  const token = visitorToken(req) ?? newToken();
  res.cookie(VISITOR_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: THIRTY_DAYS_MS });
  return token;
}

function sameToken(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const csrfProtection: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const expected = req.session && hasStoredToken(req) ? req.session.csrfToken : visitorToken(req);
  const given = req.get(CSRF_HEADER);
  if (expected && given && sameToken(expected, given)) return next();
  logger.warn('CSRF token missing or wrong', { method: req.method, path: req.path });
  res.status(403).json({ error: 'Your session has expired. Reload the page and try again.', code: CSRF_ERROR_CODE });
};
