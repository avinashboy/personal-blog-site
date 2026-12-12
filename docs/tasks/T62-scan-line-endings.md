# T62: The scan of unsaved changes fails, never passes, when git warns about line endings

Milestone: M5 · Type: fix · Depends on: T51

## What to build
When an edited tracked file has Windows line endings, `git diff` prints a CRLF warning; gitleaks then stops the unstaged-changes scan with `stderr is not empty`, still says "no leaks found" and exits 0. A secret pasted into a tracked file passes the check before the commit and is caught only after it is committed. The staged scan probably has the same gap.
Once fixed, the unstaged and staged scans finish despite the warning, and any scan that stops early fails the check instead of passing.

## Done when
- [ ] The unstaged and staged scans scan the changes even when git prints a line-ending warning (for example by silencing that warning for the scan's git calls)
- [ ] If gitleaks stops a scan early for any reason, the scan script fails the check with a plain message
- [ ] `npm run check` still passes on the real repo
- [ ] The expected-failure mark on "an unsaved secret in a tracked file fails the scan even when git warns about line endings in another file" (server/src/review-t51.test.ts) is removed, and the test passes

## How to test
- Code tests: the finding's own test, the same case for staged changes, and a clean tree with a CRLF warning that still passes.
