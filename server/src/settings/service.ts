// Account settings rules: show the account, change the password, delete the account. Knows nothing about HTTP.
import { z } from 'zod';
import { fieldErrors, password, type FieldErrors } from '../auth/validation.ts';
import { checkPassword, hashPassword } from '../auth/passwords.ts';
import { CLEARED, failedLoginUpdate, isLocked, notLockedAt } from '../auth/lockout.ts';
import { deleteResetTokens, retireResetTokens } from '../auth/resetTokens.ts';
import { endSessionsOf } from '../auth/session.ts';
import { deleteUser, findUserById, setLoginCountersIf, setPassword, updateLoginCounters } from '../users/repository.ts';
import type { UserDoc } from '../users/model.ts';
import { countAllOwnPosts, deleteAllPostsOf } from '../posts/repository.ts';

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
  | { ok: false; reason: 'locked' | 'gone' };

/** Wrong guesses here count towards the same login lock, so a stolen session can't be used to guess the password. */
async function confirmPassword(user: UserDoc, plain: string, field: string, now: Date): Promise<SettingsResult> {
  if (isLocked(user, now)) return { ok: false, reason: 'locked' };
  if (await checkPassword(plain, user.passwordHash)) {
    // Re-checks the lock in the same write, as log in does: guesses still in flight may have locked the account since it was read.
    return (await setLoginCountersIf(user._id, notLockedAt(now), CLEARED)) ? { ok: true } : { ok: false, reason: 'locked' };
  }
  await updateLoginCounters(user._id, failedLoginUpdate(now));
  return { ok: false, reason: 'invalid', fields: { [field]: WRONG_PASSWORD } };
}

const changeSchema = z.object({ currentPassword: z.string({ error: WRONG_PASSWORD }).max(200, WRONG_PASSWORD), newPassword: password });

/** Sets a new password after checking the current one, retires waiting reset links and logs out every session but `keepSessionId`. */
export async function changePassword(userId: string, input: unknown, keepSessionId: string, now = new Date()): Promise<SettingsResult> {
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const user = await findUserById(userId);
  if (!user) return { ok: false, reason: 'gone' };
  const confirmed = await confirmPassword(user, parsed.data.currentPassword, 'currentPassword', now);
  if (!confirmed.ok) return confirmed;
  await setPassword(user._id, await hashPassword(parsed.data.newPassword));
  await retireResetTokens(user._id, now);
  await endSessionsOf(userId, keepSessionId);
  return { ok: true };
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
  // Posts first: if a step fails part way, the account is still there to try again, and no orphaned post is left behind it.
  await deleteAllPostsOf(user._id);
  await deleteResetTokens(user._id);
  await endSessionsOf(userId);
  await deleteUser(user._id);
  return { ok: true };
}
