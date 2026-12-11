# T13: Writers can move posts to the trash and restore them

Milestone: M3 · Type: build · Depends on: T09

## What to build
"Move to trash" on My posts (and in the editor) asks "Move to trash?" and, when confirmed, removes the post from public pages and from the Posts list. The Trash tab lists trashed posts with the date deleted and the days left, explains "Posts in the trash are deleted for good after 30 days. Restored posts come back as drafts.", and offers Restore. Restored posts come back as drafts with their slug. Trashed posts are removed for good 30 days after deletion by a MongoDB TTL index on `deletedAt`.

## Blocks
Soft delete

## Done when
- [x] (Soft delete) A deleted item disappears for the user and can be restored for a set period: a trashed post is gone from My posts and public pages, shows in Trash with the days left, and Restore brings it back as a draft.
- [x] A restored post that was published comes back as a draft, not live.
- [x] The TTL index on `deletedAt` exists with 30 days; posts without `deletedAt` are never removed by it.
- [x] Another writer can't trash or restore Sara's post (404).
- [x] Trash shows "The trash is empty" when empty.
- [x] Cancelling the confirm dialog changes nothing.

## How to test
- Code tests: trash and restore rules, owner-only, the TTL index definition, days left with a fake clock.
- App test: Playwright trashes a published post, checks its public page is Not found, and restores it, at 375 and 1440 px.

## Design
`docs/design/screens/dashboard.html` (Trash tab, empty trash, move-to-trash dialog). Builds the shared Confirm dialog.

## Needs from you
None.
