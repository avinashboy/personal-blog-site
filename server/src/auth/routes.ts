// HTTP routes for accounts: who is logged in (plus the CSRF token), sign up, log in and log out.
import { Router } from 'express';
import { logIn, signUp } from './service.ts';
import { issueCsrfToken } from './csrf.ts';
import { destroy, sessionUser, startLogin, SESSION_COOKIE } from './session.ts';
import { toPublicUser } from '../users/repository.ts';
import { logger } from '../lib/logger.ts';
import { release } from '../lib/rateLimit.ts';
import { claimForSource, sourceKey, SOURCE_LIMITS, SOURCE_REFUSED, type SourceLimits } from './sourceLimits.ts';

const LOGIN_REFUSED = {
  // Same message and status for a wrong email and a wrong password.
  wrong: { status: 401, error: 'Email or password is wrong.' },
  locked: { status: 429, error: 'Too many wrong passwords. Try again in 15 minutes, or reset your password.' },
  suspended: { status: 403, error: 'This account is suspended.' },
} as const;

export function authRouter(limits: SourceLimits = SOURCE_LIMITS) {
const router = Router();

router.get('/auth/session', async (req, res) => {
  const user = await sessionUser(req);
  const active = user && !user.suspended ? toPublicUser(user) : null;
  res.json({ user: active, csrfToken: issueCsrfToken(req, res) });
});

router.post('/auth/signup', async (req, res) => {
  if (!(await claimForSource('signups', req, limits))) {
    res.status(429).json(SOURCE_REFUSED);
    return;
  }
  const result = await signUp(req.body);
  if (!result.ok) {
    const status = result.reason === 'taken' ? 409 : 400;
    res.status(status).json({ error: 'Check the fields marked below.', fields: result.fields });
    return;
  }
  await startLogin(req, result.user.id, result.passwordVersion);
  logger.info('Account created', { userId: result.user.id });
  res.status(201).json({ user: result.user, csrfToken: issueCsrfToken(req, res) });
});

router.post('/auth/login', async (req, res) => {
  // Claimed before the password is checked, so guesses sent together cannot all slip under the limit.
  const email = typeof req.body?.email === 'string' ? req.body.email : ''; // input not checked yet: never String() it
  const now = new Date(); // one clock for the source limit and the account lock
  const allowed = (await claimForSource('logins', req, limits, '', now)) && (await claimForSource('wrongLogins', req, limits, email, now));
  if (!allowed) {
    res.status(429).json({ error: LOGIN_REFUSED.locked.error, reason: 'locked' });
    return;
  }
  const result = await logIn(req.body, now);
  if (result.ok) await Promise.all([release(sourceKey('logins', req)), release(sourceKey('wrongLogins', req, email))]);
  if (!result.ok) {
    const { status, error } = LOGIN_REFUSED[result.reason];
    logger.info('Login refused', { reason: result.reason });
    res.status(status).json({ error, reason: result.reason });
    return;
  }
  await startLogin(req, result.user.id, result.passwordVersion);
  logger.info('Logged in', { userId: result.user.id });
  res.json({ user: result.user, csrfToken: issueCsrfToken(req, res) });
});

router.post('/auth/logout', async (req, res) => {
  const userId = req.session.userId;
  await destroy(req);
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: true, sameSite: 'lax' });
  if (userId) logger.info('Logged out', { userId });
  res.status(204).end();
});

return router;
}
