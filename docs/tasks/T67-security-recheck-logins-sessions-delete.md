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
- [ ] (Authentication) Pages and actions for logged-in users refuse a visitor who is not logged in, including direct requests that skip the screen.
- [ ] (Authorization) Every action checks on the server that this user may do it. Hiding a button does not count as the check.
- [ ] (Brute force) Repeated wrong passwords for one account, or from one source, are slowed down or locked out.
- [ ] (Secure cookies) The login cookie is set with HttpOnly, Secure and SameSite.
- [ ] (CSRF) A request that changes something, sent from another site without the app's token, is refused.
- [ ] (Account recovery) A reset link works once and expires. The reset page gives the same answer whether or not the email has an account.
- [ ] (Secure defaults) With a setting missing, the app takes the safe path: debug mode off, new things private, access refused.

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
Filled in by the reviewer, worst first. "None" when nothing was found.

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

## Not tested
Filled in by the reviewer: what this task did not cover.
