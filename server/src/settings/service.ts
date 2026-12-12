// Account settings rules: show the account, change the password, delete the account. Knows nothing about HTTP.
import { z } from 'zod';
import { fieldErrors, password, type FieldErrors } from '../auth/validation.ts';
import { hashPassword } from '../auth/passwords.ts';
import { checkPasswordWithLock } from '../auth/passwordLock.ts';
import { deleteResetTokens, retireResetTokens } from '../auth/resetTokens.ts';
import { endSessionsOf } from '../auth/session.ts';
import { claimDeletion, deleteClaimedUser, findUserById, releaseDeletion, setPassword } from '../users/repository.ts';
import type { UserDoc } from '../users/model.ts';
import { countAllOwnPosts, deleteAllPostsOf } from '../posts/repository.ts';
import { errorDetail, logger } from '../lib/logger.ts';

export const WRONG_PASSWORD = "That's not your current password.";

export interface Account {
  username: string;
  email: string;
  posts: { total: number; trashed: number };
}

export async function getAccount(userId: string): Promise<Account | null> {
  const user = await findUserById(userId);
  if (!user) return null;
  return { username: user.username, email: user.email, posts: await countAllOwnPosts(userId) };
}

export type SettingsResult =
  | { ok: true }
  | { ok: false; reason: 'invalid'; fields: FieldErrors }
  | { ok: false; reason: 'locked' | 'gone' | 'deleting' };

type Refusal = Exclude<SettingsResult, { ok: true }>;
const wrongPassword = (field: string): Refusal => ({ ok: false, reason: 'invalid', fields: { [field]: WRONG_PASSWORD } });

/** Wrong guesses here count towards the same login lock, so a stolen session can't be used to guess the password. */
async function confirmPassword(user: UserDoc, plain: string, field: string, now: Date): Promise<{ ok: true; checked: UserDoc } | Refusal> {
  const checked = await checkPasswordWithLock(user._id, plain, now);
  if (checked === 'locked') return { ok: false, reason: 'locked' };
  return checked === 'wrong' ? wrongPassword(field) : { ok: true, checked };
}

const changeSchema = z.object({ currentPassword: z.string({ error: WRONG_PASSWORD }).max(200, WRONG_PASSWORD), newPassword: password });

/**
 * Sets a new password after checking the current one, retires waiting reset links and logs out every session but `keepSessionId`.
 * The caller must put the returned version in that session, or it is logged out too.
 */
export async function changePassword(
  userId: string, input: unknown, keepSessionId: string, now = new Date(),
): Promise<{ ok: true; passwordVersion: number } | Refusal> {
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const user = await findUserById(userId);
  if (!user) return { ok: false, reason: 'gone' };
  const confirmed = await confirmPassword(user, parsed.data.currentPassword, 'currentPassword', now);
  if (!confirmed.ok) return confirmed;
  const passwordVersion = await setPassword(user._id, await hashPassword(parsed.data.newPassword), confirmed.checked.passwordHash);
  if (passwordVersion === null) {
    if ((await findUserById(userId))?.deletingAt) return { ok: false, reason: 'deleting' };
    return wrongPassword('currentPassword'); // replaced by a reset, or the account suspended, while it was being checked
  }
  await retireResetTokens(user._id, now);
  await endSessionsOf(userId, keepSessionId);
  return { ok: true, passwordVersion };
}

const deleteSchema = z.object({ password: z.string({ error: WRONG_PASSWORD }).max(200, WRONG_PASSWORD) });

/** After checking the password: removes every post (trash included), reset link and session of the writer, then the account. */
export async function deleteAccount(userId: string, input: unknown, now = new Date()): Promise<SettingsResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const user = await findUserById(userId);
  if (!user) return { ok: false, reason: 'gone' };
  const confirmed = await confirmPassword(user, parsed.data.password, 'password', now);
  if (!confirmed.ok) return confirmed;
  const claim = await claimDeletion(user._id, confirmed.checked.passwordHash);
  if (!claim) return wrongPassword('password'); // a reset replaced it, or the account was suspended, meanwhile (T65, T66)
  try {
    // Posts first: if a step fails part way, the account is still there to try again, and no orphaned post is left behind it.
    await deleteAllPostsOf(user._id);
    await deleteResetTokens(user._id);
    await endSessionsOf(userId);
    if (await deleteClaimedUser(user._id)) return { ok: true };
  } catch (err) {
    // If this fails too, or the API stops before it, the mark runs out by itself.
    await releaseDeletion(user._id, claim).catch((e) => logger.error('Failed delete left its mark', { userId, ...errorDetail(e) }));
    throw err;
  }
  // Gone already: a second delete finished first. Still there: this one was so slow that a new password took over.
  return (await findUserById(userId)) ? wrongPassword('password') : { ok: true };
}
