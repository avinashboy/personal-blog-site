# T55: A visit without a cookie does not store a new session each time

Milestone: M5 · Type: fix · Depends on: T47

## What to build
`GET /api/auth/session` saves a session holding the CSRF token for any visitor without a cookie, kept 30 days, so a script can fill the session collection. No harm beyond storage and database load was found.
Once fixed, cookie-less visits no longer each add a stored session: the visitor's CSRF token is kept without a database row (for example a signed cookie), or stored sessions from one source are capped.

## Done when
- [x] Many cookie-less requests to `GET /api/auth/session` do not add one stored session each
- [x] A request that changes something, sent from another site without the app's token, is still refused with 403
- [x] Log in, sign up, log out, forgot password and reset still work from a fresh visit, and log in still gives a new session id
- [x] (No per-source cap used: the visitor token lives in a cookie.) If a per-source cap is used, it is on by default and the e2e API can raise it so `npm run check` is not locked out

## How to test
- Write the test first and see it fail: 50 cookie-less visits leave fewer than 50 new stored sessions.
- Code tests: CSRF refusal without the token, the full log in and reset flows, and the e2e suite.
Note (worker 33): a visitor without a stored session gets its CSRF token in an HttpOnly, Secure, SameSite=Lax cookie (plainpost.csrf, double-submit); a logged-in session keeps its token in the session as before. Tests: server/src/auth/visitorCsrf.test.ts.
