# T61: The secret scan catches a MongoDB address with its password and a Resend key

Milestone: M5 · Type: fix · Depends on: T51

## What to build
`npm run secrets` runs gitleaks with its default rules only, which miss a MongoDB Atlas connection string with its password (`mongodb+srv://user:pass@host/db`) and a Resend API key (`re_...`). If one is pasted into a source file and the code is pushed or shared, the check stays green, and whoever reads it gets the whole database or can send email as the app.
Once fixed, the scan has rules for this app's own two keys on top of the default rules.

## Done when
- [ ] A gitleaks config adds a rule for a MongoDB connection string that holds a password and a rule for a Resend API key, and keeps the default rules
- [ ] The scan script uses that config for history, staged and unstaged scans
- [ ] Nothing is ignored: CLAUDE.md's "Ignored scan findings: none" still holds, and `npm run check` passes on the real repo
- [ ] The expected-failure mark on "a committed MongoDB Atlas connection string with its password fails the scan" (server/src/review-t51.test.ts) is removed, and the test passes
- [ ] The expected-failure mark on "a committed Resend API key fails the scan" (server/src/review-t51.test.ts) is removed, and the test passes

## How to test
- Code tests: the finding's two tests, the passing control, and a MongoDB address without a password (as in `.env.example`) that does not fail the scan.
