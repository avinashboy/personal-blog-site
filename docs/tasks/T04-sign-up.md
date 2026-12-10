# T04: Visitors can sign up

Milestone: M1 · Type: build · Depends on: T00

## What to build
A visitor opens `/signup`, enters a username, email and password, and gets an account. They are then logged in and land on My posts (an empty page for now). Logging in keeps a server-side session in an HttpOnly cookie, stored in MongoDB (express-session + connect-mongo) and lasting 30 days from the last visit. Every request that changes something carries a CSRF token from the session in a header.

Rules from the plan: username 3-30 characters, lowercase letters, numbers, `-` and `_`, unique, not one of the reserved names; email valid, unique, stored lowercase; password 8-72 characters. Each field shows its own error. A taken email says "This email already has an account. Log in or reset your password."

## Blocks
Hashing, Secure cookies, CORS

## Done when
- [ ] A visitor with valid details gets an account, is logged in, and lands on My posts.
- [ ] Each invalid field (short username, capital letters, reserved name such as `admin`, bad email, 7- or 73-character password) is refused with its own message, and nothing is saved.
- [ ] A taken username shows "This username is taken"; a taken email (in any letter case) shows the plan's message.
- [ ] New accounts get the role `writer`; the sign-up request can't set a role or the suspended flag.
- [ ] (Hashing) Passwords are stored only as salted hashes made by a password-hashing function (bcrypt). No password appears in the database, logs or error messages.
- [ ] (Secure cookies) The login cookie is set with HttpOnly, Secure and SameSite.
- [ ] (CORS) The API allows only the app's own frontend addresses (`CLIENT_ORIGIN`), and never every site together with logins.
- [ ] A sign-up request without a valid CSRF token is refused with 403.

## How to test
- Code tests: every validation rule; duplicate username and email (case-insensitive email); password stored as a bcrypt hash; cookie flags; role can't be injected; CORS refuses another origin; missing CSRF token gives 403.
- App test: Playwright signs up at 375 and 1440 px and sees My posts; tries a taken username and sees the field error.

## Design
Follows `docs/design/screens/login.html`, state "Sign up `/signup`, username taken". Builds the shared Form field (`.field`, `.label`, `.input`, `.hint`, `.field-error`) and Notice / Alert components.

## Needs from you
None.
