# T65: An account cannot be deleted, or a suspended login kept, by a request caught mid-check

Milestone: M5 · Type: fix · Depends on: T64

## What to build
Two cases like T64, seen by reading the code only, so prove each with a test first.
1. Delete account checks the password, which takes a moment. If a password reset finishes in that moment, the delete may still go through with the old password, and a deleted account cannot be brought back.
2. A log in checks the password while staff suspend the account. The suspension ends the sessions there are, but the log in may start one just after. It is refused while the account is suspended, but may work again once the account is unsuspended.
Once fixed, a delete only goes through if the password it checked is still the current one, and no session started before a suspension works after the account is unsuspended.

## Done when
- [x] A test holds a Delete account request mid-check, completes a reset, then lets it go on, and shows whether the account and its posts are still there
- [x] A test holds a log in mid-check, suspends the account, lets the log in go on, unsuspends, and shows whether that session works
- [x] For each gap that is real: it is closed in the shared code, and its test fails without the fix
- [x] For each gap that is not real: the test stays as proof and this file says why it cannot happen (does not apply: both gaps were real)
- [x] A normal delete, log in, suspend and unsuspend still work, and docs/security-report.md has a line on each finding and its outcome

## How to test
- Code tests: the two held requests above; a delete with the right current password still removes the account and its posts; a writer can log in again after being unsuspended; `npm run check` passes in full.

## Outcome
Both gaps were real.
1. Delete account, held mid-check with the old password during a reset, removed the account and its posts.
2. A log in held mid-check during a suspension got a session that worked once the suspension was lifted. A password reset and a Settings password change held the same way did too.

Fix, in `server/src/users/repository.ts`: `claimDeletion` starts a delete only if the password that was checked is still the stored one, in one atomic step, and from then on no new password can be set on that account, so a reset cannot report success on an account being deleted. A suspension moves the password version on, so `sessionUser` refuses any login checked before it, and `setPassword` refuses a suspended account. Tests: `server/src/auth/oldPasswordRace.test.ts`; five cases failed before the fix.
