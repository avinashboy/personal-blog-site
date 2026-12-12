// Limits per source (the connection's address, as Express's trust proxy setting gives it; off by default, so a client cannot pick its own).
import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { claim, type Limit } from '../lib/rateLimit.ts';
import { logger } from '../lib/logger.ts';
import { MAX_FAILED_LOGINS, WINDOW_MS } from './lockout.ts';

export interface SourceLimits {
  /** Log in attempts on one email that are not a right password. Below the account lock, so one source alone cannot lock it. */
  wrongLogins: Limit;
}

/** The source window outlasts the account lock's, so clocks a little apart (or API copies) cannot let 4 + 4 misses meet in one lock window. */
const CLOCK_MARGIN_MS = 60 * 1000;

export const SOURCE_LIMITS: SourceLimits = Object.freeze({
  wrongLogins: { max: MAX_FAILED_LOGINS - 1, windowMs: WINDOW_MS + CLOCK_MARGIN_MS },
});

/** `scope` narrows the count (for example to one email), trimmed and lowercased as login does; hashed, so no address is stored in the clear. */
export const sourceKey = (action: string, req: Request, scope = '') =>
  `${action}:${req.ip ?? 'unknown'}:${createHash('sha256').update(scope.trim().toLowerCase()).digest('base64url')}`;

/** Claims one attempt of `action` for this request's source; false (and logged) once the source is past its limit. */
export async function claimForSource(
  action: keyof SourceLimits, req: Request, limits: SourceLimits, scope = '', now = new Date(),
): Promise<boolean> {
  if (await claim(sourceKey(action, req, scope), limits[action], now)) return true;
  logger.warn('Source past its limit', { action, ip: req.ip });
  return false;
}
