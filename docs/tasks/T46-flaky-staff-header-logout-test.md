# T46: Make the staff header log-out test wait for the log out to finish

Milestone: M4 · Type: fix · Depends on: T38 · Seriousness: low (flaky check, from whole-app review)

## Why
The first full `npm run check` of this review failed on "Account links at 1440px > an admin, logged in again, sees Staff, Settings and Log out on every screen and can log out" (e2e/staff-header.spec.ts) with `page.goto: net::ERR_ABORTED at /login`. The test clicks Log out and at once opens /login, while Log out is still doing its full page load to / (useLogOut calls window.location.assign('/')); whichever navigation wins decides the result. The app is fine; the test races itself, so the check fails now and then.

## What a fix must achieve
- After clicking Log out the test waits for the logged-out home page (for example the "Log in" link in the header) before it goes on, in both widths.
- No other test changes its meaning.

## Done when
- [x] The test passes 20 runs in a row (`npx playwright test e2e/staff-header.spec.ts --repeat-each=10`, twice).
- [x] `npm run check` passes.
- [x] The expected-failure mark on "Account links at 375px/1440px > an admin, logged in again, sees Staff, Settings and Log out on every screen and can log out" (e2e/staff-header.spec.ts) is removed, and the test passes. (This review added no mark: the flaky test is that existing test itself, which must keep running unmarked.)

## Blocks
Testing, Playwright
