# T07: Writers can write and save drafts

Milestone: M2 · Type: build · Depends on: T05

## What to build
"New post" opens `/write/new` in the workspace frame. The writer types a title (up to 200 characters), edits the slug, and writes Markdown (up to 100,000 characters, with a counter). The post is created on its first "Save draft", and the address becomes `/write/:id`. The rail lists the writer's own posts with their status (glyph + word). The slug is made from the title: lowercase letters, numbers and `-`, unique among all of the writer's posts including trashed ones; a taken made-up slug gets `-2`, `-3`... A draft can be saved with an empty title (shown as "Untitled"). If a save fails, the text stays, with "Couldn't save. Your text is still here." and "Retry save". Leaving with unsaved changes asks first. Opening another writer's post, or one that doesn't exist, shows Not found. The excerpt (first 200 characters, Markdown stripped) is stored when the post is saved.

## Blocks
Guessable IDs, Store times in UTC

## Done when
- [x] Saving a new draft creates it and moves the address to `/write/:id`; saving again updates it and shows "Saved just now".
- [x] An over-long title (201) or text (100,001) is refused with a clear message and nothing is saved; the counter shows the length.
- [x] Slugs: made from the title, editable, invalid characters refused; a duplicate gets `-2`; a slug used by one of the writer's trashed posts is also taken; another writer may use the same slug.
- [x] A failed save keeps the text in the editor and shows the retry message.
- [x] Sara opening, saving or reading Tom's draft by id gets Not found (404), through the API too.
- [x] (Guessable IDs) Ids in links and API responses are not counting numbers. Changing an id by one finds nothing.
- [x] (Store times in UTC) Times are stored in UTC and shown in the user's time zone. A test saves a time in one time zone and reads it in another, and both show the same moment.
- [x] The rail lists the writer's posts newest first with status glyph + word; on phones the rail hides behind a "Posts" button.

## How to test
- Code tests: create and update, limits, slug generation and uniqueness (including trash and per writer), owner-only access, excerpt stored, UTC.
- App test: Playwright writes a draft at 1440 and 375 px, reloads, and sees it in the rail; forces a failed save (network offline) and sees the text kept.

## Design
`docs/design/screens/editor.html` (main, save failed). Builds the shared Status marker, Segmented toggle and the rail post list.

## Needs from you
None.
