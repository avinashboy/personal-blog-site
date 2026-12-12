# T67: Security: logins, sessions, limits and account deletion, after the fixes

Milestone: M6 · Type: security · Depends on: T66

## What to review
The code for logging in, sessions, the limits per account and per source, CSRF tokens, password reset, password change, suspension and account deletion was largely rewritten by the fixes T53 to T66 (`git diff 1516140 HEAD -- server/src`). Review it as a whole, as it works together now. Try to break:
- Guessing passwords past the account lock and the per-source limits: parallel guesses, different spellings of one email (case, spaces, unusual letters), missing or wrong-type fields, own right log ins mixed in to win back attempts, guesses through Settings instead of log in, a forged X-Forwarded-For.
- The limits used against other people: locking a victim out, or using up a shared count on purpose.
- Any answer or timing that tells a right password from a wrong one while locked, limited or suspended.
- Sessions that survive log out, a password change, a reset, suspension or deletion, including requests caught mid-check; the 90-day total age; a session planted before log in.
- Any route that trusts `req.session.userId` without `sessionUser`, or that a suspended or deleted account can still use.
- The CSRF token kept in a visitor cookie: changes sent from another site, a token planted or reused across log in, sign up, reset and log out.
- Account deletion: one writer deleting or blocking another's account, a delete, suspend, reset and password change racing each other, two deletes at once, a post saved or published while its writer's delete is running, and what is left behind after a delete (posts, sessions, reset tokens).
- What a database failure in the middle of each of these leaves open: does it refuse, or let someone in?
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [x] (Authentication) Pages and actions for logged-in users refuse a visitor who is not logged in, including direct requests that skip the screen.
- [x] (Authorization) Every action checks on the server that this user may do it. Hiding a button does not count as the check.
- [x] (Brute force) Repeated wrong passwords for one account, or from one source, are slowed down or locked out.
- [x] (Secure cookies) The login cookie is set with HttpOnly, Secure and SameSite.
- [x] (CSRF) A request that changes something, sent from another site without the app's token, is refused.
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

### F1 · medium · Changing the password does not end a login copied from the same browser
- **What could happen:** someone who has copied a writer's login cookie stays logged in after the writer changes the password to get rid of them, for up to 90 days. They can keep posting, editing and trashing posts in the writer's name, or use the staff tools if the account is an admin's. They cannot change the password or delete the account, which need the password.
- **What it takes:** a copy of the login cookie from the very browser the password is changed in (malware, or a moment at the unlocked computer). No way to get that cookie through this app was found. Change password keeps the same session id and writes the new password version into it, so the copy becomes valid again too. Log out in that browser, or a reset link, does end it.
- **Shown by:** `server/src/review-t67.test.ts`, "F1: ends a login that was copied from this browser before the change" (expected failure: the copied cookie gets 200, not 401).
- **A fix must:** give the browser that changes the password a fresh session id and make the old id worthless, while that browser stays logged in and its next change still passes the CSRF check.

### F2 · medium · A log out during a password change is undone
- **What could happen:** the writer clicks Change password and then Log out. The log out says it worked, but when the change finishes it stores the session again and sends the cookie back, so the browser is logged in again. The next person at a shared computer is in the writer's account.
- **What it takes:** a log out within the fraction of a second the password change takes, in the same tab or another one. An attacker cannot cause it. Seen in a real browser (Chromium, throwaway API): logged in again in 1 of 3 tries with one tab and 3 of 3 with two tabs. In the other 2, the browser was logged out but a copy of its old cookie worked again.
- **Shown by:** `server/src/review-t67.test.ts`, "F2: does not bring back a login that was logged out while the change was running" (expected failure: 200 and 200, not 401 and 401).
- **A fix must:** keep this browser logged in after a password change only if its session is still stored at that moment. A fresh session id alone (F1) does not fix this one.

### F3 · low · A post saved while its writer's account is being deleted is left behind
- **What could happen:** a post created from a second tab after the posts are removed and before the account is, stays in the database for good, although Settings promises everything goes. Nobody can open it: it is on no public page, and a new account with the same username does not get it. An attacker gains nothing. If it was also published in that moment, the staff list counts it but cannot show it.
- **What it takes:** the writer saving a new post in the few milliseconds between those two steps of their own delete. Reproduced by holding the delete at that point.
- **A fix would:** refuse new posts while the account is marked as being deleted, or remove the writer's posts once more after the account is gone.

## Tried and held
All on the in-memory database with the fake email sender.
- **Guessing:** 30 guesses on one account in 6 parallel rounds, spelled four ways (capitals, spaces, tab, no-break space) and mixed with 30 right log ins to the guesser's own account: 4 were checked, the rest got 429, and the account did not lock. The Kelvin-sign spelling shares the same count. Missing, array, object, number and over-long fields get 401, count towards the source limit and never touch an account's lock. Wrong guesses in Settings lock log in too.
- **Locked:** right and wrong passwords get the same answer on log in and in Settings, and the password is never looked at, so timing cannot tell them apart.
- **Sessions:** a log in replaces the session id and the CSRF token; the old id, a made-up id and a logged-out cookie get 401. A log in made during a delete is worthless afterwards.
- **Routes:** all 18 routes for logged-in users and staff, and odd spellings of the paths, refuse a visitor and an account flagged suspended whose session is still stored (401, staff 404). A writer gets 404 from every staff route. A deleted account's session gets 401, 403 or 404 everywhere. Every `req.session.userId` use outside `session.ts` is either the CSRF token choice or the log out log line.
- **CSRF:** every one of the 17 changing routes, log in, sign up, reset and log out included, answers 403 without the token. The visitor's token stops working after log in, and an earlier login's token after the next one.
- **Races:** delete, password change and reset at once (6 rounds): the reset won each time and only its browser stayed logged in. Two deletes at once both finish cleanly. A suspension that lands before the delete is confirmed stops the delete.
- **Database failures:** with one collection failing at a time, log in, the login guard and the source limit answer 500 and let nobody in. A password change or reset that fails while ending sessions still leaves every older session worthless. A failed delete takes its mark back and the account still works. A failed log out answers 500, so the app does not claim it worked.
- **Already covered by tests that pass:** forged X-Forwarded-For, one source unable to keep an owner locked out, a log in, password change or delete caught mid-check by a reset or suspension, the 90-day total age, and at most 3 reset emails an hour.
- The changed code was read against every rule in CLAUDE.md. Nothing else broke one.

## Noted
- Two or more sources together can still lock an owner out of log in (4 + 1 wrong passwords), and can use up their 3 reset emails an hour; the links those send still reach the owner and work. This follows from the limits in the plan.
- A suspension that lands just after a delete is confirmed answers "suspended", and then the account is gone and its username and email are free.
- If the database fails right after a password change is stored, the writer sees an error, and reset links already sent stay usable until their hour is up.
- With `NODE_ENV` missing, the app counts as development, so the startup warning about `trust proxy` (T22) stays silent. Nothing else depends on it.
- bcryptjs kept the single API process busy for about 0.2 seconds at a stretch per password check, so other requests wait. Matters for the rate limiting planned before going live.
- A visitor's CSRF token can be planted from a sibling subdomain: accepted in the plan, and no worse than it says.

## Not tested
- The live setup: HTTPS front door, `trust proxy`, MongoDB Atlas, real email through Resend, several copies of the API.
- Answer times were not measured statistically; timing was judged from which steps run.
- An API or database freeze of over a minute in the middle of a delete (a risk the plan states).
- Browsers other than Chromium.
- Logs, error messages and the scans: T68.
