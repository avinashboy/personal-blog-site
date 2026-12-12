// Guards API routes for logged-in writers: a visitor, or a session whose account is gone or suspended or from before a new password or a suspension, gets 401.
import type { RequestHandler } from 'express';
import { toPublicUser, type PublicUser } from '../users/repository.ts';
import { sessionUser } from './session.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

export const requireUser: RequestHandler = async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user || user.suspended) {
    res.status(401).json({ error: 'Please log in to continue.' });
    return;
  }
  req.user = toPublicUser(user);
  next();
};
