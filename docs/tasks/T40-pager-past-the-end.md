# T40: The pager on a page past the end claims no rows and leads back to rows

Milestone: M4 · Type: fix · Depends on: T17 · Seriousness: low (from M4 review)

## Why
On `/admin?page=99` with 4 accounts the Accounts tab shows "Nothing on this page" and, under it, the shared pager saying "Showing 4–4 of 4" with a "Newer" link to page 98, which is also empty. The staff tabs always show the pager, so every page past the end of a staff list says this; My posts and Trash show the same pager text past the end once they hold more than one page. The plan's "Nothing on this page" state should not sit beside a line that claims a row is shown.

## What a fix must achieve
- On a page past the end, the shared Pager (fix it once there, in client/src/components/Pager.tsx) does not claim a range of rows, and its "Newer" link goes to the last page that has rows.
- Pages inside the list keep today's "Showing 1–50 of N" text and links.

## Done when
- [x] A staff list past the end shows "Nothing on this page" without a "Showing X–Y of N" range, and "Newer" opens the last page with rows.
- [x] `npm run check` passes.
- [x] The expected-failure mark on "T40: the pager on a page past the end of a staff list > claims no rows it does not show, and Newer goes to the last page that has rows" (client/src/features/admin/review-m4.test.tsx) is removed, and the test passes.

## Blocks
Pagination, Screen states, Regression tests
