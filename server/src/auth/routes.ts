// HTTP routes for accounts: who is logged in (plus the CSRF token), and sign up.
import { Router } from 'express';
import { signUp } from './service.ts';
import { issueCsrfToken } from './csrf.ts';
import { regenerate } from './session.ts';
import { findUserById, toPublicUser } from '../users/repository.ts';
import { logger } from '../lib/logger.ts';

export const authRouter = Router();

authRouter.get('/auth/session', async (req, res) => {
  const user = req.session.userId ? await findUserById(req.session.userId) : null;
  const active = user && !user.suspended ? toPublicUser(user) : null;
  res.json({ user: active, csrfToken: issueCsrfToken(req.session) });
});

authRouter.post('/auth/signup', async (req, res) => {
  const result = await signUp(req.body);
  if (!result.ok) {
    const status = result.reason === 'taken' ? 409 : 400;
    res.status(status).json({ error: 'Check the fields marked below.', fields: result.fields });
    return;
  }
  await regenerate(req);
  req.session.userId = result.user.id;
  logger.info('Account created', { userId: result.user.id });
  res.status(201).json({ user: result.user, csrfToken: issueCsrfToken(req.session) });
});
