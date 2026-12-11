# T37: A request on a session that was just ended gets 401, not 500

Milestone: M3 · Type: fix · Depends on: T15 · Seriousness: low (from M3 review)

## Why
Every Playwright run logs "Unable to find the session to touch". It happens when a session is ended (password change, reset or account deletion) while that browser has a request in flight; the session store then fails and the request can get a 500 instead of a 401. CLAUDE.md says errors return the matching status code, and the user should see "log in again", not a server error.

## What a fix must achieve
- A request whose session was ended in the meantime answers 401 (not logged in), with no error-level log entry for this normal case.
- Real session store failures still return 500 and are logged.

## Done when
- [x] A regression test ends a session while a request on it is in flight (or simulates the store's "unable to find the session to touch" failure) and gets 401. It fails without the fix.
- [x] `npm run check` passes, and its output no longer shows the "Unable to find the session to touch" error.

## Blocks
HTTP status codes, Error handling, Regression tests
