# T05: Writers can log in and log out

Milestone: M1 · Type: build · Depends on: T04

## What to build
`/login` takes email and password. Wrong details show "Email or password is wrong." without saying which. After 5 wrong passwords for one email within 15 minutes, that email can't log in for 15 minutes and the screen says "Too many wrong passwords. Try again in 15 minutes, or reset your password." A suspended account, after the correct password, sees "This account is suspended." After logging in, the writer returns to the page they came from, but only to a path on this site; anything else goes to My posts. Log out ends the session. Logged-in pages send visitors to `/login`.

## Blocks
Brute force, Open redirect

## Done when
- [x] Correct details log in; the header shows My posts instead of Log in / Sign up.
- [x] Wrong email and wrong password give the same message and the same status code.
- [x] (Brute force) Repeated wrong passwords for one account, or from one source, are slowed down or locked out: the 6th attempt within 15 minutes is refused even with the right password, and works again after 15 minutes (tested with a fake clock).
- [x] A suspended account with the right password gets "This account is suspended." and no session.
- [x] (Open redirect) A redirect target outside the app's own addresses is ignored: `?next=https://evil.example` and `?next=//evil.example` both land on My posts; `?next=/write/new` is followed.
- [x] Log out ends the session on the server; the old cookie no longer works.
- [x] A visitor who opens `/dashboard` is sent to `/login?next=/dashboard`.

## How to test
- Code tests: login success and failure, lock after 5 misses and release after 15 minutes, suspended refusal, `next` handling, logout invalidates the session.
- App test: Playwright logs in, logs out, and logs in from a protected link at 375 and 1440 px.

## Design
`docs/design/screens/login.html` (main, wrong details, locked, suspended). Reuses Form field and Alert.

## Needs from you
None.
