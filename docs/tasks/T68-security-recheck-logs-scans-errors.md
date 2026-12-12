# T68: Security: logs, error messages and the two scans, after the fixes

Milestone: M6 · Type: security · Depends on: T66

## What to review
The fixes T56 to T62 changed the page shown when a screen fails, the settings check at start-up, what gets logged, and both scans (`git diff 1516140 HEAD`). Try to break:
- Private data in logs and answers: what is logged and returned when a source passes a limit, a log in fails, a delete fails part way or the database fails. No password, token, reset link, email or database address.
- What the per-source counts store (the `rate_limits` collection), and for how long.
- The page shown when a screen fails while drawing: does any raw error, stack trace or post text reach the reader, on every kind of page?
- The secret scan: run it again over the whole git history and the working tree. Paste made-up keys in a throwaway repository, in the shapes this app uses, and check that they are caught. Check that the rule for example domains in `.gitleaks.toml` cannot hide a real address, and that every ignored finding has a reason in `CLAUDE.md` that still holds.
- The dependency scan: run it again, check that it covers every workspace, what level it fails at, and what it ignores. Check `.github/workflows/audit.yml` for anything that gives away access.
- The throwaway e2e API (`server/scripts/e2e-api.ts`) with its raised limits and test-only routes: confirm the real entry `server/src/index.ts` cannot reach them.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [x] (Structured logs) The app logs errors and key events with a time, a level and a message, and never logs a secret or a password.
- [ ] (Error handling) A failure shows the user a plain message and is logged with detail. No raw error or stack trace reaches the screen.
- [x] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [ ] (Secret scanning) The check command scans the tracked files and the git history for keys and passwords, and fails when it finds one.
- [x] (Secrets) The real env file is ignored by git, the app reads every key and password from the environment, and the example env file holds no real values.
- [x] (Dependency scanning) The check command scans the project's packages for known security problems, and fails when it finds a serious one.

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
Two boxes are not ticked: Secret scanning (F1, F2, F3) and Error handling (F4, F6).

### F1 · medium · The secret scan says "no secrets found" for a key in a UTF-16 file or in a merge commit
What could happen: a file holding the database address and password is committed, the check passes, and anyone who can read the repository can open the database and take over every account.
What it takes: the owner commits a key by mistake in one of two ways, and the repository is readable by others. Either the file is saved as UTF-16, which is what `>` writes in the Windows PowerShell that comes with Windows (git treats such a file as binary, and gitleaks skips it), or the key is added while finishing a merge (gitleaks does not read what a merge commit itself changed). A check run before the merge is committed does see it.
Shown by: `server/src/review-t68.test.ts`, the two F1 tests (expected failures) next to a control that finds the same line in an ordinary file.
A fix must: make `npm run secrets` fail for the same key in a tracked UTF-16 file and in a change made by a merge commit, or fail with a plain message when it meets a tracked file it cannot read.

### F2 · medium · The secret scan misses a database password that contains a quote mark or an angle bracket
What could happen: the same as F1: a working database address with its password is committed and the check passes.
What it takes: the database password contains `'`, `"`, `<`, `>` or a backtick. The MongoDB driver accepts all of these unescaped, but the rule in `.gitleaks.toml` stops at them. Atlas's generated passwords hold only letters and numbers, so this needs a hand-picked one, committed by mistake, in a readable repository.
Shown by: `server/src/review-t68.test.ts`, the four F2 tests (expected failures). The backtick was tried by hand.
A fix must: catch a database address with any password the driver accepts, while a placeholder such as `<password>` still passes.

### F3 · low · A session secret written as a fallback in code passes the secret scan
What could happen: `process.env.SESSION_SECRET ?? '<64 random characters>'` is committed and not reported; the usual forms (`SESSION_SECRET=...`, `secret: '...'`, YAML, PowerShell) are. With the secret alone nobody gets in, since a session id is also needed and cannot be guessed; someone who can also read the stored sessions could sign them and use them.
A fix would: add a rule for a long random text on a line that names `SESSION_SECRET`.

### F4 · low · An API that cannot get its port says "API started" and stays running
What could happen: with the port already taken, the log says "API started", no error is logged, and the process neither serves anything nor stops. The owner may believe new code is live, such as a security fix, while the old copy still answers. Express 5 hands the listen error to the callback in `server/src/index.ts`, which ignores it. Seen by starting the real entry twice on one port, on a throwaway database.
A fix would: log the error and stop with a failing exit code when listening fails.

