# T21: Review the whole app against the plan

Milestone: M4 · Type: review · Depends on: T06, T12, T16, T20

## What to review
The whole app against every section of docs/plan.md, and the screens against docs/design.md. Walk through "How we'll know it works": sign up, write, publish, read as a visitor, update, unpublish; reset password; change password; trash and restore; delete account; admin hides a post and suspends a writer. Check every rule and every unhappy path the plan names, on phone and desktop, light and dark.

## Blocks to check
- [ ] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [ ] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [ ] Every feature under "First version: In" works, and nothing under "Not yet" was built.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.
