# T33: Keep slug retries small so one writer cannot make the server do runaway work

Milestone: M2 · Type: fix · Depends on: T30 · Seriousness: medium (from an automated security review of T30)

## Why
T30 raised the duplicate-slug retry limit in server/src/posts/service.ts from 3 to 100, and each retry rescans from the base slug (uniqueSlug checks -2, -3... one query at a time). A writer sending many same-title saves at once makes the database work grow roughly with the square of the number of saves, and over 100 at once still ends in a 500.

## What a fix must achieve
- The retry cap is small again (a named constant, single digits) and the suffix search has a hard upper bound.
- The next free suffix is found without rescanning from -2 on every attempt: for example one query for the writer's existing slugs that start with the base, or continuing from the last candidate tried after a duplicate-key error.
- Same-title saves sent at once still each get their own slug (the T30 test of 10 at once keeps passing).
- When the cap is reached the writer gets a clear error with a proper status code (409 or 503 with a plain message), never a 500, and it is logged.

## Done when
- [ ] `npm run check` passes.
- [ ] A server test shows that the number of database queries for one save with many taken slugs stays small (bounded, not one per taken slug).
- [ ] A server test shows that hitting the cap returns the clear error, not a 500.
- [ ] The T30 test "creates 10 posts with the same title sent at the same time, each with its own slug" still passes.

## Blocks
- Input validation
- Regression tests
