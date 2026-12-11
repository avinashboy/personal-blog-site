# T35: Retire waiting reset links when the password is changed in Settings

Milestone: M3 · Type: fix · Depends on: T15 · Seriousness: low (from M3 review)

## Why
Changing the password from Settings ends the other sessions but leaves every reset link already emailed working for up to an hour. A writer who changes their password because they think someone got into their account (or their email) does not cut off a link that was requested before the change: in the review, a link sent before the change still set a new password afterwards and logged its holder in. A reset already retires the other links; a password change does not.

## What a fix must achieve
- A successful password change in Settings marks every unused reset link of that account as used, so they answer "This link has expired" (410).
- A failed change (wrong current password, bad new password) leaves the links alone.
- The reset tokens are still never stored or logged in plain form.

## Done when
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "retires waiting reset links when the password is changed in Settings" (server/src/settings/review-m3.test.ts) is removed, and the test passes.

## Blocks
Account recovery, Regression tests
