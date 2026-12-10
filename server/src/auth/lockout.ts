// Brute-force rule: 5 wrong passwords for one account within 15 minutes lock it for 15 minutes. `now` is passed in, so a fake clock can test it.
export const MAX_FAILED_LOGINS = 5;
export const WINDOW_MS = 15 * 60 * 1000;

export interface LoginCounters {
  failedLogins: number;
  failedLoginsSince?: Date | null;
  lockUntil?: Date | null;
}

export function isLocked(c: Pick<LoginCounters, 'lockUntil'>, now: Date): boolean {
  return !!c.lockUntil && c.lockUntil > now;
}

/**
 * One more wrong password, as a MongoDB update pipeline, so the database reads and writes the counters in one atomic
 * step and guesses sent at the same time each count. A miss outside the current 15-minute window starts a new count.
 */
export function failedLoginUpdate(now: Date) {
  const fresh = {
    $or: [{ $not: ['$failedLoginsSince'] }, { $gt: [{ $subtract: [now, '$failedLoginsSince'] }, WINDOW_MS] }],
  };
  return [
    {
      $set: {
        failedLogins: { $cond: [fresh, 1, { $add: ['$failedLogins', 1] }] },
        failedLoginsSince: { $cond: [fresh, now, '$failedLoginsSince'] },
      },
    },
    {
      $set: {
        lockUntil: {
          $cond: [{ $gte: ['$failedLogins', MAX_FAILED_LOGINS] }, new Date(now.getTime() + WINDOW_MS), '$lockUntil'],
        },
      },
    },
  ];
}

/** Query that matches an account that is not locked at `now`. */
export function notLockedAt(now: Date) {
  return { $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }] };
}

export const CLEARED: Required<LoginCounters> = { failedLogins: 0, failedLoginsSince: null, lockUntil: null };
