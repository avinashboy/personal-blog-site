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
- [ ] (Secrets) The real env file is ignored by git, the app reads every key and password from the environment, and the example env file holds no real values.
- [ ] (Env vars) Settings that differ per machine come from the environment, and the app starts from the example env file once its values are filled in.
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

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

## Not tested
Filled in by the reviewer: what this task did not cover.
