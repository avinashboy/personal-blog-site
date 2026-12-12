// The one way to check an account's password (log in and Settings): each attempt takes its place against the login lock before the password is looked at.
import type { UserDoc } from '../users/model.ts';
import { claimLoginAttempt, setLoginCounters } from '../users/repository.ts';
import { attemptUpdate, CLEARED, notLockedAt } from './lockout.ts';
import { checkPassword } from './passwords.ts';

/**
 * Counts the attempt as a miss first, in one atomic step, and clears the misses if the password is right. So of guesses sent
 * at the same moment only as many as the lock allows are ever checked; the rest get 'locked', right or wrong.
 * A right password returns the account as it was checked: its password may have been replaced since (T64).
 */
export async function checkPasswordWithLock(id: UserDoc['_id'], plain: string, now: Date): Promise<UserDoc | 'wrong' | 'locked'> {
  const user = await claimLoginAttempt(id, notLockedAt(now), attemptUpdate(now));
  if (!user) return 'locked';
  if (!(await checkPassword(plain, user.passwordHash))) return 'wrong';
  await setLoginCounters(id, CLEARED);
  return user;
}
