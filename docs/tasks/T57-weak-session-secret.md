# T57: A weak SESSION_SECRET stops the app from starting

Milestone: M5 · Type: fix · Depends on: T51

## What to build
`server/src/config/env.ts` only checks the length of SESSION_SECRET (32 or more), so `aaaa...` (32 times) and `changeme` written four times both start the app. Session ids are random and kept on the server, so nothing is gained today; this is hardening.
Once fixed, a SESSION_SECRET that is clearly not random (too few different characters, or one short piece repeated) stops the app with a message that names the setting but never its value.

## Done when
- [x] `loadEnv` refuses a SESSION_SECRET of one repeated character or one short piece repeated, and one with too few different characters (a named constant)
- [x] The message names SESSION_SECRET and says how to make a good one, never printing the value
- [x] A random secret (as the tests, the e2e API and the real .env use) still starts the app; `.env.example` says how to make one

## How to test
- Write the test first and see it fail: `loadEnv` with 32 `a` characters, and with `changeme` four times, throws.
- Code tests: a random 64-character secret passes; the thrown message does not contain the value.
