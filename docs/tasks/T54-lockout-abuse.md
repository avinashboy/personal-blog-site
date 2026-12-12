# T54: One source cannot keep another person's account locked

Milestone: M5 · Type: fix · Depends on: T47

## What to build
Five wrong passwords lock an email for 15 minutes, with no limit per source, so a stranger can keep a writer or an admin locked out with 5 requests every 15 minutes. A reset still logs them in, so the harm is annoyance.
Once fixed, wrong passwords from one source past a small limit are refused before they reach the account's lock, so one source alone cannot keep an account locked, and the account's own lock still stops guessing.

## Done when
- [x] Wrong log ins from one source past a limit (named constants for count and window) get 429 with a plain message and do not add to the account's miss count
- [x] The source is the connection's address as the app's trusted proxy setting gives it; a client cannot pick a new source by sending its own X-Forwarded-For
- [x] The account's own lock (5 misses, 15 minutes) still works, and a reset still logs the owner in
- [x] The limit is on by default; the e2e API (server/scripts/e2e-api.ts, all tests from one address) can raise it, so `npm run check` is not locked out, and the real entry cannot
- [x] A source hitting the limit is logged as an event with time, level and message, never the password or the email
- [x] Shares one per-source limiter with T60 when T60 lands; no second copy

## How to test
- Write the test first and see it fail: one source sends 5 wrong passwords for another person's email every 15 minutes, and the account stays usable for its owner.
- Code tests: the account lock still triggers for guesses spread across sources; a right password from another source still logs in; the e2e suite passes in full.

Note (worker 32): the limiter is server/src/lib/rateLimit.ts (counts in MongoDB) with the limits in server/src/auth/sourceLimits.ts; T60 adds its actions there.
Note (worker 33, reopened): the limit key now trims and lowercases the email as login does, and the limiter counts over a sliding window (claim times kept, at most the limit), so misses on both sides of a window's end cannot reach the account lock. Regression tests in server/src/auth/sourceLimit.test.ts.
Note (worker 33, review follow-up): the login route takes one `now` for the source claim and logIn, and the source window is the lock window plus one minute (CLOCK_MARGIN_MS), so clocks a little apart cannot reopen the gap. Regression test in sourceLimit.test.ts.
