# T16: Review milestone 3

Milestone: M3 · Type: review · Depends on: T13, T14, T15

## What to review
Trash, password reset and settings, against "My posts", "Forgot / reset password", "Settings" and "What the app remembers" in docs/plan.md. Try to break it: reuse or guess a reset token, find out whether an email has an account, flood an inbox with reset emails, restore or delete someone else's post, delete another account, keep using a session after a password change.

## Blocks to check
- [x] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [x] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [x] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [x] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.

## Result
Findings against "Forgot / reset password" and "Settings" became T34 (medium) and T35 (low); their tests are in server/src/settings/review-m3.test.ts. Every screen (Trash, move-to-trash dialog, Forgot, Reset, Settings, delete dialog) was opened at 375 and 1440 px in loading, empty, error and done states: no side scroll, no serious axe problems.
