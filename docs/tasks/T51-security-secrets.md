# T51: Security: secrets in the code and git history

Milestone: M5 · Type: security · Depends on: T21

## What to review
Keys and passwords in the code, the git history and the settings. Try to break:
- Run gitleaks again over the whole git history and the working tree (it is at C:/Users/avina/AppData/Local/Microsoft/WinGet/Links/gitleaks.exe).
- Check that scripts/secret-scan.mjs covers everything, and that nothing is ignored without a reason in CLAUDE.md.
- Check that .env and every other env file are ignored by git.
- Check that the app refuses to start with a missing or weak SESSION_SECRET.
- Least privilege needs the Atlas and Resend consoles: put it under "Not tested" if it cannot be checked from the project.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [ ] (Secret scanning) The check command scans the tracked files and the git history for keys and passwords, and fails when it finds one.
- [x] (Secrets) The real env file is ignored by git, the app reads every key and password from the environment, and the example env file holds no real values.
- [x] (Env vars) Settings that differ per machine come from the environment, and the app starts from the example env file once its values are filled in.
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.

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

1. **medium: the secret scan does not catch the app's own two credentials (the "Secret scanning" box does not hold).** `npm run secrets` runs gitleaks with its default rules only. Those rules miss a MongoDB Atlas connection string with its password in it (`mongodb+srv://user:pass@host/db`) and a Resend API key (`re_...`) unless the line happens to name it `..._KEY=`. Tried in a throwaway repo with made-up values: both passed the scan, while a `secret: '<hex>'` line failed it as it should. What an attacker gains: if a writer of the code pastes the Atlas string or the Resend key into a source file and the repo is ever pushed or shared, the check stays green. Then whoever reads the repo gets the whole database (every account, password hash and live session id, so they can log in as any writer or admin), or can send email as the app, for example fake reset emails. It is medium because a second mistake is needed: someone has to paste the secret into the code first. Test: `server/src/review-t51.test.ts` (two `it.fails`, plus a passing control).
2. **medium: a git line-ending warning makes the scan of unsaved changes skip silently.** When any edited tracked file has Windows line endings, `git diff` prints a CRLF warning. gitleaks then stops the "unstaged changes" scan with `stderr is not empty`, still says "no leaks found", and exits 0. This happened during this review's own `npm run check`. Tried in a throwaway repo: a session-secret line in one edited file, plus CRLF in another, passed `npm run secrets`. What an attacker gains: a secret pasted into a tracked file goes through the check that runs before the commit. It is caught only by the next check after it is committed, and if the code is pushed or shared before that, it is out (with the same database or email damage as finding 1). It is medium because it needs a pasted secret plus line endings plus a push before the next check. The staged-changes scan probably has the same gap; that was not tested. Test: `server/src/review-t51.test.ts` (`it.fails`).
3. **low: a weak SESSION_SECRET is accepted.** `server/src/config/env.ts` only checks the length (32 or more), so `aaaa...` (32 times) and `changeme` written four times both start the app. What an attacker gains: nothing found. Session ids are random and kept on the server, so knowing the signing secret does not let anyone make a session that works. It is hardening only. (The real .env value looks random and is 64 characters long.)

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

- gitleaks 8.30.1 over the whole history (`--all --reflog`, 69 commits, both branches): no leaks. A dir scan of the working tree found only the ignored `.env`, as expected.
- The real .env values (Atlas URI, its password and host, Resend key, session secret) were compared by exact match against every commit's patch and every non-ignored and ignored file outside node_modules (.work, test-results, .playwright-mcp included). They were found nowhere. Only true/false was printed.
- `.env`, `server/.env`, `client/.env.local`, `e2e/.env`, `.env.production` and `server/.env.test.local` are all git-ignored. `.env.example` is tracked and leaves every secret empty.
- The app takes every key and password from the environment only: `env.ts` handles them, `index.ts` and `make-admin.ts` load .env, and nothing is hardcoded in server or client. The client has no `import.meta.env` and never sees a secret.
- `.env.example`, once its blanks are filled in, passes `loadEnv`. A missing or too-short SESSION_SECRET (or any missing setting) stops the app with a message that names the setting but never its value.
- Unit tests and e2e use the in-memory MongoDB, a fake email sender and a random session secret. Neither loads .env.
- The scan script fails the check when gitleaks reports a leak in history or in plain unstaged changes (exit 1, tried on a throwaway repo) and when gitleaks is missing. No gitleaks config or ignore file exists, so nothing is ignored. This matches "Ignored scan findings: none" in CLAUDE.md.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

- .env also holds MONGODB_USERNAME and MONGODB_PASSWORD, which the app never reads: a second copy of the same credential (the logger already redacts MONGODB_PASSWORD).
- `NODE_ENV` is checked in env.ts but used nowhere, so leaving it unset changes nothing today.
- The scan covers history, staged and unstaged tracked changes. A new file that is not yet staged is caught only once it is staged or committed (by design, see plan).
- The working tree's Atlas URI names a database, is not on authSource=admin, and its user name does not look like admin or root. These structural signs were seen without using the key.

## Not tested
Filled in by the reviewer: what this task did not cover.

- Least privilege (box left unticked): the Atlas database user's roles and the Resend key's permission (full access or sending only) can only be seen in the Atlas and Resend consoles. The keys in .env were not used.
- The real API was not started against Atlas. Startup was checked through `loadEnv` and the e2e copy of the API only.
- File uploads, payments and AI features do not apply.
