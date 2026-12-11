# T41: Tests force the loading and error states of the staff lists

Milestone: M4 · Type: fix · Depends on: T18 · Seriousness: low (from M4 review)

## Why
CLAUDE.md's Screen states rule says every screen that loads data shows a loading, an empty and an error state, and tests force each one. The Accounts and Posts tabs of `/admin` do show all three (the review forced them in a browser: skeleton bars, "Couldn't load the accounts" with Try again), but no test in the check command forces the loading or error state of either tab; only the empty "no results" state is tested (e2e/admin.spec.ts). A later change could drop them unnoticed.

## What a fix must achieve
- A test forces the loading state and the error state (with Try again that reloads) of the Accounts tab and of the Posts tab, and the check command runs it.
- No change to the screens is needed unless the test finds one.

## Done when
- [x] Tests force loading and error on both staff tabs, and Try again loads the list after the error.
- [x] `npm run check` passes.
- [x] No expected-failure mark applies: this finding is a missing test, which cannot be written as a failing one; the new tests themselves close it.

## Blocks
Screen states, Testing
