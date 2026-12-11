# T32: Wrap long words and links so public pages never scroll sideways on phones

Milestone: M2 · Type: fix · Depends on: T10, T11 · Seriousness: medium

## Why
A long word or link with no spaces (a pasted URL is enough) in a post's title or text widens the page past the screen. At 375 px the post page measured about 1,000 to 2,000 px of sideways scroll, Home and the writer page about 1,200 px; at 1440 px the post page still overflowed. `.prose`, `.prose-title` and `.feed-title` / `.feed-excerpt` have no wrapping rule; only tables and code blocks scroll inside themselves. This breaks the Responsive design rule and the design's "don't let tables or code blocks widen the page" for every reader of such a post.

## What a fix must achieve
- Long unbroken words and links in post titles, text, feed titles and excerpts wrap inside their column on Home, the writer page, the post page and the editor preview, at 375 px and 1440 px.
- Code blocks and tables keep scrolling inside themselves as now.
- The rule lives in the shared styles (client/src/styles/app.css), not in one screen.

## Done when
- [ ] `npm run check` passes.
- [ ] A browser test shows a long title and excerpt on Home and the writer page do not scroll sideways at 375px, without leaving such a post on Home for other tests.
- [ ] The expected-failure mark on "a long unbroken word in a post's text does not make the post page scroll sideways at 375px" (e2e/review-m2.spec.ts) is removed, and the test passes.

## Blocks
Responsive design, Design, Regression tests
