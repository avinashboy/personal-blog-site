# T31: Show "nothing on this page" on Home and writer pages past the last page

Milestone: M2 · Type: fix · Depends on: T11 · Seriousness: low

## Why
Opening `/?page=50` (or `/@username?page=50`) when there are fewer posts shows the empty state "No posts yet. Be the first to write one." (or "hasn't published anything yet") although there are posts, and gives no way back: the pager is hidden. My posts already handles this case with "Nothing on this page" and a link to the first page.

## What a fix must achieve
- On Home and the writer page, a page past the end with posts on earlier pages says there is nothing on this page and links to the first page; it never shows the "no posts yet" empty state.
- The real empty state still shows when the list has no posts at all.
- Reuse the same wording and component as My posts' past-the-end state (Design rule: a piece a second screen needs becomes a shared component).

## Done when
- [x] `npm run check` passes.
- [x] The expected-failure mark on "a page past the end of Home or a writer page does not claim there are no posts, and links back to page 1" (client/src/features/reading/review-m2.test.tsx) is removed, and the test passes.

## Blocks
Screen states, Pagination, Regression tests
