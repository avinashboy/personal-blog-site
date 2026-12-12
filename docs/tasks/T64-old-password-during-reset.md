# T64: A log in with the old password cannot slip through while that password is being reset

Milestone: M5 · Type: fix · Depends on: T63

## What to build
A log in checks the old password, which takes a moment. If a password reset finishes in that moment, the log in may still start a session, after the reset has ended all the others. Someone who stole the old password could then stay logged in after the owner's reset. This was seen by reading the code only, so prove it with a test first.
Once fixed, no session started with the old password is usable after the reset is complete. Changing the password in Settings ends other sessions the same way, so check it for the same gap.

## Done when
- [ ] A test holds a log in with the old password mid-check, completes a reset, then lets the log in go on, and shows whether the session it gets still works
- [ ] If the gap is real: that log in ends up with no usable session, the fix is in the shared code, and the test fails without it
- [ ] The same test exists for a password change in Settings, with the same result
- [ ] If the gap is not real: the tests stay as proof and the task file says why it cannot happen
- [ ] A normal log in, reset and password change still work, and docs/security-report.md has a line on this finding and its outcome

## How to test
- Code tests: the two held log ins above; a log in with the new password right after the reset works; `npm run check` passes in full.
