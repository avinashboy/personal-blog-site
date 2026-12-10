# T23: Keep secrets out of error logs

Milestone: M1 · Type: fix

## Why
An automated security review found that `errorDetail(err)` is logged as-is in `server/src/index.ts` (startup failure) and `server/src/app.ts` (500 handler). Driver errors can carry the MongoDB connection string, which holds the database password, so a failure could write a secret to the logs. This breaks the CLAUDE.md rule "never logs a secret or a password".

## What to do
- Redact inside the shared logging helper (`errorDetail` in the logger module), so every caller is covered: replace `//user:pass@` userinfo in URLs, and replace the values of secret settings (MONGODB_URI, MONGODB_PASSWORD, SESSION_SECRET, RESEND_API_KEY) wherever they appear in a message or stack.

## Done when
- [ ] A regression test logs an error whose message and stack contain a `mongodb+srv://user:pass@host/db` string and a known secret value, and the written log line contains neither; the test fails without the fix.
- [ ] Startup failure and the 500 handler both still log the error name and a useful message.
- [ ] `npm run check` passes.

## Blocks
Secrets, Structured logs
