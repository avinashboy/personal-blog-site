# T44: The post rail's dates are readable enough to pass the accessibility scan in light mode

Milestone: M4 · Type: fix · Depends on: T08 · Seriousness: medium (from whole-app review)

## Why
On the editor and Settings at desktop width in light mode, as soon as the writer has a post, axe reports a serious `color-contrast` problem: the dates in the post rail are `--ink-3` (#737373) on `--rail` (#F1F1F1), 4.19:1 against the 4.5:1 needed for 12 px text. CLAUDE.md's Accessibility rule says the automated scan reports no serious problems. The existing browser tests did not catch it because they scan these screens with an empty rail or at phone width (where the rail is hidden). Dark mode passes.

## What a fix must achieve
- Every text in the rail, in both themes, reaches 4.5:1 against its background (including the current post's row on `--selected`).
- The fix goes in the design tokens or the shared rail styles in client/src/styles/app.css, not as a one-off value; if a token changes, check every other place that uses it still passes.

## Done when
- [ ] axe reports no serious problems on the editor and Settings at 1440 px, light and dark, with posts in the rail.
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "T44: the editor and Settings at desktop width in light mode have no serious accessibility problems once the rail lists posts" (e2e/review-whole-app.spec.ts) is removed, and the test passes.

## Blocks
Accessibility, Design, Regression tests
