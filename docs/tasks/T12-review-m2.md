# T12: Review milestone 2

Milestone: M2 · Type: review · Depends on: T07, T08, T09, T10, T11

## What to review
Writing, publishing and reading, against "My posts", "Editor", "Markdown", "Home", "Writer page" and "Post page" in docs/plan.md. Try to break it: read or change another writer's draft by id, get a draft or hidden post onto a public page, inject script through the title, slug or Markdown, publish an empty post, create two posts with the same slug at once.

## Blocks to check
- [x] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work (not ticked: Input validation, see T29; Responsive design, see T32; Screen states, see T31; HTTP status codes, see T30)
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.

## Review result (worker 13)
- Screens box not ticked: long words overflow at 375 and 1440 px (T32); a page past the end of Home or a writer page shows the wrong empty state (T31).
- Findings became T29 (medium), T32 (medium), T30 (low), T31 (low), each with an expected-failure test.
