# T21: Review the whole app against the plan

Milestone: M4 · Type: review · Depends on: T06, T12, T16, T20

## What to review
The whole app against every section of docs/plan.md, and the screens against docs/design.md. Walk through "How we'll know it works": sign up, write, publish, read as a visitor, update, unpublish; reset password; change password; trash and restore; delete account; admin hides a post and suspends a writer. Check every rule and every unhappy path the plan names, on phone and desktop, light and dark.

## Blocks to check
- [x] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [x] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [x] Every feature under "First version: In" works, and nothing under "Not yet" was built.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.

## Result
Findings became T43 (medium: an open tab keeps a dead session's CSRF token, so after the login ends the editor blames the connection and Retry save never works, even after logging in again; Log out there fails too), T44 (medium: light-mode contrast of the rail's post dates, 4.19:1, a serious axe problem on the editor and Settings at desktop width) and T45 (low: the editor's title and slug fields are 31 and 28 px tall on phones) - tests in e2e/review-whole-app.spec.ts - and T46 (low: e2e/staff-header.spec.ts races its own Log out and failed the first full check of this review).
- Rules box not ticked: Error handling (T43), Accessibility (T44), Responsive design (T45) and Testing, "the check command runs them all" reliably (T46) do not hold. The other rules held in the code read.
- Screens box not ticked: T44 (readability) and T45 (tap size). Every screen (Home, writer page, post page, Not found, Sign up, Log in, Forgot, Reset, My posts, Trash, editor new/draft/published, Settings, Staff accounts/posts) was opened in Chromium at 375 and 1440 px, light and dark, in its main state: no side scroll; the only serious axe problem was T44. Dialogs, empty, loading and error states were not re-opened here; they are forced by the existing unit and browser tests.
- Plan flows: every flow in "How we'll know it works" is covered by the existing browser tests, which passed; this review read the whole server and most of the client against "What people can do" and walked the stale-session paths by hand in tests.
- Least privilege: not ticked, not verified. The app needs only readWrite on its own database and a sending-only Resend key (T01, T02 ask for exactly that), but whether the real Atlas user and Resend key are limited can only be seen in those consoles, which this review did not touch.
