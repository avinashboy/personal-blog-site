# T58: The dependency scan fails on a moderate advisory in a production dependency

Milestone: M5 · Type: fix · Depends on: T52

## What to build
`npm run audit` uses `--audit-level=high`, so a moderate advisory passes the check unseen. Some past DOMPurify bypass advisories were rated moderate, and a bypass in the Markdown cleaner (`dompurify`, `marked`) is stored XSS. There are none today.
Once fixed, the check fails on a moderate or worse advisory in a production dependency, and still fails on high for dev ones.

## Done when
- [ ] `npm run audit` also runs `npm audit --omit=dev --audit-level=moderate` (or the same rule another way), and `npm run check` runs it
- [ ] Dev-only dependencies still fail the check at high
- [ ] A failing registry still fails the scan, as before

## How to test
- Write the test first and see it fail: a test runs the audit command against a scratch project outside the repo that pins a production package with a known moderate advisory, and expects a non-zero exit.
- Run `npm run check` and see the audit pass with today's 0 advisories.
