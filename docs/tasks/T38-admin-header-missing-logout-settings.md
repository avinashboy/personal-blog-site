# T38: Staff accounts see Log out and Settings in the header

Milestone: M4 · Type: fix · Depends on: T17 · Seriousness: high (found by the user while doing T19)

## Why
After making their account the admin (T19) and logging in again, the user sees no Log out button and no Settings link anywhere for the admin account. A staff member must be able to log out and reach their settings like any other logged-in user; the Staff link added in T17 must sit alongside them, not replace them.

## What a fix must achieve
- A logged-in admin sees the Staff link, the Settings link and the Log out button, at phone width (375px) and at desktop width (1440px), reachable by keyboard.
- A logged-in writer still sees everything they saw before, and no Staff link.
- Find the real cause first (layout overflow, a branch that drops items for admins, a menu that does not open, or the session not carrying what the header needs) and fix it once in the shared header code.

## Done when
- [ ] A regression test (browser test) logs in as an admin and finds Staff, Settings and Log out at 375px and 1440px, and logging out works. It fails without the fix.
- [ ] A writer's header is unchanged, checked by a test.
- [ ] `npm run check` passes.

## Blocks
Role-based access, Responsive design, Regression tests
