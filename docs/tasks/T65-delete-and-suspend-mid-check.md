# T65: An account cannot be deleted, or a suspended login kept, by a request caught mid-check

Milestone: M5 · Type: fix · Depends on: T64

## What to build
Two cases like T64, seen by reading the code only, so prove each with a test first.
1. Delete account checks the password, which takes a moment. If a password reset finishes in that moment, the delete may still go through with the old password, and a deleted account cannot be brought back.
2. A log in checks the password while staff suspend the account. The suspension ends the sessions there are, but the log in may start one just after. It is refused while the account is suspended, but may work again once the account is unsuspended.
Once fixed, a delete only goes through if the password it checked is still the current one, and no session started before a suspension works after the account is unsuspended.

## Done when
- [ ] A test holds a Delete account request mid-check, completes a reset, then lets it go on, and shows whether the account and its posts are still there
- [ ] A test holds a log in mid-check, suspends the account, lets the log in go on, unsuspends, and shows whether that session works
- [ ] For each gap that is real: it is closed in the shared code, and its test fails without the fix
- [ ] For each gap that is not real: the test stays as proof and this file says why it cannot happen
- [ ] A normal delete, log in, suspend and unsuspend still work, and docs/security-report.md has a line on each finding and its outcome

## How to test
- Code tests: the two held requests above; a delete with the right current password still removes the account and its posts; a writer can log in again after being unsuspended; `npm run check` passes in full.