### F5 · low · A database failure writes the database server's address to the log
What could happen: when the database cannot be reached, the log holds its host and port (`connect ECONNREFUSED <host>:<port>`, `querySrv ENOTFOUND <host>`). The user name and password are not there. Someone who can read the logs learns which server to try, and still needs a password. `make-admin` already leaves this out on purpose.
A fix would: take the hosts of `MONGODB_URI` out in `redact` (`server/src/lib/logger.ts`).

### F6 · low · A staff search with a null character answers 500 and logs the typed text
What could happen: `GET /api/admin/accounts?q=<text>%00` gives 500 instead of 400, and the error line in the log holds the search text, which may be part of someone's email. Only an admin can do it.
A fix would: refuse control characters in the search with the normal 400 answer.

## Tried and held
- Logs and answers, with made-up private data through the whole API: sign up, wrong log ins past both limits, reset requests past the limit, a delete failing part way, bad JSON, bad encodings, a body over 1 MB, bad cookies, and the database stopped under the real `server/src/index.ts`. No password, token, reset link or post text was logged; every 500 answer was the plain sentence. A source past its limit logs only the action and the address (IPv6 as its /64).
- Nine broken or unreachable database addresses at start-up: none printed the password.
- `rate_limits`: each count holds the action, the source address, a hash of the email, and the times of at most 10 attempts. The TTL index is there; a count goes 15 minutes to 1 hour after the last counted attempt. 300 attempts at once on a new key gave no error.
- The page for a failed screen: 13 addresses, public, writer and staff, each with 6 kinds of broken API answer (nulls, objects for text, bad dates, empty, an HTML error page with a fake stack as 502 and as 200). No raw error, stack or answer text reached a page.
- Secret scan on this repository: history, staged and unstaged changes, and a separate scan of all tracked files found nothing. No password, key or database host from `.env` is in any commit or commit message (checked without printing them). The one merge commit changed nothing itself.
- Secret scan on throwaway repositories: caught the app's keys in env files, `.env.example`, YAML, JSON, TypeScript, PowerShell and plain text, weak database passwords, deleted files, other branches, staged files, renamed files.
- The example-domain rule: `example.com.evil.net`, `my-example.com`, `example.mongodb.net`, and an example host before or after a real one in a multi-host address were all still caught.
- Dependency scan: 0 known problems now. In scratch projects it failed on a high problem in a workspace's normal, dev, optional and peer packages, on an alias and on a package from another address, and on a moderate one in all but dev packages. Every package in the lock file comes from the npm registry with a checksum, apart from six bundled inside another package.
- `audit.yml`: read-only access, no secrets, not run for pull requests from outside.
- The real entry answers 404 for `/e2e/emails` and `/e2e/make-admin`, imports nothing from `server/scripts`, and passes no raised limits.

## Noted
- `CLAUDE.md` says no findings are ignored, and that is true. But a `gitleaks:allow` comment or a `.gitleaksignore` file would silence one without the check asking for a reason.
- The scan also skips commit messages, images, PDFs, SVGs and `package-lock.json` (gitleaks's own defaults), and misses `pass: '...'` as a separate option and `mongosh --password ...`.
- An example address joined to a real one by a comma with no space hides the real one, and the bare host name `example` counts as an example domain. Both look too odd to matter.
- With `NODE_ENV=production` or `omit=dev` set, the dependency scan skips dev packages. Neither is set here or in the workflow.
- The workflow names its actions by version tag, not by exact commit, and `npm ci` may run packages' install scripts; the job can only read the code.
- `rate_limits` keeps the source address as plain text and the email as an unsalted hash, so someone with the database could check a guessed email, for at most about an hour. "What the app remembers" in the plan does not list the address.
- Addresses outside `/api` get Express's own 404 page, which repeats the address, escaped. It holds no error detail.
- On the Vite development server, a malformed address such as `/%E0%A4%A` shows an empty page.
- `/api/health` answers ok while the database is down.

## Not tested
- The workflow on GitHub itself; it was only read.
- The real database, real email and the live hosting setup, which does not exist yet, including who can read its logs and for how long.
- Log in, session and account rules beyond what they log (T67).
- The built production web app; pages were tested on the development server.
