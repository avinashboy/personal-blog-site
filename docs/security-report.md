Covers commit: 4ff4841
Security tasks: T47, T48, T49, T50, T51, T52, T67, T68
Waiting for fixes: none

# Security report

Checked on 2026-12-12 by six fresh reviewers, one per area: logins and sessions, who can see what, hostile input, private data, secrets, and dependencies. Everything ran against the app on this machine with an in-memory database and a fake email sender. What you said matters most: taking over accounts. Who might try: strangers, and any writer who signs up for free.

Checked again on 2026-12-12 and 13, after the fixes T53 to T66, by two fresh reviewers: one on logins, sessions, limits and account deletion (T67), one on logs, error messages and the two scans (T68). They looked at what the fixes changed and how it works together, with the same answers about what matters most. They found 17 to 25 below.

This check lowers risk. It does not replace a professional security review, which an app that handles money or sensitive data should have.

## Found
1 high, 7 medium, 17 low over both checks. The first check and its fixes gave 1 to 16 (12 to 16 were found while fixing the others), all fixed. The second check gave 17 to 25: 4 medium and 5 low.

### High
1. **Password guesses sent at the same moment give the right one away.** A stranger who knows an email sends a batch of guesses all at once: every guess is checked, and the right one is the only one answered "locked" instead of "wrong". The attacker waits out the 15-minute lock and logs in as that writer or admin. It takes only the email address. Test: `server/src/auth/review-t47.test.ts`, marked as an expected failure. Recommended: fix now. State: fixed: T63.

