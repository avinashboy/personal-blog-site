# T08: The editor shows a safe live preview

Milestone: M2 · Type: build · Depends on: T07

## What to build
Beside the Markdown, the preview shows the post exactly as readers will see it, updating as the writer types. On phones a Write / Preview toggle switches between them. Markdown is GitHub-flavoured (headings, lists, quotes, code blocks, tables, links), rendered with `marked` and cleaned with `DOMPurify`. Image syntax `![text](url)` shows as a link with that text, never an image. Links get `rel="nofollow ugc noopener"`. The same renderer is used later by the post page.

## Blocks
Safe user HTML

## Done when
- [x] Headings, lists, quotes, code blocks, tables and links render in the preview with the reading styles.
- [x] `![cat](https://example.com/cat.jpg)` renders as a link "cat", and no `<img>` is in the output.
- [x] (Safe user HTML) User HTML is cleaned to an allowlist of tags before it is shown. Scripts and event handlers are stripped: `<script>`, `<img onerror>`, `javascript:` links and `<iframe>` never reach the page.
- [x] Every link in rendered output has `rel="nofollow ugc noopener"`.
- [x] On phones, Write / Preview switches views and the toggle shows which is selected.

## How to test
- Code tests: the renderer on a fixture covering every Markdown feature and a list of XSS payloads.
- App test: Playwright types Markdown with a script payload, sees formatted text and no dialog; toggles Write / Preview at 375 px.

## Design
`docs/design/screens/editor.html` (preview pane and phone state). Builds the shared Prose component (`.prose`).

## Needs from you
None.
