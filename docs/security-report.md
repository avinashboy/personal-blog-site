Covers commit: 1516140
Security tasks: T47, T48, T49, T50, T51, T52
Waiting for fixes: none

# Security report

Checked on 2026-12-12 by six fresh reviewers, one per area: logins and sessions, who can see what, hostile input, private data, secrets, and dependencies. Everything ran against the app on this machine with an in-memory database and a fake email sender. What you said matters most: taking over accounts. Who might try: strangers, and any writer who signs up for free.

This check lowers risk. It does not replace a professional security review, which an app that handles money or sensitive data should have.

## Found
1 high, 3 medium, 12 low (the last five found while fixing the others).

### High
1. **Password guesses sent at the same moment give the right one away.** A stranger who knows an email sends a batch of guesses all at once: every guess is checked, and the right one is the only one answered "locked" instead of "wrong". The attacker waits out the 15-minute lock and logs in as that writer or admin. It takes only the email address. Test: `server/src/auth/review-t47.test.ts`, marked as an expected failure. Recommended: fix now. State: fixed: T63.

### Medium
2. **No limit per source, so one machine can try a common password on every account.** An attacker with a list of emails tries "Password1" on each, staying under 5 misses per account, and takes over the accounts that use it. It takes victims with a common password. Test: `server/src/auth/review-t47.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T60.
3. **The secret scan does not recognise this app's own two keys.** A database address with its password or a Resend key pasted into a source file passes the check; if the code is then shared or pushed, whoever reads it gets the whole database or can send email as the app. It takes a second mistake: someone pastes the key into the code. Test: `server/src/review-t51.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T61.
4. **The scan of unsaved changes can stop early and still say "no leaks found".** When an edited file has Windows line endings, gitleaks quits that scan quietly and the check passes, so a pasted secret is caught only after it is committed. It takes a pasted secret, those line endings, and a push before the next check. Test: `server/src/review-t51.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T62.

### Low
5. **A stolen login cookie can be kept alive forever.** The session renews on every use with no cap on its total age; no way to steal the cookie was found. Recommended: leave. State: fixed: T53.
6. **Anyone can keep any account locked on purpose.** Five wrong passwords every 15 minutes keep a writer or admin locked out; a reset still lets them in. Recommended: leave. State: fixed: T54.
7. **Every visit without a cookie stores a new session.** A script could fill the session store; no harm beyond storage was found. Recommended: leave. State: fixed: T55.
8. **A page that fails while drawing shows the raw error and stack trace.** A writer can publish a post that crashes the renderer, so readers of that one post see technical text instead of a plain message; nothing private leaks. Recommended: leave. State: fixed: T56.
9. **A weak SESSION_SECRET is accepted.** Only its length is checked; session ids are random and kept on the server, so nothing is gained. Recommended: leave. State: fixed: T57.
10. **The dependency scan lets medium-level advisories pass unseen.** There are none today; a future one in the Markdown cleaner could matter. Recommended: leave. State: fixed: T58.
11. **The dependency scan runs only by hand.** New advisories go unseen until someone runs the check; matters once the app is live. Recommended: leave. State: fixed: T59.
12. **A log in with the old password could slip through while the password was being replaced.** Someone who already had the old password, and whose log in was being checked at the very moment a reset or a Settings password change finished, stayed logged in; a password change held the same way could even replace the owner's new password. It takes the old password and a window of well under a second. Found by worker 37 while fixing T63, after the six reviews, and proved with a test. Test: `server/src/auth/oldPasswordRace.test.ts`. State: fixed: T64.
13. **An account could be deleted with the old password while that password was being replaced.** A Delete account request whose password was being checked at the very moment a reset finished still removed the account and all its posts, for good. It takes the old password, a browser already logged in, and a window of well under a second. Found while fixing T64 and proved with a test. Test: `server/src/auth/oldPasswordRace.test.ts`. State: fixed: T65.
14. **A login started during a suspension could work again once the suspension was lifted.** A log in, a password reset or a Settings password change being processed at the very moment staff suspended the account left a stored session: refused while suspended, usable after. It takes the account's own password or reset link. Found while fixing T64 and proved with tests. Test: `server/src/auth/oldPasswordRace.test.ts`. State: fixed: T65.
15. **An account could be deleted while staff were suspending it.** A Delete account request whose password was being checked at the very moment staff suspended the account still removed it and all its posts, for good, so staff lost what they had suspended it for. It takes the account's own password and a window of well under a second. Found while fixing T65 and proved with a test. Test: `server/src/auth/oldPasswordRace.test.ts`. State: fixed: T66.
16. **A delete that failed part way locked the owner's password.** If the database failed or the API stopped during a delete, the account stayed but its password could no longer be changed or reset, even if someone else knew it; only deleting again worked. Whether someone can cause it on purpose was not tested. Found while fixing T65 and proved with tests. Test: `server/src/auth/oldPasswordRace.test.ts`. State: fixed: T66.

## Noted
- A locked account answers faster than a wrong password, and sign-up says which emails have accounts; the plan accepts this.
- `proxy: true` trusts X-Forwarded-Proto from anyone; faking it only affects the faker's own cookie.
- A trashed post can be restored for up to about a minute after its 30 days, until the database cleanup runs.
- Ids show when an account or post was created.
- A deleted account's username can be taken by a new sign-up, as planned.
- Wrong-type login fields get 401 rather than 400; an over-1 MB body gets 413 with the vague text "Bad request".
- No Content Security Policy or other security headers yet; the plan leaves them for before going live.
- A startup failure logs the database host name, not its password.
- `.env` also holds MONGODB_USERNAME and MONGODB_PASSWORD, which the app never reads.
- In the check command, a failing test stops the run before the dependency scan.

## Tested
- Logins and sessions: lockout under parallel and spread guesses, session fixation, sessions ending on log out, password change, reset, suspension and deletion, reset tokens (randomness, hashing, one use, expiry), forgot-password replies and timing, cookie flags, test-only routes kept out of the real app.
- Who can see what: one writer on another's posts by id in any casing for every action, extra fields in saves, public routes with drafts, hidden, trashed and suspended writers' posts, writers on staff routes, admins suspending admins, another account's id in settings.
- Hostile input: operator injection and wrong types in every field, every length limit, oversized and broken bodies, query-string tricks, regex in staff search, CSRF on every changing endpoint, CORS from other origins, 25 Markdown/HTML attack payloads, HTML titles in a real browser on every screen that shows them, `/login?next=` redirect tricks.
- Private data: what every answer shows to a visitor, another writer and staff; the logs after failed logins, lockouts and resets; errors that quote the database address; what is stored and why.
- Secrets: gitleaks over all 69 commits and the working tree, the real key values matched against every commit and file (found nowhere), env files ignored, the app starting only with every setting present.
- Dependencies: npm audit at every level over all workspaces, failing on a known-bad package and when the registry is unreachable, lockfile sources.

## Not tested
- Least privilege: the database user's roles and the email key's permissions can only be seen in the Atlas and Resend websites.
- The real database, real email, and the hosting setup, TLS front door and live site, which do not exist yet.
- The screens' own login guards were read, not driven, for logins and access; screens other than the post page were not forced to crash one by one.
- Markdown cleaning in browsers other than Chromium.
- Advisories npm does not list, package signatures, and the packages' own source code.
- File uploads, payments and AI features: the app has none.
