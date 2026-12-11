# T47: Security: logins, sessions and password reset

Milestone: M5 · Type: security · Depends on: T21

## What to review
Sign up, log in, log out, sessions and password reset. Try to break:
- Guessing passwords: the lock is per account, not per IP, and sign up, log in and forgot password have no IP rate limit. Spraying many accounts from one source, or locking a victim out on purpose.
- Session fixation: does logging in give a new session id?
- Sessions that survive log out, a password change, a reset, suspension or account deletion.
- The 30-day rolling session: can a stolen cookie be kept alive forever?
- Reset tokens: reuse, expiry, guessing, and whether forgot password reveals which emails have accounts.
- Timing differences between known and unknown emails on log in, sign up and forgot password.
- Suspended users still acting through an open session or a direct API request.
- The test-only routes GET /e2e/make-admin and /e2e/emails in server/scripts/e2e-api.ts: confirm they cannot be reached from the real entry server/src/index.ts.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [x] (Authentication) Pages and actions for logged-in users refuse a visitor who is not logged in, including direct requests that skip the screen.
- [x] (Hashing) Passwords are stored only as salted hashes made by a password-hashing function. No password appears in the database, logs or error messages.
- [ ] (Brute force) Repeated wrong passwords for one account, or from one source, are slowed down or locked out. (Does not hold: findings 1 and 2.)
- [x] (Secure cookies) The login cookie is set with HttpOnly, Secure and SameSite.
- [x] (Account recovery) A reset link works once and expires. The reset page gives the same answer whether or not the email has an account.
- [x] (Secure defaults) With a setting missing, the app takes the safe path: debug mode off, new things private, access refused.

## How to rate a finding
Rate each finding against this app as it is really used: a public text blog service: anyone can sign up free as a writer, readers need no account, and the platform owner has admin staff tools; it runs on the owner's own machine for now and will go live on the internet.
What would hurt most: taking over accounts (someone logs in as a writer or an admin, then posts, deletes or hides things in their name). Who might try: strangers on the internet, and any writer who signs up for free and pokes at other people's posts or at the staff tools.

- **high:** someone who should not be able to can do that damage, or reach private data, money or another person's account, and needs nothing special to do it.
- **medium:** real damage, but only under a special condition: a setting left wrong, a login the attacker must already have, exact timing, or a second mistake.
- **low:** hardening. No way was found to do harm with it in this app.

Every finding says what an attacker gains. A good practice that was skipped, with nothing to gain, is low at most. If you cannot say what could go wrong, it is not a finding: put it under "Noted" in one line, or leave it out.

## What to do with a finding
- **high or medium:** write a test that fails for the right reason, and mark it as an expected failure so the check command still passes. Then add the finding under "Findings".
- **low:** add the finding under "Findings". No test.
- Create no fix task and fix nothing. The user reads the report first and chooses what gets fixed.
- A box under "Blocks to check" that does not hold is a finding. Tick the ones that hold.

