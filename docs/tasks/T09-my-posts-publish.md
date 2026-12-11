# T09: Writers manage posts and publish them

Milestone: M2 · Type: build · Depends on: T08

## What to build
`/dashboard` (My posts) lists the writer's posts as one full-width list with status, updated date, and Edit, Publish post / Unpublish and Move to trash (the trash itself comes in T13; until then that button is absent). A counts line reads, for example, "3 published · 4 drafts · 1 hidden by staff". In the editor, a draft has "Save draft" and "Publish post"; a published post has "Update post", which makes changes live at once, and "Unpublish", which turns it back into a draft. Publishing needs a title and some text ("Add a title to publish" otherwise). Publishing again keeps the first-published date. Changing the slug of a published post warns that the old link will stop working.

## Blocks
Pagination

## Done when
- [x] Publish post sets the status to published and the first-published date; Unpublish sets it back to draft; publishing again keeps the first date.
- [x] Publishing with an empty title or empty text is refused (400), and the screen shows why.
- [x] Update post on a published post changes it immediately; there is one copy of each post.
- [x] Changing a published post's slug shows the warning before saving.
- [x] My posts shows only the writer's own posts with status glyph + word, the counts line, and an empty state "No posts yet" with "Write your first post".
- [x] (Pagination) Long lists load a page at a time. No request returns every row: My posts and the rail ask for 50 at a time.
- [x] Another writer can't publish or unpublish Sara's post (404).

## How to test
- Code tests: publish, unpublish and update rules, required fields, first-published date kept, owner-only, page size limit.
- App test: Playwright publishes, updates and unpublishes a post from the editor and from My posts, at 375 and 1440 px; checks the empty state with a new account.

## Design
`docs/design/screens/dashboard.html` (main, no posts, loading) and `docs/design/screens/editor.html` (published toolbar, slug warning, publish blocked). Builds the shared Table, Tabs, Empty state, Loading and Pager components.

## Needs from you
None.
