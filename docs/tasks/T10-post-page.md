# T10: Anyone can read a published post

Milestone: M2 · Type: build · Depends on: T08

## What to build
`/@username/post-slug` shows the published post to anyone, no login needed: title, writer (linking to their page), first-published date in the reader's local time, and the body rendered with the same safe renderer as the preview. It ends with "More from <writer>". The same "This page doesn't exist" page, with a link home, shows when the post doesn't exist, is a draft, is in the trash, is hidden by staff, or the writer is suspended. It never says which. The page reads well on a phone.

## Blocks
Store times in UTC

## Done when
- [ ] A published post shows title, writer link, date and the rendered body to a logged-out visitor.
- [ ] Draft, trashed, hidden, suspended-writer and missing posts all show the same Not found page, and the API returns 404 for each.
- [ ] The writer's own draft is also Not found at the public address (drafts are only seen in the editor).
- [ ] (Store times in UTC) Times are stored in UTC and shown in the user's time zone: a post published at 05:00 UTC on December 3 shows December 3 to a reader in UTC and December 2 to a reader in UTC-10.
- [ ] A post with a script in its Markdown shows the script as text and nothing runs.

## How to test
- Code tests: the public post API for every hidden case; dates.
- App test: Playwright opens a published post logged out at 375 and 1440 px, checks there is no sideways scrolling with a wide table and a long code block, and opens a draft's address to see Not found.

## Design
`docs/design/screens/post.html` (main, Not found, loading). The Not found page also serves every other missing page. Reuses Prose.

## Needs from you
None.