### Medium
2. **No limit per source, so one machine can try a common password on every account.** An attacker with a list of emails tries "Password1" on each, staying under 5 misses per account, and takes over the accounts that use it. It takes victims with a common password. Test: `server/src/auth/review-t47.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T60.
3. **The secret scan does not recognise this app's own two keys.** A database address with its password or a Resend key pasted into a source file passes the check; if the code is then shared or pushed, whoever reads it gets the whole database or can send email as the app. It takes a second mistake: someone pastes the key into the code. Test: `server/src/review-t51.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T61.
4. **The scan of unsaved changes can stop early and still say "no leaks found".** When an edited file has Windows line endings, gitleaks quits that scan quietly and the check passes, so a pasted secret is caught only after it is committed. It takes a pasted secret, those line endings, and a push before the next check. Test: `server/src/review-t51.test.ts`, marked as an expected failure. Recommended: fix before going live. State: fixed: T62.
17. **Changing the password does not end a login copied from the same browser.** Someone who copied a writer's or admin's login cookie stays logged in after the password change meant to get rid of them, for up to 90 days from log in, and can post, edit and trash in their name or use the staff tools. It takes a copy of the cookie from the very browser the password is changed in (malware, or a moment at the unlocked computer); no way to get it through the app was found. Logging out there, or a reset link, does end it. Test: `server/src/review-t67.test.ts`, marked as an expected failure. Recommended: fix before going live. State: open.
18. **A log out during a password change is undone.** The browser says it logged out but is logged in again, so the next person at a shared computer is in the writer's account. It takes a log out within the fraction of a second the change runs; an attacker cannot cause it. Test: `server/src/review-t67.test.ts`, marked as an expected failure. Recommended: fix before going live. State: open.
19. **The secret scan misses a key in a UTF-16 file or in a merge commit.** A database address with its password is committed, the check passes, and whoever reads the code can open the database and take over every account. It takes a key committed by mistake in one of those two ways (UTF-16 is what `>` writes in Windows PowerShell), and code that others can read. Test: `server/src/review-t68.test.ts`, marked as an expected failure. Recommended: fix before going live. State: open.
20. **The secret scan misses a database password that contains a quote mark, a backtick or an angle bracket.** The same damage as 19. It takes a hand-picked password with one of those characters (Atlas's generated ones have none), committed by mistake, and code that others can read. Test: `server/src/review-t68.test.ts`, marked as an expected failure. Recommended: fix before going live. State: open.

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
21. **A post saved while its writer's account is being deleted is left behind.** It stays in the database although Settings promises everything goes; nobody can open it, and an attacker gains nothing. Recommended: leave. State: open.
22. **A session secret written as a fallback in code passes the secret scan.** The secret alone lets nobody in; someone who can also read the stored sessions could use them. Recommended: leave. State: open.
23. **An API that cannot get its port says "API started" and stays running.** The owner may believe new code is live, such as a security fix, while the old copy still answers. Recommended: leave. State: open.
24. **A database failure writes the database server's address to the log.** Someone who can read the logs learns which server to try, but not the user name or password. Recommended: leave. State: open.
25. **A staff search with a null character answers 500 and logs the typed text.** Only an admin can do it; the text may be part of someone's email. Recommended: leave. State: open.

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
- Two or more sources together can still lock an owner out of log in, or use up their 3 reset emails an hour; the links sent still reach the owner and work.
- If the database fails right after a password change is stored, reset links already sent stay usable until their hour is up.
- Each password check keeps the single API process busy for about 0.2 seconds, so other requests wait.
- With NODE_ENV missing, the start-up warning about `trust proxy` stays silent.
- A `gitleaks:allow` comment or a `.gitleaksignore` file would silence the secret scan without the check asking for a reason; neither is used today.
- The secret scan also skips commit messages, images, PDFs and the lock file, and misses a database password written as a separate option.
- The per-source counts keep the source address as plain text and the email as a hash, for at most about an hour; the plan's "What the app remembers" does not list the address.
- The dependency scan workflow names its actions by version tag, not by exact commit; it can only read the code.
- `/api/health` answers ok while the database is down.

## Tested
- Logins and sessions: lockout under parallel and spread guesses, session fixation, sessions ending on log out, password change, reset, suspension and deletion, reset tokens (randomness, hashing, one use, expiry), forgot-password replies and timing, cookie flags, test-only routes kept out of the real app.
- Who can see what: one writer on another's posts by id in any casing for every action, extra fields in saves, public routes with drafts, hidden, trashed and suspended writers' posts, writers on staff routes, admins suspending admins, another account's id in settings.
- Hostile input: operator injection and wrong types in every field, every length limit, oversized and broken bodies, query-string tricks, regex in staff search, CSRF on every changing endpoint, CORS from other origins, 25 Markdown/HTML attack payloads, HTML titles in a real browser on every screen that shows them, `/login?next=` redirect tricks.
- Private data: what every answer shows to a visitor, another writer and staff; the logs after failed logins, lockouts and resets; errors that quote the database address; what is stored and why.
- Secrets: gitleaks over all 69 commits and the working tree, the real key values matched against every commit and file (found nowhere), env files ignored, the app starting only with every setting present.
- Dependencies: npm audit at every level over all workspaces, failing on a known-bad package and when the registry is unreachable, lockfile sources.
- Second check, logins and accounts (T67): guessing past the limits with parallel guesses, other spellings of an email, wrong-type fields, right log ins mixed in and guesses through Settings; right and wrong passwords while locked; all 18 routes for logged-in users and staff as a visitor, writer, suspended and deleted account; every changing route without the token; delete, reset, password change and suspension racing each other; the database failing in the middle of each.
- Second check, logs, errors and scans (T68): made-up private data through the whole API, looking for it in logs and answers; what the per-source counts store; 13 pages with 6 kinds of broken answer each; made-up keys in throwaway repositories in many file types, branches and deleted files; the values in `.env` against every commit; known-bad packages of every kind; the real API for test-only routes.

## Not tested
- Least privilege: the database user's roles and the email key's permissions can only be seen in the Atlas and Resend websites.
- The real database, real email, and the hosting setup, TLS front door and live site, which do not exist yet.
- The screens' own login guards were read, not driven, for logins and access; screens other than the post page were not forced to crash one by one.
- Markdown cleaning in browsers other than Chromium.
- Advisories npm does not list, package signatures, and the packages' own source code.
- File uploads, payments and AI features: the app has none.
- Second check: answer times measured statistically, an API or database frozen for over a minute in the middle of a delete, several copies of the API, the built production web app, and the dependency scan workflow on GitHub (only read).
