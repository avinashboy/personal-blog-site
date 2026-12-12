# T60: One source is slowed down or refused after many log ins, sign ups or reset requests

Milestone: M5 · Type: fix · Depends on: T47

## What to build
Log in, sign up and forgot password have no limit per address. From one source, 20 wrong logins on 20 accounts all answer 401 and none is slowed, so an attacker with a list of emails tries "Password1" on each account, staying under 5 misses per account, and takes over the accounts that use it.
Once fixed, one source past a limit on these three actions gets 429 with a plain message, whichever accounts it targets.

## Done when
- [x] Log in, sign up and forgot password count attempts per source, and past a limit (named constants for count and window) answer 429 with a plain message
- [x] The source is the connection's address as the app's trusted proxy setting gives it; a client cannot pick a new source by sending its own X-Forwarded-For (today `proxy: true` trusts it from anyone)
- [x] The limit is on by default; the e2e API (server/scripts/e2e-api.ts, all tests from one address) can raise it, so `npm run check` is not locked out, and the real entry cannot
- [x] Reuses the limiter T54 added, if it has; one limiter in one file
- [x] A source hitting the limit is logged with time, level and message, never the password or the email
- [x] The expected-failure mark on "one source trying one wrong password on each of 20 accounts is slowed down or refused" (server/src/auth/review-t47.test.ts) is removed, and the test passes

## How to test
- Code tests: the finding's own test; a normal log in, sign up and reset from a fresh source still work; a faked X-Forwarded-For does not reset the count; the e2e suite passes in full.
