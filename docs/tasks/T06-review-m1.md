# T06: Review milestone 1

Milestone: M1 · Type: review · Depends on: T04, T05

## What to review
Sign up, log in, log out and sessions, against "Sign up", "Log in" and "What the app remembers" in docs/plan.md. Try to break it: log in as someone else, get past the lock, set your own role, reuse a logged-out cookie, send requests without the CSRF token or from another origin, redirect to another site after login.

## Blocks to check
- [ ] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [ ] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.
