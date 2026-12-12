// Login sessions: kept server-side in MongoDB, referenced by an HttpOnly, Secure, SameSite cookie, 30 days from last use.
import session, { type Session, type SessionData } from 'express-session';
import { MongoStore } from 'connect-mongo';
import mongoose from 'mongoose';
import { logger } from '../lib/logger.ts';
import type { UserDoc } from '../users/model.ts';
import { findUserById } from '../users/repository.ts';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
    /** When this login started (ms since epoch); the session ends SESSION_MAX_AGE_MS later however often it is used. */
    loginAt?: number;
    /** The account's password version this login was made with; the session is worthless once the account's has moved on (new password or suspension). */
    passwordVersion?: number;
  }
}

export const SESSION_COOKIE = 'plainpost.sid';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
/** A login's total lifetime from log in, so a stolen cookie cannot be kept alive forever by rolling renewal. */
export const SESSION_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * A session ended (password change, reset, suspension, account deletion) while one of its requests was in flight has
 * nothing left to keep alive: that touch is a no-op, and the browser's next request gets 401. Other store errors still fail.
 */
class SessionStore extends MongoStore {
  /**
   * A login past its total age (or from before ages were kept) is removed and read as no session, so the request goes
   * on as a fresh visitor's and nothing new is stored for it.
   */
  override get(sid: string, callback: (err: unknown, session?: SessionData | null) => void): void {
    super.get(sid, (err, sess) => {
      const aged = sess?.userId && !(sess.loginAt && Date.now() - sess.loginAt <= SESSION_MAX_AGE_MS);
      if (err || !aged) return callback(err, sess);
      logger.info('Login ended at its total age', { userId: sess.userId });
      this.destroy(sid, (destroyErr) => callback(destroyErr, null));
    });
  }

  override touch(sid: string, sess: Parameters<MongoStore['touch']>[1], callback?: (err: unknown) => void): void {
    // shortcut: matches connect-mongo's message text; the T37 test in settings/review-m3.test.ts fails if it changes.
    super.touch(sid, sess, (err) => callback?.(err?.message === 'Unable to find the session to touch' ? null : err));
  }
}

/** Resolves once the store's expiry index exists, so no store setup is still running when the connection closes. */
export async function sessionMiddleware(secret: string) {
  const store = new SessionStore({ client: mongoose.connection.getClient(), ttl: THIRTY_DAYS_MS / 1000 });
  await store.collectionP;
  const handler = session({
    name: SESSION_COOKIE,
    secret,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    // Trust X-Forwarded-Proto from the TLS front door (and the dev proxy) to decide the connection is HTTPS.
    proxy: true,
    cookie: { httpOnly: true, secure: true, sameSite: 'lax', maxAge: THIRTY_DAYS_MS },
  });
  return handler;
}

type ReqSession = Session & Partial<SessionData>;

/** A fresh session id on login, so an id planted before login is worthless afterwards. */
function regenerate(req: { session: ReqSession }): Promise<void> {
  return new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
}

/**
 * Logs `userId` in on a fresh session id with a fresh start time (log in, sign up, reset). `passwordVersion` is the one
 * the password was checked against, not the latest: a log in overtaken by a new password must not count (T64).
 */
export async function startLogin(req: { session: ReqSession }, userId: string, passwordVersion: number): Promise<void> {
  await regenerate(req);
  req.session.userId = userId;
  req.session.passwordVersion = passwordVersion;
  req.session.loginAt = Date.now();
}

/** The account this session is logged in to; null for a visitor, a gone account, or a login made before a new password or a suspension. */
export async function sessionUser(req: { session: ReqSession }): Promise<UserDoc | null> {
  const user = req.session.userId ? await findUserById(req.session.userId) : null;
  // Accounts and sessions stored before versions were kept have none, which counts as 0.
  return user && (user.passwordVersion ?? 0) === (req.session.passwordVersion ?? 0) ? user : null;
}

export function destroy(req: { session: ReqSession }): Promise<void> {
  return new Promise((resolve, reject) => req.session.destroy((err) => (err ? reject(err) : resolve())));
}

/**
 * Ends every stored session of one user, except `keepId` (this browser's). connect-mongo stores each session as a JSON
 * string, so it is matched on its text; a user id is 24 hex characters, safe to put in the pattern as it is.
 */
export async function endSessionsOf(userId: string, keepId?: string): Promise<void> {
  if (!/^[0-9a-f]{24}$/.test(userId)) throw new Error('endSessionsOf needs a user id');
  await mongoose.connection.collection<{ _id: string }>('sessions').deleteMany({
    session: { $regex: `"userId":"${userId}"` },
    ...(keepId && { _id: { $ne: keepId } }),
  });
}
