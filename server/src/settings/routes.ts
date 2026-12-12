// HTTP routes for account settings. Every route needs a login and only ever reaches the writer's own account.
import { Router, type Response } from 'express';
import { requireUser } from '../auth/requireUser.ts';
import { destroy, SESSION_COOKIE } from '../auth/session.ts';
import { logger } from '../lib/logger.ts';
import { changePassword, deleteAccount, getAccount, type SettingsResult } from './service.ts';

export const settingsRouter = Router();
settingsRouter.use('/settings', requireUser);

const LOCKED = 'Too many wrong passwords. Try again in 15 minutes, or reset your password.';
const DELETING = 'This account is being deleted. If it is still here in a minute, try again.';

/** Answers a refusal; false when the result was a success and the caller should answer. */
function refused<T extends SettingsResult>(res: Response, result: T): result is Extract<T, { ok: false }> {
  if (result.ok) return false;
  if (result.reason === 'invalid') res.status(400).json({ error: 'Check the fields marked below.', fields: result.fields });
  else if (result.reason === 'locked') res.status(429).json({ error: LOCKED });
  else if (result.reason === 'deleting') res.status(409).json({ error: DELETING });
  else res.status(401).json({ error: 'Please log in to continue.' });
  return true;
}

settingsRouter.get('/settings', async (req, res) => {
  const account = await getAccount(req.user!.id);
  if (!account) res.status(401).json({ error: 'Please log in to continue.' });
  else res.json({ account });
});

settingsRouter.post('/settings/password', async (req, res) => {
  const result = await changePassword(req.user!.id, req.body, req.sessionID);
  if (refused(res, result)) return;
  req.session.passwordVersion = result.passwordVersion; // this browser stays logged in
  logger.info('Password changed', { userId: req.user!.id });
  res.json({ ok: true });
});

settingsRouter.post('/settings/delete-account', async (req, res) => {
  const result = await deleteAccount(req.user!.id, req.body);
  if (refused(res, result)) return;
  await destroy(req);
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: true, sameSite: 'lax' });
  logger.info('Account deleted', { userId: req.user!.id });
  res.status(204).end();
});
