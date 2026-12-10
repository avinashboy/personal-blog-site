# Screen mockup brief (shared by every screen builder)

You are building mockups for an app that is not built yet, in C:/Users/avina/Downloads/test-blog-app. A mockup is a real HTML page that shows one screen exactly as it should look, with realistic content. The user opens it in a browser to approve the look, and the people who build the app reuse your markup and styles. Nothing needs to work: no real data, no backend.

Read first:
1. C:/Users/avina/.claude/plugins/cache/lwh/lwh-ai-coding/0.1.1/skills/lwh-design/craft-rules.md — what makes a screen look finished
2. C:/Users/avina/.claude/plugins/cache/lwh/lwh-ai-coding/0.1.1/skills/lwh-design/defaults-to-avoid.md — looks to stay away from
3. docs/plan.md — "What we're building", "Who it's for", "What people can do" (the source of truth for every rule and message)
4. docs/design/design.css — the shared styles. Use them. Do not change this file.
5. docs/design/screens/_shell.html — the two shared frames (workspace, site) and the status glyphs. Copy the frame your screen needs; do not change it.
6. docs/design/directions/b.html — the approved direction; the Editor there is the reference for the look.

The app: "Plainpost" (working name), a text-only blogging service. Writers work at a desk in Markdown; readers open published posts from shared links, mostly on phones. Strictly greyscale (black, grey, white shades; no hue anywhere). Status is shown by glyph + word, never by colour.

Widths: every screen must work at 375 and at 1440 px wide, with no sideways scrolling. Phone layout comes from the container queries in design.css (same markup).
Light and dark: the tokens in design.css cover both. Include the mockup bar from _shell.html (it holds the Light / Dark switch, run by ../mockup.js). Never build a second copy of a screen for the other mode.

Rules:
- One HTML file per screen in docs/design/screens/, opening by double-click, no build step. Link the Google Fonts line, ../design.css, ../mockup.css and ../mockup.js exactly as _shell.html does.
- The app will be React + Tailwind; use plain HTML with the class names from design.css. Add no new shared styles. If you truly need a shared piece that is not there, put it in a <style> block marked "NEW SHARED" using only design.css tokens, and say so in your reply.
- Real content only: writer "sara-lind", other writers like "tomas-okafor", "mei-chen", "ines-alvarez". Realistic titles, dates (today is 2026-12-10), counts. Include one long value and, where there is a list, its empty state. Never placeholder text.
- Icons: simple inline SVG. Never emoji. No images from other sites.
- Main state as the full screen. Every other state goes in the mockup-only `<section class="states">` at the bottom, as `<figure class="state"><figcaption>State: …</figcaption><div class="frame frame-w">…only the part that changes…</div></figure>`. Do not repeat the header, the rail or unchanged rows.
- Keep files small: one screenful of markup per state piece.
- Accessible: real headings, labels on every field, visible focus, 44 px touch targets on phones.
- Buttons say what they do ("Publish post", "Move to trash", "Suspend account"), the same action has the same name everywhere. Use the plan's exact messages where the plan gives them.

Before replying, open each file in a browser if you can (a local server may already be running at http://127.0.0.1:8765/ serving docs/design/ — e.g. http://127.0.0.1:8765/screens/home.html; if it is not, start one with `python -m http.server 8765 --bind 127.0.0.1` from docs/design), check 1440 and 375 in light and dark, and fix what fails against the craft rules.

Reply in 8 lines or fewer: the paths, what each shows, anything you could not do, any NEW SHARED piece, and every detail you had to assume that the plan does not say (a limit, a label, what a disabled item shows). Do not paste the HTML.
