# T27: Make the after-login return path refuse every way out of the site

Milestone: M1 · Type: fix · Depends on: T05 · Seriousness: medium

## Why
An automated security scan flagged `safeNext` in client/src/features/auth/next.ts. It checks the `?next` value by string prefixes only (`/`, not `//`, not `/\`). Browsers drop tab and newline characters from URLs, so a value such as `/<tab>/evil.example` passes the check and may then be read as `//evil.example`, which sends the writer to another site after login (open redirect).

## What a fix must achieve
- `?next` is followed only when it resolves to a path on this site. Values with control characters (tab, newline and the rest) or backslashes, and anything that resolves to another origin, fall back to the normal after-login page.
- Ordinary paths with a query or a hash (for example `/dashboard?x=1#top`) still work.
- If the server also reads a return path anywhere, it gets the same rule.

## Done when
- [ ] A test feeds `safeNext` `/\t/evil.example`, `/\n/evil.example`, `//evil.example`, `/\evil.example`, `https://evil.example` and `javascript:alert(1)`, and each one returns the normal after-login page. The test fails without the fix.
- [ ] A test shows `/dashboard?x=1#top` is kept.
- [ ] `npm run check` passes.

## Blocks
Open redirect, Regression tests
