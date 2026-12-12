# T63: Password guesses sent at the same moment all get the same answer, so the lock stops guessing

Milestone: M5 · Type: fix · Depends on: T47

## What to build
`logIn` (server/src/auth/service.ts) reads the lock, checks the password, and only then records the miss. Guesses sent together all pass the lock check and all get a verdict: wrong ones answer 401, the right one hits the re-check in `setLoginCountersIf` and answers 429 "locked". A stranger who knows an email sends hundreds of guesses at once, sees which one stands out, waits out the lock and logs in as that writer or admin.
Once fixed, an attempt claims its place against the lock before the password is checked, so no more guesses than the lock allows get a verdict, and a right password among parallel wrong ones gets the same answer as they do.

## Done when
- [ ] Each log in attempt is counted in one atomic database step before the password is checked; an attempt past the limit answers "locked" without checking the password
- [ ] A right password within the limit still logs in and clears the misses; the lock (5 misses, 15 minutes) and its messages stay as the plan says
- [ ] The Settings current-password check, which shares this gap, gets the same fix in the shared code
- [ ] The expected-failure mark on "the right password, sent among 19 wrong ones at the same time, gets the same answer as the wrong guesses" (server/src/auth/review-t47.test.ts) is removed, and the test passes

## How to test
- Code tests: the finding's own test; a single right password logs in; 5 wrong then the right one is locked; parallel wrong guesses on Settings get the same answers; the e2e suite passes in full.
