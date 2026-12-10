# T11: Visitors browse the home page and writer pages

Milestone: M2 · Type: build · Depends on: T10

## What to build
Home `/` lists the latest published posts from all writers, newest first by first-published date: title, writer, date and excerpt, 20 per page, with "Older posts" by page number. The writer page `/@username` lists one writer's published posts the same way, with the writer's name as the page title. Hidden posts, trashed posts and posts of suspended writers never appear. A suspended or unknown username shows Not found. Each list has an empty state, a loading state and a "Couldn't load posts" error with "Try again".

## Blocks
Pagination, N+1 queries

## Done when
- [ ] Home and writer pages show only published, not-hidden, not-trashed posts of active writers, newest first.
- [ ] (Pagination) Long lists load a page at a time. No request returns every row: 20 per page, and "Older posts" shows the next 20.
- [ ] (N+1 queries) Loading a list runs a small, fixed number of queries, not one per item. A test counts them: Home with 20 posts from 20 writers runs the same number of queries as with 1.
- [ ] A suspended writer's posts disappear from Home at once, and their page shows Not found.
- [ ] An empty Home says "No posts yet. Be the first to write one."; a writer with no published posts has an empty state too.
- [ ] A failed load shows "Couldn't load posts" with "Try again".

## How to test
- Code tests: filters (draft, hidden, trashed, suspended), sort order, page size, query count.
- App test: Playwright pages through Home and opens a writer page at 375 and 1440 px; forces the API to fail and sees the error state.

## Design
`docs/design/screens/home.html` (main, empty, loading, couldn't load, logged-in header). The writer page has no mockup of its own: it follows `home.html`, built from the site frame, page title, Feed, Pager and Empty state. Builds the shared Feed component.

## Needs from you
None.
