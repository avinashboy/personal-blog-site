# T53: A login session ends at a fixed total age, however often it is used

Milestone: M5 · Type: fix · Depends on: T47

## What to build
The session renews 30 days from each use (`rolling: true` in server/src/auth/session.ts) with no cap on its total age, so someone holding a stolen cookie keeps it alive with one request a month until the owner changes or resets the password. No way to steal the cookie was found, so this only lengthens a theft that already happened.
Once fixed, every session also has a fixed total lifetime counted from log in; past it, the session ends and the writer logs in again, however often it was used.

## Done when
- [x] A session records when the login started, and a request on a session older than the cap (a named constant, for example 90 days) gets 401 like any ended login, and the stored session is removed
- [x] Within the cap, the 30-day rolling renewal from the last visit still works as the plan says
- [x] Log in, sign up and reset still start a new session id with a fresh start time
- [x] The screens treat the ended session like any expired login (the plain "log in again" message), with no raw error

## How to test
- Write the test first and see it fail: a session whose login started past the cap, used every day, is refused with 401.
- Code tests: a session just inside the cap still works and renews; a new login after the cap works.
