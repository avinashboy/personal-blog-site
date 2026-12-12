# T66: A delete gives way to a suspension, and a failed delete does not lock the password

Milestone: M5 · Type: fix · Depends on: T65

## What to build
Two leftovers from T65, seen by reading the code only, so prove each with a test first.
1. Delete account checks the password, which takes a moment. If staff suspend the account in that moment, the delete still goes through and the account and its posts are gone for good. A delete must only start if the account is not suspended, checked in the same single database step that starts it.
2. A confirmed delete marks the account `deleting`, and from then on no new password can be set. If the delete then fails part way (the database fails, or the API stops), the mark stays, so the owner cannot change or reset the password until they delete again. A delete that did not finish must not leave the account stuck.
What T65 closed stays closed: a reset or password change never reports success on an account whose delete is still running, and a delete checked with an old password is refused. A suspension that arrives once the delete has started does not need to stop it.

## Done when
- [ ] A test holds a Delete account request mid-check, suspends the account, then lets it go on; the account and its posts are still there, the account is still suspended, and the answer is a plain error, not a success
- [ ] A test makes a delete fail part way, then shows that the owner can change the password in Settings, reset it by email, and delete the account again
- [ ] The case where the API stops part way, so no clean-up code runs, is covered by a test too
- [ ] Each test fails without its fix; if a gap is not real, its test stays as proof and this file says why
- [ ] The T65 tests still pass, as do a normal delete, suspend and unsuspend
- [ ] docs/security-report.md has a line on each finding and its outcome, and docs/plan.md describes what the app now does (its line on the `deleting` mark included)

## How to test
- Code tests: the cases above; `npm run check` passes in full.
