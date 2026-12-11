# T30: Give every save its own slug when many arrive at once

Milestone: M2 · Type: fix · Depends on: T07 · Seriousness: low

## Why
When two saves pick the same free slug, `savePost` (server/src/posts/service.ts) retries, but only 3 times. With more than 3 saves of the same title at the same moment (two tabs, a script, a retrying client), the later ones lose every retry and get a 500 "Something went wrong" with a duplicate-key error in the log. The plan says a taken slug gets -2, -3..., never an error.

## What a fix must achieve
- Saves sent at the same time with the same title or slug all succeed, each with its own slug (-2, -3...), whatever their number within reason.
- A duplicate-key error on the slug never reaches the writer as a 500.
- Other errors are still thrown and logged as now.

## Done when
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "creates 10 posts with the same title sent at the same time, each with its own slug" (server/src/posts/review-m2.test.ts) is removed, and the test passes.

## Blocks
HTTP status codes, Data modeling, Regression tests
