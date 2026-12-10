// Guards API routes for logged-in writers: a visitor, or a session whose account is gone or suspended, gets 401.
import type { RequestHandler } from 'express';
import { findUserById, toPublicUser, type PublicUser } from '../users/repository.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

export const requireUser: RequestHandler = async (req, res, next) => {
  const user = req.session.userId ? await findUserById(req.session.userId) : null;
  if (!user || user.suspended) {
    res.status(401).json({ error: 'Please log in to continue.' });
    return;
  }
  req.user = toPublicUser(user);
  next();
};
