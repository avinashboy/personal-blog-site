// Guards staff API routes: anyone but a logged-in, active admin gets 404, so the staff area's existence isn't revealed.
import type { RequestHandler } from 'express';
import { toPublicUser } from '../users/repository.ts';
import { sessionUser } from './session.ts';

export const requireAdmin: RequestHandler = async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user || user.suspended || user.role !== 'admin') {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  req.user = toPublicUser(user);
  next();
};