## Findings
1. **high: Parallel guesses tell the attacker the right password, so the lock does not stop guessing.** `logIn` (server/src/auth/service.ts) reads the lock, checks the password, and only then records the miss. Guesses sent together all pass the lock check and all get a verdict. Wrong ones answer 401 "Email or password is wrong."; the right one hits the re-check in `setLoginCountersIf` and answers 429 "locked". In one batch of 20, the right password is the only 429 among 19 × 401. The attacker, a stranger needing only the email (sign-up says which emails have accounts), tries hundreds of passwords per batch, sees which one stands out, waits 15 minutes and logs in as that writer or admin. T24 made every miss count but did not close this. Test: `server/src/auth/review-t47.test.ts` "the right password, sent among 19 wrong ones at the same time, gets the same answer as the wrong guesses" (it.fails).
2. **medium: No limit per source, so one machine can spray a common password across every account.** Log in, sign up and forgot password have no per-address limit (plan: deferred to "before going live"). From one source, 20 wrong logins on 20 accounts all answer 401 and none is slowed. An attacker with a list of emails tries "Password1" on each account, staying under 5 misses per account, and takes over the accounts that use it. Needs victims with common passwords (the only rule is 8 characters). Test: `server/src/auth/review-t47.test.ts` "one source trying one wrong password on each of 20 accounts is slowed down or refused" (it.fails).
3. **low: A stolen session cookie can be kept alive forever.** The session is rolling (30 days from last use, `rolling: true` in server/src/auth/session.ts) with no limit on its total age, and logging out on one browser does not end the others. Someone holding a stolen cookie keeps it alive with one request a month until the owner changes or resets the password. No way to steal the cookie was found (HttpOnly, Secure), so this only lengthens a theft that already happened. Matches the plan's "30 days from the last visit".
4. **low: Anyone can lock any account on purpose, again and again.** Five wrong passwords lock an email for 15 minutes, with no limit per source, so a stranger can keep a writer or an admin locked out with 5 requests every 15 minutes. A reset still logs them in and their open sessions keep working, so the harm is annoyance. This is the lock the plan chose.
5. **low: Every first visit stores a session in the database, with no limit.** `GET /api/auth/session` saves a session holding the CSRF token for any visitor without a cookie (each cookie-less request stored a new session, kept 30 days). A script can fill the session collection; no harm beyond storage and database load was found.

## Tried and held
- Session fixation: log in, sign up and reset all regenerate the session id; the old id is worthless (existing tests plus the probe).
- Sessions end on log out, password change (others), reset (all others), suspension and account deletion; `endSessionsOf` matches the stored JSON text, confirmed by looking at a stored session document.
- Suspended users: `requireUser` and `requireAdmin` reload the user on every request, so an open session or a direct API call gets 401/404; log in answers "suspended" only after the right password; forgot and reset refuse suspended accounts.
- Reset tokens: 32 random bytes, stored as SHA-256, one atomic "mark used" step, 1-hour expiry checked in the query and by a TTL index, other links retired on use and on password change, a bad new password does not use up the link.
- Forgot password answers 202 before looking anything up, so neither reply nor timing reveals the account; the 3-an-hour cap is one atomic write.
- Log in with an unknown email runs a dummy bcrypt, so its timing matches a wrong password.
- Hashing: bcryptjs cost 12, salted; the hash never leaves the server (public user, settings and staff rows checked); log calls carry ids and reasons only, and bad-JSON bodies (400) are not logged.
- Cookie: `plainpost.sid`, HttpOnly, Secure, SameSite=Lax, cleared with the same flags on log out and account deletion. Every change needs the CSRF header token.
- Secure defaults: a missing setting or a short SESSION_SECRET stops the API; no debug mode exists; errors show a plain message.
- `/e2e/make-admin` and `/e2e/emails` exist only in server/scripts/e2e-api.ts, which only playwright.config.ts starts; server/src/index.ts and app.ts never import it.
- Authentication: `/api/posts`, `/api/settings` are behind `requireUser`, `/api/admin` behind `requireAdmin`; the dashboard, trash, settings and editor pages are behind `RequireAuth`.

## Noted
- A locked account answers 429 without checking the password, faster than a wrong password; sign-up already says which emails have accounts (plan accepts this), so it reveals nothing new.
- Sign up checks for a taken email before hashing, so it is faster for a taken email; same reason as above.
- `proxy: true` trusts X-Forwarded-Proto from anyone; faking it only lets the faker's own client receive its own cookie over HTTP.
- Settings wrong-password checks share the parallel-check gap of finding 1, but need a logged-in session first.
- The reset token sits in the page URL; the reset page loads nothing from other sites, and browsers send only the origin to other sites by default.

## Not tested
- Real email (Resend) and the real database: only the in-memory MongoDB test app was used.
- The browser side of these flows was read, not driven (no new Playwright test); behaviour behind a real TLS front door was not tested.
- File uploads, payments and AI features do not exist in this app.
