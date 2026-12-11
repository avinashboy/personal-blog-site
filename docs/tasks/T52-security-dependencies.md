# T52: Security: dependencies

Milestone: M5 · Type: security · Depends on: T21

## What to review
The packages the app uses. Try to break:
- Run npm audit again at all levels, not only high.
- Check that the check command runs it over all workspaces.
- Judge whether letting moderate findings pass (--audit-level=high) is right for this app.
- A finding deep in a dev-only tool that cannot be fixed in the project is low, with its reason.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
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
Filled in by the reviewer, worst first. "None" when nothing was found.

- **low:** `npm run audit` uses `--audit-level=high`, so a moderate advisory passes the check without anyone seeing it. For this app the packages that matter most are the client sanitizer and renderer (`dompurify`, `marked`): a sanitizer bypass there is stored XSS, which can lead to account takeover. Some past DOMPurify bypass advisories were rated moderate, so this setting would have let them through. Right now there are 0 advisories at every level, so an attacker gains nothing today. This is hardening: fail on moderate for production dependencies (for example a second `npm audit --omit=dev --audit-level=moderate`) or at least print moderate findings.
- **low:** the scan only runs when someone runs `npm run check` by hand. There is no CI and no scheduled scan (plan.md leaves CI/CD until before going live), so a new advisory against a package that is already installed goes unseen until the next manual run. There is nothing to gain today. It matters once the app is live.

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

- `npm audit` at every level, plus `--workspaces` and `--omit=dev`: 0 vulnerabilities (461 packages, 119 prod), checked 2026-12-12.
- Workspace coverage: there is one root `package-lock.json` (v3) that holds both `server/` and `client/`, and no other package.json or lockfile exists. The root `npm audit` therefore covers all workspaces. `npm ls` shows express, express-session, connect-mongo, mongoose, dompurify and marked resolved from it.
- Fails when it should: a scratch project (outside the repo) that pins lodash 4.17.4 made `npm audit --audit-level=high` exit 1 on a critical advisory.
- Fails closed: with the registry unreachable (`--registry=http://127.0.0.1:9`), `npm audit --audit-level=high` exits 1, so a network failure does not count as a pass.
- Lockfile: every entry resolves from registry.npmjs.org with an integrity hash, apart from the workspace links and tailwind's optional wasm32 bundled packages (these are not installed on this machine). The project has no git, file or http dependencies and no overrides.
- `npm outdated`: all runtime dependencies are on their latest wanted version. Only dev tools (playwright, eslint, jsdom, typescript major) are behind.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

- Install scripts run only in dev-only packages: `mongodb-memory-server` (it downloads a mongod binary for tests) and `fsevents` (macOS only).
- npm audit does not cover non-npm binaries: the mongod test binary, Playwright's Chromium and gitleaks. All are dev/test only.
- In `npm run check` the audit runs after the slow e2e step (`&&` chain), so a failing test hides the audit result until the test is fixed.

## Not tested
Filled in by the reviewer: what this task did not cover.

- Advisories that npm's database does not list (zero-days, malicious versions not yet reported). npm audit signatures and provenance were not checked.
- Reading the dependencies' source code. Licences.
- Areas that do not apply: file uploads, payments, AI features.
