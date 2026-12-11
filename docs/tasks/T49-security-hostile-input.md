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
- [x] (Input validation) Every input is checked on the server for type, size and allowed values. Bad input gets a clear error and is never saved.
- [x] (XSS) Text containing a script tag, saved by one user, shows as plain text to another user and does not run.
- [x] (Safe user HTML) User HTML is cleaned to an allowlist of tags before it is shown. Scripts and event handlers are stripped.
- [x] (CSRF) A request that changes something, sent from another site without the app's token, is refused.
- [x] (CORS) The API allows only the app's own frontend addresses, and never every site together with logins.
- [x] (Open redirect) A redirect target outside the app's own addresses is ignored.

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
None.

## Tried and held
Tests: `server/src/review-t49.test.ts`, `client/src/lib/review-t49.test.ts`, `e2e/review-t49.spec.ts`.
- Operator objects (`{"$gt":""}`, `{"$ne":null}`), arrays, numbers, booleans and null in every field of sign-up, login, forgot/reset password and post save: 400 with a field error (login 401, reset 410), nothing saved, no login. Extra keys (`status`, `hidden`, `userId`, `role`, `__proto__`, `constructor`) are dropped.
- One past every limit (username 31, email 255, password 73 chars or 73+ bytes, title 201, slug, text 100,001): 400, nothing saved. A 1.1 MB body gets 413 JSON; broken JSON gets 400 JSON; no stack or library name in either.
- Query strings: `q[$regex]=`, `page[$gt]=`, repeated keys, odd page numbers: plain text or 400. Admin search with `.*`, `(a+)+$`, `[`, `\`: literal, empty, fast. Odd path ids and usernames (encoded objects, `%00`, bad UTF-8, 5,000 chars): 400 or 404, never 500.
- CSRF: every changing endpoint (posts, publish, trash, PUT, settings, delete account, logout, login, sign-up) refuses no token, an empty or wrong one, and another session's token (403, nothing changed); a form-encoded cross-site post is refused; the token changes at login.
- CORS: other origins (`evil`, `null`, a look-alike suffix, another port) never get their origin or `*` back, with or without the cookie, also on preflight; the app's own origin gets credentials.
- 25 extra Markdown/HTML payloads (encoded and spaced `javascript:`, autolinks, reference links, images, `data:`, `vbscript:`, SVG, `details ontoggle`, noscript mXSS, `base`, `meta refresh`, `link`, `target`, `formaction`, `background`, `id`/`name` clobbering, `template`): nothing runnable survives; every link has the fixed `rel`.
- A title made of `<img onerror>` and `<script>` shows as plain text, running nothing, on Home, writer page, post page, My posts, the editor rail and the staff Posts list (real browser).
- `/login?next=` with `//`, `/\`, tab, encoded, `javascript:`, `https:` and Unicode slash values: always lands on this site (unit and real browser).

## Noted
- Wrong-type login fields get 401 "Email or password is wrong." rather than 400; clear, and nothing is saved.
- An oversized body (over 1 MB, only reachable by a hand-made request) gets 413 with the vague text "Bad request".
- No Content-Security-Policy or other security headers yet; the plan lists them for "Before going live".
- Each visitor's first page load stores a session (holding the CSRF token) in MongoDB, as the plan decided.

## Not tested
- The production setup (Express serving the built app from one address, TLS front door): it does not exist yet.
- Markdown cleaning in browsers other than Chromium; the jsdom unit run and the existing Chromium e2e cover DOMPurify only there.
- File uploads, payments and AI features (not in the app).
