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
- [ ] (Structured logs) The app logs errors and key events with a time, a level and a message, and never logs a secret or a password.
- [ ] (Error handling) A failure shows the user a plain message and is logged with detail. No raw error or stack trace reaches the screen.
- [ ] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [ ] (Secret scanning) The check command scans the tracked files and the git history for keys and passwords, and fails when it finds one.
- [ ] (Secrets) The real env file is ignored by git, the app reads every key and password from the environment, and the example env file holds no real values.
- [ ] (Dependency scanning) The check command scans the project's packages for known security problems, and fails when it finds a serious one.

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
