# T15: Writers can change their password and delete their account

Milestone: M3 · Type: build · Depends on: T13

## What to build
`/settings` in the workspace frame shows the username and email (read-only, with a note that changing them isn't possible yet). "Change password" takes the current and a new password; a wrong current password shows "That's not your current password."; success keeps this browser logged in and logs out every other one. "Delete account" takes the password in its section, then a final dialog says it is permanent and how many posts go with it; confirming removes the account, all its posts (trash included), sessions and reset tokens, and the username becomes free again.

## Blocks
Hashing

## Done when
- [ ] Changing the password with the right current password works and ends all other sessions; this one stays.
- [ ] A wrong current password, or a new password outside 8-72 characters, is refused with its message and changes nothing.
- [ ] (Hashing) Passwords are stored only as salted hashes made by a password-hashing function. No password appears in the database, logs or error messages.
- [ ] Deleting with the wrong password is refused. With the right one, the account, every post (including trashed ones), sessions and reset tokens are gone, and the writer is logged out.
- [ ] After deletion, the old writer page and post links show Not found, and the username can be used to sign up again.
- [ ] Settings requires login; a visitor is sent to `/login`.

## How to test
- Code tests: change-password rules and sessions ending; deletion removes every related record.
- App test: Playwright changes the password and logs in with the new one; deletes an account and checks its post is Not found. At 375 and 1440 px.

## Design
`docs/design/screens/settings.html` (main, wrong password, password changed, delete dialog). Reuses Form field, Notice and Confirm dialog.

## Needs from you
None.
