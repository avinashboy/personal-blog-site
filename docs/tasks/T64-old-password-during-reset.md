# T64: A log in with the old password cannot slip through while that password is being reset

Milestone: M5 · Type: fix · Depends on: T63

## What to build
A log in checks the old password, which takes a moment. If a password reset finishes in that moment, the log in may still start a session, after the reset has ended all the others. Someone who stole the old password could then stay logged in after the owner's reset. This was seen by reading the code only, so prove it with a test first.
Once fixed, no session started with the old password is usable after the reset is complete. Changing the password in Settings ends other sessions the same way, so check it for the same gap.

## Done when
- [x] A test holds a log in with the old password mid-check, completes a reset, then lets the log in go on, and shows whether the session it gets still works
- [x] If the gap is real: that log in ends up with no usable session, the fix is in the shared code, and the test fails without it
- [x] The same test exists for a password change in Settings, with the same result
- [x] If the gap is not real: the tests stay as proof and the task file says why it cannot happen (does not apply: the gap was real)
- [x] A normal log in, reset and password change still work, and docs/security-report.md has a line on this finding and its outcome

## How to test
- Code tests: the two held log ins above; a log in with the new password right after the reset works; `npm run check` passes in full.

## Outcome
The gap was real, after a reset and after a password change in Settings: the held log in got a working session. A third case was worse: a password change in Settings, held the same way, replaced the password the reset had just set.

Fix: each account has a password version that goes up with every new password, and each session keeps the version its password was checked against. `sessionUser` in `server/src/auth/session.ts`, used by every login guard, refuses a session whose version is old. `setPassword` for Settings only goes through if the password that was checked is still the stored one. Tests: `server/src/auth/oldPasswordRace.test.ts`; its three held cases failed before the fix.
