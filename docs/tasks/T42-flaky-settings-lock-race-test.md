# T42: Make the Settings lock race test deterministic

Milestone: M4 · Type: fix · Depends on: T36 · Seriousness: low (from M4 review)

## Why
The two "review M3 > change password / delete account refuses the right password once parallel wrong guesses have locked the account" tests (server/src/settings/review-m3.test.ts) fail intermittently, which makes `npm run check` stop at the server tests with no code change. During the M4 review one of them failed in both full `npm run check` runs (delete account once, change password once) and in one of three runs of the file alone. The test starts 10 wrong guesses and the right password at the same moment and expects the right one to be refused as locked. If the right password's bcrypt check finishes before five wrong guesses have been recorded, the account is truly not locked yet and accepting it is correct, so the test, not the app, is timing-dependent.

## What a fix must achieve
- The test still proves T36's rule (a right password that is checked after parallel wrong guesses have locked the account is refused), without depending on which bcrypt call finishes first: for example lock the account first and then race the right password against the lock re-check, or hold the right attempt until the wrong ones have been recorded.
- It passes 20 runs in a row, and still fails if the atomic lock re-check from T36 is removed.

## Done when
- [ ] The test passes 20 runs in a row and fails without the T36 re-check.
- [ ] `npm run check` passes.
- [ ] No expected-failure mark applies: the finding is a flaky existing test, not a missing behaviour.

## Blocks
Testing, Regression tests
