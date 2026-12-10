Worker 7 · 2026-12-11 00:12

## Done
- T28: safeNext (client/src/features/auth/next.ts) wraps `new URL` in try/catch, so values it cannot parse (`//[`, `//[::1`, `//a b`, `//%`, `//a:99999`) go to /dashboard instead of throwing.
  Tests in next.test.ts failed before the fix (5 threw) and pass after it. All T27 cases are unchanged.
  `/[` is kept as an on-site path because it parses fine. That disagrees with the task text; the choice is logged in DECISIONS.md.

## In progress
- Nothing.

## Next steps
- Carried over: M1 and T24-T28 are done. RUN.md said to pause at the end of M1 and check with the orchestrator before T07.

## Open problems
- Carried over: the error Alert with Try again was not checked by eye at 375 px; site pages still show Log in / Sign up when the session check fails; there is no per-IP login limit; /forgot-password and /settings are blank until T14/T15.

## Verification
- `npm run check` passes (gitleaks folder at the front of PATH): lint, types, server 52, client 32, Playwright 14, npm audit 0, gitleaks no leaks. No servers left running.
