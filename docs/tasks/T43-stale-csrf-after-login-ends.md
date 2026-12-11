# T43: An open tab recovers when its login ends: the editor says so, Retry save works after logging in again, Log out works

Milestone: M4 · Type: fix · Depends on: T07 · Seriousness: medium (from whole-app review)

## Why
The browser keeps the CSRF token of the session it started with (client/src/lib/api.ts fetches a new one only when it has none). When that session ends (logged out or logged in again in another tab, a password change or reset elsewhere, the 30-day expiry), the server checks the CSRF token before the login, so every change from that open tab gets 403 "Your session has expired", never 401, and keeps getting it:
- In the editor, Save draft says "Couldn't save. Your text is still here. Check your connection, then try again." (the wrong reason; the editor's own 401 message, "Log in again in another tab, then try again", is never shown).
- After logging in again in another tab, "Retry save" still fails with the same message, for good. The only way out is to reload, which throws away the typed text unless the writer copies it first. The plan says a save that fails because the login expired keeps the text "with an error and a retry button; nothing typed is lost".
- "Log out" in such a tab shows "Your session has expired. Reload the page and try again." instead of logging out.

## What a fix must achieve
- A change refused because the browser's token no longer matches its session is not repeated with the same stale token: the client gets the current token (GET /api/auth/session) and tries again once, or the server answers a request without a live login with 401 as it does for reads. Pick one place; the CSRF check itself must stay (a request from another site without the token is still refused).
- In the editor, a save whose login has ended shows the "Your login has expired" message, and Retry save succeeds once the writer has logged in again in another tab, without reloading the editor.
- Log out in a tab whose login already ended goes to the logged-out home page without an error.

## Done when
- [x] The two tests below pass, and a change sent from another site without the token is still refused with 403.
- [x] `npm run check` passes.
- [x] The expected-failure mark on "T43: when the login ends mid-edit, the editor says so, and Retry save works after logging in again in another tab" (e2e/review-whole-app.spec.ts) is removed, and the test passes.
- [x] The expected-failure mark on "T43: Log out in a tab whose login already ended elsewhere still logs out" (e2e/review-whole-app.spec.ts) is removed, and the test passes.

## Blocks
CSRF, Error handling, Authentication, Regression tests
