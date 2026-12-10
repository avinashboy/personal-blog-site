# T14: Writers can reset a forgotten password

Milestone: M3 · Type: build · Depends on: T05, T02

## What to build
"Forgot password?" opens `/forgot-password`. The writer enters an email, and the screen always says "If an account uses that email, we've sent a reset link. It works once and expires in 1 hour." If an active (not suspended) account exists, Resend sends a link to `/reset-password?token=...`. The token is stored hashed, works once and expires after 1 hour. At most 3 reset emails go to one account per hour; extra requests show the same screen and send nothing. Setting the new password logs the writer in on this browser, ends all their other sessions, and clears any login lock. An expired or used link shows "This link has expired" with a way to ask for a new one. If the email service fails after retries, the screen says the same thing and the failure is logged.

## Blocks
Account recovery, Timeouts, Retry

## Done when
- [ ] (Account recovery) A reset link works once and expires. The reset page gives the same answer whether or not the email has an account.
- [ ] Tokens are stored only as hashes; a token older than 1 hour, or already used, shows "This link has expired".
- [ ] A 4th request within an hour for the same account sends no email.
- [ ] Suspended accounts get no email, and the screen is the same.
- [ ] A new password logs in this browser, ends every other session, and clears the login lock; it follows the 8-72 rule.
- [ ] (Timeouts) Every outside call has a time limit. With a service that hangs, the app gives up and tells the user: a hanging email service is abandoned after 10 seconds.
- [ ] (Retry) A call that fails briefly is retried a few times with growing waits, then gives up with a clear error. Errors that can never succeed are not retried: a 5xx from Resend is retried up to 3 times; a 4xx is not.
- [ ] Tests use a fake email sender; Resend is only called with a real key.

## How to test
- Code tests: the token lifecycle with a fake clock, the rate cap, the suspended case, sessions ending, timeout and retry with a fake sender that hangs or fails.
- App test: Playwright requests a reset, reads the link from the fake sender, sets a new password, and is logged in; an old session in a second browser context is logged out. At 375 and 1440 px.
- By hand at the milestone: with your real Resend key, reset your own password and receive the email.

## Design
Forgot and reset password have no mockup of their own: they follow `docs/design/screens/login.html` (reset-sent state), built from the site frame `.is-form`, Form field, Notice and Alert.

## Needs from you
T02 (Resend key).
