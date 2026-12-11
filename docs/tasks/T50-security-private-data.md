# T50: Security: private data in storage, logs and errors

Milestone: M5 · Type: security · Depends on: T21

## What to review
What private data the app keeps, shows and writes down. Try to break:
- What each API answer exposes (emails, password hashes, failed-login counts, internal ids) to the public, to other writers and to staff.
- What the logs hold after login failures, resets, and errors that carry database addresses.
- Raw errors or stack traces reaching the screen or the API.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [x] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [x] (Structured logs) The app logs errors and key events with a time, a level and a message, and never logs a secret or a password.
- [ ] (Error handling) A failure shows the user a plain message and is logged with detail. No raw error or stack trace reaches the screen.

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

- **low: a page that fails while drawing shows the raw error and stack trace (Error handling block does not hold).** The client router (client/src/main.tsx) has no error element, so any render error falls to React Router's built-in page, which prints "Unexpected Application Error!", the error message and the stack, in the production build too. Reproduced: a writer publishes a post of about 99,000 `>` characters; marked overflows its stack and every reader of that post sees "Maximum call stack size exceeded" and a stack trace instead of the post or a plain message. What an attacker gains: nothing private (the stack only names the app's own public script files) and only their own post page breaks, so low; it is still a broken rule. Not given a test, as the task says for low.

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

- API answers as a visitor and as another writer (feed, writer page, post page, session, own posts, settings): no email, password hash, login counters, reset-email times or account id of another writer. Staff lists show emails (as the plan allows) but no hash or counters. server/src/users/review-t50.test.ts keeps these checks.
- Logs after 7 wrong logins (lock included), a wrong email, a reset request, the reset itself and a wrong current password on Settings: no password, guess, reset token, session cookie or email address; every line is JSON with time, level and msg.
- A 500 whose error text quotes a mongodb+srv address with a password: the reply is the plain message, the log keeps the detail with the password redacted.
- Malformed JSON and a malformed percent-encoded address get a plain 400, no parser text or stack. The make-admin script prints no database error text.
- Fields stored: username, email, password hash, role, suspension, lock counters, reset-email times (pruned to the last hour), creation date; each is used by a planned feature. No IP, user agent or browser storage. Deleting an account removes its posts, reset tokens and sessions; reset tokens and trashed posts expire by TTL index.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

- A startup failure logs the database host name (not the password); fine for server logs, worth knowing before logs go to a shared service.
- Logs name accounts only by id, so a lockout cannot be traced to an email from the logs alone; a choice, not a leak.

## Not tested
Filled in by the reviewer: what this task did not cover.

- Real Resend failures, the real .env and Atlas (never used). Logs written by a host or proxy in front of the app (not part of the code yet). Render errors on screens other than the post page and editor were not forced one by one; the missing error element covers them all.
