# T28: Keep the after-login return check from crashing on a malformed path

Milestone: M1 · Type: fix · Depends on: T27 · Seriousness: low

## Why
An automated security scan of the T27 commit flagged `safeNext` in client/src/features/auth/next.ts. It calls `new URL(next, CHECK_ORIGIN)` without catching errors. A malformed value such as `//[` makes `new URL` throw, so a crafted login link can break the login page for whoever opens it, instead of falling back to the normal after-login page. It cannot send anyone to another site.

## What a fix must achieve
- Any value that cannot be parsed falls back to the normal after-login page, and nothing throws.
- Every case from T27 keeps its result.

## Done when
- [ ] A test feeds `safeNext` `//[` and `/[` (and any other value that makes `new URL` throw), and each returns the normal after-login page without throwing. The test fails without the fix.
- [ ] The T27 tests still pass.
- [ ] `npm run check` passes.

## Blocks
Open redirect, Error handling, Regression tests
