# T06: Review milestone 1

Milestone: M1 · Type: review · Depends on: T04, T05

## What to review
Sign up, log in, log out and sessions, against "Sign up", "Log in" and "What the app remembers" in docs/plan.md. Try to break it: log in as someone else, get past the lock, set your own role, reuse a logged-out cookie, send requests without the CSRF token or from another origin, redirect to another site after login.

## Blocks to check
- [x] (Data modeling) Each kind of thing is stored once, related things are linked, and no fact is kept in two places that can disagree.
- [ ] (Least privilege) Each key and database user can do only what the app needs. No admin or root key is used while the app runs.
- [x] (PII minimization) Every personal field the app collects is used by a feature in the plan. Nothing is collected just in case.
- [ ] Every rule in CLAUDE.md's "Rules every change follows" holds for this milestone's work
- [ ] (Screens) Each screen this milestone built was opened in a real browser at every width the plan needs: phone, desktop or both. Nothing overflows, overlaps or is cut off, the text is readable, it is clear what to do next, and its empty, loading and error states show.

## Review notes (worker 3)
- Least privilege: not ticked, not verified. The code uses one MongoDB connection string and no other key while it runs; whether the Atlas user has only `readWrite` on `plainpost` (as T01 asks) can only be seen in the Atlas console, which this review did not touch.
- Rules from CLAUDE.md: not ticked. Brute force lock can be skipped with parallel guesses (T24); the password limit counts characters, not the bytes bcrypt checks (T25); a failed session check shows no error state and the loading state is not the design's skeleton (T26). The other rules held for this milestone's work.
- Screens: not ticked. Sign up, Log in (wrong details, locked) and My posts were opened in Chromium at 375 and 1440 px: no sideways scroll, nothing cut off. The error state when the session check fails does not show (T26). The suspended state was checked by code test only.
- Tried and held: wrong email vs wrong password give the same answer; lock after 5 sequential misses; role/suspended cannot be set at sign-up; session id changes on login and sign-up; logged-out cookie no longer works; requests without the CSRF token get 403; CORS allows only CLIENT_ORIGIN; `?next=//host`, `/\host` and full URLs go to My posts; malformed JSON gets 400 with no raw error; 500s show a plain message; logs hold no passwords and redact secrets.
