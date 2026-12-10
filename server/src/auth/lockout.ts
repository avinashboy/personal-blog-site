// Brute-force rule: 5 wrong passwords for one account within 15 minutes lock it for 15 minutes. Pure, so a fake clock can test it.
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

/** Counters after one more wrong password. A miss outside the current 15-minute window starts a new count. */
export function afterFailedLogin(c: LoginCounters, now: Date): Required<LoginCounters> {
  const fresh = !c.failedLoginsSince || now.getTime() - c.failedLoginsSince.getTime() > WINDOW_MS;
  const failedLogins = fresh ? 1 : c.failedLogins + 1;
  return {
    failedLogins,
    failedLoginsSince: fresh ? now : (c.failedLoginsSince ?? now),
    lockUntil: failedLogins >= MAX_FAILED_LOGINS ? new Date(now.getTime() + WINDOW_MS) : (c.lockUntil ?? null),
  };
}

export const CLEARED: Required<LoginCounters> = { failedLogins: 0, failedLoginsSince: null, lockUntil: null };
