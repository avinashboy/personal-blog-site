// HTTP routes for accounts: who is logged in (plus the CSRF token), sign up, log in and log out.
import { Router } from 'express';
import { logIn, signUp } from './service.ts';
import { issueCsrfToken } from './csrf.ts';
import { destroy, regenerate, SESSION_COOKIE } from './session.ts';
import { findUserById, toPublicUser } from '../users/repository.ts';
import { logger } from '../lib/logger.ts';

export const authRouter = Router();

const LOGIN_REFUSED = {
  // Same message and status for a wrong email and a wrong password.
  wrong: { status: 401, error: 'Email or password is wrong.' },
  locked: { status: 429, error: 'Too many wrong passwords. Try again in 15 minutes, or reset your password.' },
  suspended: { status: 403, error: 'This account is suspended.' },
} as const;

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

authRouter.post('/auth/login', async (req, res) => {
  const result = await logIn(req.body);
  if (!result.ok) {
    const { status, error } = LOGIN_REFUSED[result.reason];
    logger.info('Login refused', { reason: result.reason });
    res.status(status).json({ error, reason: result.reason });
    return;
  }
  await regenerate(req);
  req.session.userId = result.user.id;
  logger.info('Logged in', { userId: result.user.id });
  res.json({ user: result.user, csrfToken: issueCsrfToken(req.session) });
});

authRouter.post('/auth/logout', async (req, res) => {
  const userId = req.session.userId;
  await destroy(req);
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: true, sameSite: 'lax' });
  if (userId) logger.info('Logged out', { userId });
  res.status(204).end();
});
