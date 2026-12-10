# T26: Show an error, not a logged-out screen, when the session check fails

Milestone: M1 · Type: fix · Depends on: T05 · Seriousness: low

## Why
The review of milestone 1 (T06) found that when `GET /api/auth/session` fails (API down, network error, 500), `AuthContext` treats the writer as logged out. A logged-in writer who opens `/dashboard` is sent to `/login` with no message, and the header shows Log in / Sign up, as if their session had ended. This breaks the CLAUDE.md rules "Screen states" (every screen that loads data shows an error state) and "Error handling" (a failure shows the user a plain message). The loading state shown meanwhile is a bare "Loading…" line instead of the design's `.skeleton` loading component ("Design" rule).

## What a fix must achieve
- When the session check fails, protected screens stay where they are and show an Alert with a plain message (for example "Couldn't reach Plainpost. Check your connection and try again.") and a "Try again" button, per docs/design.md ("Alert when something failed, with the fix as a button").
- A real "not logged in" answer (200 with `user: null`) still sends visitors to `/login?next=...`.
- The loading state uses the shared `.skeleton` component.
- Tests force the loading, error and logged-out answers.

## Done when
- [x] With the session check returning 500, `/dashboard` shows an alert and stays on `/dashboard`.
- [x] A visitor (no session) opening `/dashboard` is still sent to `/login?next=/dashboard`.
- [x] `npm run check` passes.
- [x] The expected-failure mark on "a failed session check shows an error instead of sending the writer to log in" (e2e/review-m1.spec.ts) is removed, and the test passes.

## Blocks
Screen states, Error handling, Design, Regression tests
