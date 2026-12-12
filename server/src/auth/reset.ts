// Password reset rules: who gets a link, how often, and what a used link does. Knows nothing about HTTP.
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { email as emailRule, fieldErrors, password, type FieldErrors } from './validation.ts';
import { hashPassword } from './passwords.ts';
import { retireResetTokens, saveResetToken, TOKEN_LIFETIME_MS, useResetToken } from './resetTokens.ts';
import { findUserByEmail, findUserById, reserveResetEmail, setPassword, toPublicUser, type PublicUser } from '../users/repository.ts';
import type { EmailSender } from '../email/sender.ts';

export const MAX_EMAILS_PER_HOUR = 3;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const forgotSchema = z.object({ email: emailRule });

export type RequestResult = 'sent' | 'no-account' | 'capped' | 'invalid';

/** Emails a one-time link to an active account. The caller answers the same way whatever this returns. */
export async function requestReset(
  input: unknown, deps: { mailer: EmailSender; appUrl: string }, now = new Date(),
): Promise<RequestResult> {
  const parsed = forgotSchema.safeParse(input);
  if (!parsed.success) return 'invalid';
  const user = await findUserByEmail(parsed.data.email);
  if (!user || user.suspended) return 'no-account';
  if (!(await reserveResetEmail(user._id, now, MAX_EMAILS_PER_HOUR, TOKEN_LIFETIME_MS))) return 'capped';

  const token = randomBytes(32).toString('base64url');
  await saveResetToken(user._id, hashToken(token), now);
  const link = new URL(`/reset-password?token=${token}`, deps.appUrl).toString();
  await deps.mailer.send({
    to: user.email,
    subject: 'Reset your Plainpost password',
    text: `Someone asked to reset the password for ${user.username} on Plainpost.\n\nSet a new password here: ${link}\n\n`
      + 'The link works once and expires in 1 hour. If it was not you, ignore this email; your password stays the same.',
  });
  return 'sent';
}

const resetSchema = z.object({ token: z.string().min(1).max(200), password });

export type ResetResult =
  | { ok: true; user: PublicUser; passwordVersion: number }
  | { ok: false; reason: 'invalid'; fields: FieldErrors }
  | { ok: false; reason: 'expired' };

/** Sets a new password from a live link and clears the login lock. Ending sessions is the caller's job. */
export async function resetPassword(input: unknown, now = new Date()): Promise<ResetResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error);
    // A missing or mangled token is an unusable link, not a form mistake.
    return fields.password ? { ok: false, reason: 'invalid', fields: { password: fields.password } } : { ok: false, reason: 'expired' };
  }
  const userId = await useResetToken(hashToken(parsed.data.token), now);
  const user = userId && (await findUserById(userId.toString()));
  if (!user || user.suspended) return { ok: false, reason: 'expired' };
  const passwordVersion = await setPassword(user._id, await hashPassword(parsed.data.password));
  if (passwordVersion === null) return { ok: false, reason: 'expired' }; // the account was deleted or suspended meanwhile
  await retireResetTokens(user._id, now);
  return { ok: true, user: toPublicUser(user), passwordVersion };
}
