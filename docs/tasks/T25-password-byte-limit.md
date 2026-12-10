# T25: Make the password limit match what bcrypt really checks

Milestone: M1 · Type: fix · Depends on: T04 · Seriousness: low

## Why
The review of milestone 1 (T06) found that the password limit counts characters, while bcrypt only uses the first 72 bytes. A password of 36 "é" characters plus "aaaa" is 40 characters but 76 bytes, so it is accepted at sign-up, and logging in with 36 "é" plus "zzzz" also works: the end of the password is silently ignored. The plan sets 72 as the maximum exactly so that nothing past bcrypt's limit is ignored.

## What a fix must achieve
- The sign-up rule (and every later place a password is set: reset, change password) refuses a password over 72 bytes in UTF-8, with the same field message style ("Use 8 to 72 characters." or a clearer wording such as "That password is too long. Use fewer or simpler characters."), and nothing is saved.
- Plain ASCII passwords of 8 to 72 characters still work exactly as now.

## Done when
- [ ] A sign-up with a password over 72 bytes is refused with a field error and saves nothing; a 72-character ASCII password is still accepted.
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "refuses a password that differs only after its first 72 bytes" (server/src/auth/review-m1.test.ts) is removed, and the test passes.

## Blocks
Hashing, Input validation, Regression tests
