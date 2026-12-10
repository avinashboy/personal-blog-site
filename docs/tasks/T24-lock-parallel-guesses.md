# T24: Lock the email even when wrong passwords arrive at the same time

Milestone: M1 · Type: fix · Depends on: T05 · Seriousness: high

## Why
The review of milestone 1 (T06) found that the 5-miss lock can be skipped. `logIn` reads the user's miss counter, checks the password (slow, on purpose), then writes the counter back (`setLoginCounters` in `server/src/users/repository.ts`, already marked "shortcut: read-then-write"). Guesses sent at the same time all read the same count and all write the same count + 1. In the test, 10 wrong passwords sent together leave the account unlocked and the right password then logs in. An attacker who sends guesses in batches gets many guesses per counted miss, so the Brute force block ("5 wrong passwords in 15 minutes lock that email for 15 minutes") does not hold.

## What a fix must achieve
- Every wrong password counts, however many arrive at once: the counter is changed with one atomic database update (for example `$inc` with a condition, or `findOneAndUpdate` that computes the window and lock in the update), not read in one step and written in another.
- Once the 5th miss in the window is recorded, every later attempt in the lock time is refused, including ones already in flight.
- The existing lock tests (fake clock, release after 15 minutes, clear on success) still pass.

## Done when
- [ ] 10 wrong passwords sent at the same time lock the email; the right password then gets 429.
- [ ] The "shortcut: read-then-write" comment is gone along with the shortcut.
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "locks the email after 10 wrong passwords sent at the same time" (server/src/auth/review-m1.test.ts) is removed, and the test passes.

## Blocks
Brute force, Regression tests
