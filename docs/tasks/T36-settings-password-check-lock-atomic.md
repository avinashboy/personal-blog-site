# T36: Keep the login lock when many Settings password guesses arrive at once

Milestone: M3 · Type: fix · Depends on: T15 · Seriousness: medium (from automated security scan of T15)

## Why
Settings checks the account's login lock before it compares the current password, and does not re-check it afterwards (server/src/settings/service.ts, the `isLocked(...)` then `checkPassword(...)` lines). Someone holding a stolen session can send many guesses at the same moment: they all pass the lock check before any of them records a miss, so the 5-tries-in-15-minutes lock does not hold. Log in already closes this by re-checking the lock in one atomic write on a correct password.

## What a fix must achieve
- On a correct current password, Settings re-checks the lock in one atomic database write (as log in does) and answers "locked" if the lock was set meanwhile.
- Misses from parallel guesses are counted atomically, so 20 guesses sent together cannot get more than the allowed tries through before the lock.
- Change password and delete account both get this, since both check the current password.

## Done when
- [x] A regression test sends many wrong guesses and then the right password at once on Settings, and the right password is refused with the lock message once the lock is reached. It fails without the fix.
- [x] `npm run check` passes.

## Blocks
Brute force, Regression tests
