# T29: Keep a published post from being saved without a title or text

Milestone: M2 · Type: fix · Depends on: T09 · Seriousness: medium

## Why
Publishing checks that the post has a title and some text, but saving does not look at the status. "Update post" on a published post (PUT /api/posts/:id) with an empty or spaces-only title and text returns 200, and the empty post stays live on Home, the writer page and its post page. The editor does not block it either: it shows no hint for a published post. The publish check is also read-then-write: a save that empties a draft between the check and the status change still publishes it.

## What a fix must achieve
- The server refuses (400, with the field messages "Add a title to publish" / "Add some text to publish") a save that would leave a published post without a title or without text (spaces alone are not text). Nothing is saved.
- Publishing cannot end in a published post without a title or text, even when a save arrives at the same moment (for example, make the title and text check part of the status update itself).
- The editor shows the same hint and disables "Update post" for a published post whose title or text is empty.
- Drafts may still be saved empty, as the plan says.

## Done when
- [ ] The editor blocks "Update post" with the hint when a published post's title or text is empty, with a test.
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "refuses to save a published post with no title or no text, and the public post keeps its words" (server/src/posts/review-m2.test.ts) is removed, and the test passes.

## Blocks
Input validation, Regression tests
