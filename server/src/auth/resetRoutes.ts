// HTTP routes for a forgotten password: ask for a link, and set a new password from one.
import { Router } from 'express';
import { forgotSchema, requestReset, resetPassword } from './reset.ts';
import { fieldErrors } from './validation.ts';
import { issueCsrfToken } from './csrf.ts';
import { endSessionsOf, startLogin } from './session.ts';
import type { EmailSender } from '../email/sender.ts';
import { logger, errorDetail } from '../lib/logger.ts';
import { claimForSource, SOURCE_LIMITS, SOURCE_REFUSED, type SourceLimits } from './sourceLimits.ts';

export function resetRouter(deps: { mailer: EmailSender; appUrl: string; limits?: SourceLimits }) {
  const limits = deps.limits ?? SOURCE_LIMITS;
  const router = Router();

  router.post('/auth/forgot-password', async (req, res) => {
    if (!(await claimForSource('forgotPasswords', req, limits))) {
      res.status(429).json(SOURCE_REFUSED);
      return;
    }
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Check the fields marked below.', fields: fieldErrors(parsed.error) });
      return;
    }
    // Answered before the email goes out, so neither the reply nor its timing says whether the account exists.
    requestReset(parsed.data, deps)
      .then((result) => logger.info('Password reset requested', { result }))
      .catch((err) => logger.error('Password reset email failed', errorDetail(err)));
    res.status(202).json({ ok: true });
  });

  router.post('/auth/reset-password', async (req, res) => {
    const result = await resetPassword(req.body);
    if (!result.ok) {
      if (result.reason === 'expired') res.status(410).json({ error: 'This link has expired.', reason: 'expired' });
      else res.status(400).json({ error: 'Check the fields marked below.', fields: result.fields });
      return;
    }
    await endSessionsOf(result.user.id);
    await startLogin(req, result.user.id, result.passwordVersion);
    logger.info('Password reset', { userId: result.user.id });
    res.json({ user: result.user, csrfToken: issueCsrfToken(req, res) });
  });

  return router;
}
