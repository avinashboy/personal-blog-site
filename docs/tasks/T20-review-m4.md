# T20: Review milestone 4

Milestone: M4 · Type: review · Depends on: T17, T18, T19

## What to review
Staff tools, against "Staff page" and "Log in" in docs/plan.md. Try to break it: reach any admin route as a writer or visitor, suspend an admin, see a draft through the staff list, keep using a suspended account's open session.

## Blocks to check
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.
