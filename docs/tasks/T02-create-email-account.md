# T02: Create the Resend email account

Milestone: M0 · Type: you

## What you need to do
1. Go to https://resend.com/signup and create a free account (no card needed).
2. Open **API Keys**, create a key named `plainpost-dev` with **Sending access**, and copy it.
3. While developing, emails can only go to the address you signed up with, sent from `onboarding@resend.dev`. That is enough to test password resets on yourself.
4. Later, before real users need reset emails: under **Domains**, add and verify your own domain (needs the domain from T22).

## What to give back
In the project's `.env` file:
```
RESEND_API_KEY=
EMAIL_FROM=Plainpost <onboarding@resend.dev>
```
Reply "done". Never paste the key into a chat message or a task file.
