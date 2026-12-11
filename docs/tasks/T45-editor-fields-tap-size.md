# T45: The editor's title and slug fields are tall enough to tap on phones

Milestone: M4 · Type: fix · Depends on: T07 · Seriousness: low (from whole-app review)

## Why
At 375 px the editor's title field is 31 px tall and the slug field 28 px. docs/design.md says "On phones, every control is at least 44 px tall", and CLAUDE.md's Responsive design rule asks for controls large enough to tap. Every other screen's controls measured 44 px or more at 375 px (light and dark sweep of all screens in this review).

## What a fix must achieve
- At phone width the title and slug fields are at least 44 px tall (their tap area), keeping the editor's look from docs/design.md; desktop stays compact.
- Styles change in client/src/styles/app.css with existing tokens, no one-off values.

## Done when
- [ ] At 375 px both fields measure at least 44 px tall, and the editor still has no sideways scroll.
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "T45: the editor title and slug fields are at least 44 px tall at 375px" (e2e/review-whole-app.spec.ts) is removed, and the test passes.

## Blocks
Responsive design, Design, Regression tests
