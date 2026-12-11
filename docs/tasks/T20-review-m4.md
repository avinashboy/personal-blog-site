# T20: Review milestone 4

Milestone: M4 · Type: review · Depends on: T17, T18, T19

## What to review
Staff tools, against "Staff page" and "Log in" in docs/plan.md. Try to break it: reach any admin route as a writer or visitor, suspend an admin, see a draft through the staff list, keep using a suspended account's open session.

## Blocks to check
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [x] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.

## Result
Findings became T39 (low: suspending by a capital-hex id suspends but answers 500 and leaves the sessions stored), T40 (low: the shared pager says "Showing 4–4 of 4" past the end of a staff list) and T41 (low: no test forces the staff tabs' loading and error states). Their tests are in server/src/admin/review-m4.test.ts and client/src/features/admin/review-m4.test.tsx; T41 is a missing test and has no expected failure. T42 (low) is outside M4: the T36 race tests in review-m3.test.ts are flaky and failed both full `npm run check` runs during this review.
- The CLAUDE.md rules box is not ticked: HTTP status codes (T39) and Screen states, "tests force each one" (T41) do not hold. The other rules held for M4's code.
- Tried and held: every admin route as visitor, writer and suspended admin (404); suspending an admin or oneself (400); a suspended writer's open session (401) and login (403); staff lists with crafted queries never return drafts or trash; staff changes without the CSRF token (403); repeated or odd list parameters (400, not 500); regex characters in the search are literal.
- Screens: Accounts, Posts, past the end, loading and error were opened and looked at in Chromium at 375 and 1440 px (the suspend dialog and no-results state only through the existing browser tests, which run axe on them): no side scroll, no serious axe problems, phone buttons 44 px. The admin header wraps My posts to a second row on phones, which is usable.
- Least privilege: not ticked, not verified. M4 adds no key; make-admin uses the app's own MONGODB_URI and needs only readWrite. Whether the Atlas user has only readWrite on plainpost (T01) can only be seen in the Atlas console, which this review did not touch.
