// Login sessions: kept server-side in MongoDB, referenced by an HttpOnly, Secure, SameSite cookie, 30 days from last use.
import session, { type Session, type SessionData } from 'express-session';
import { MongoStore } from 'connect-mongo';
import mongoose from 'mongoose';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
  }
}

export const SESSION_COOKIE = 'plainpost.sid';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Resolves once the store's expiry index exists, so no store setup is still running when the connection closes. */
export async function sessionMiddleware(secret: string) {
  const store = MongoStore.create({ client: mongoose.connection.getClient(), ttl: THIRTY_DAYS_MS / 1000 });
  await store.collectionP;
  return session({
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
}

type ReqSession = Session & Partial<SessionData>;

/** A fresh session id on login, so an id planted before login is worthless afterwards. */
export function regenerate(req: { session: ReqSession }): Promise<void> {
  return new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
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
