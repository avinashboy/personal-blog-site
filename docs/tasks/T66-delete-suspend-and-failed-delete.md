# T66: A delete gives way to a suspension, and a failed delete does not lock the password

Milestone: M5 · Type: fix · Depends on: T65

## What to build
Two leftovers from T65, seen by reading the code only, so prove each with a test first.
1. Delete account checks the password, which takes a moment. If staff suspend the account in that moment, the delete still goes through and the account and its posts are gone for good. A delete must only start if the account is not suspended, checked in the same single database step that starts it.
2. A confirmed delete marks the account `deleting`, and from then on no new password can be set. If the delete then fails part way (the database fails, or the API stops), the mark stays, so the owner cannot change or reset the password until they delete again. A delete that did not finish must not leave the account stuck.
What T65 closed stays closed: a reset or password change never reports success on an account whose delete is still running, and a delete checked with an old password is refused. A suspension that arrives once the delete has started does not need to stop it.

## Done when
- [x] A test holds a Delete account request mid-check, suspends the account, then lets it go on; the account and its posts are still there, the account is still suspended, and the answer is a plain error, not a success
- [x] A test makes a delete fail part way, then shows that the owner can change the password in Settings, reset it by email, and delete the account again
- [x] The case where the API stops part way, so no clean-up code runs, is covered by a test too
- [x] Each test fails without its fix; if a gap is not real, its test stays as proof and this file says why
- [x] The T65 tests still pass, as do a normal delete, suspend and unsuspend
- [x] docs/security-report.md has a line on each finding and its outcome, and docs/plan.md describes what the app now does (its line on the `deleting` mark included)

## How to test
- Code tests: the cases above; `npm run check` passes in full.

## Outcome
Both gaps were real.
1. Delete account, held mid-check while staff suspended the account, removed the account and its posts.
2. After a delete failed or stopped part way, Settings and the reset link both refused a new password. Deleting again already worked.

Fix, in `server/src/users/repository.ts` and `server/src/settings/service.ts`: `claimDeletion` also refuses a suspended account, in the same step. The `deleting` flag became `deletingAt`, a time: a failed delete takes it back, and if no code is left to do that it stops counting after 60 seconds. A new password clears it, and only a marked account can be removed, so a delete that wakes up late leaves the account alone. The database may spend at most 30 seconds removing posts, so that step is over before a new password is allowed again. Tests: `server/src/auth/oldPasswordRace.test.ts`; seven cases failed before the fix. The API stopping is tested by holding the delete so that it runs no more code, not by killing a process.
