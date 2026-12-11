# T49: Security: hostile input

Milestone: M5 · Type: security · Depends on: T21

## What to review
Everything a user or another site can send. Try to break:
- Oversized and wrong-type fields on every endpoint.
- NoSQL operator injection ({"$gt":""}) in JSON bodies and query strings.
- Regex injection in the admin search.
- Markdown with script tags, iframes, javascript: links, event handlers, data: URLs and SVG.
- Titles and usernames that contain HTML.
- CSRF: a changing request without the token, and with another session's token.
- CORS: requests from another origin, with and without the login cookie.
- `/login?next=` with `//evil.com`, `/\evil.com`, encoded values and `javascript:` values.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [ ] (Input validation) Every input is checked on the server for type, size and allowed values. Bad input gets a clear error and is never saved.
- [ ] (XSS) Text containing a script tag, saved by one user, shows as plain text to another user and does not run.
- [ ] (Safe user HTML) User HTML is cleaned to an allowlist of tags before it is shown. Scripts and event handlers are stripped.
- [ ] (CSRF) A request that changes something, sent from another site without the app's token, is refused.
- [ ] (CORS) The API allows only the app's own frontend addresses, and never every site together with logins.
- [ ] (Open redirect) A redirect target outside the app's own addresses is ignored.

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
