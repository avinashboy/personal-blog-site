# T34: Keep the 3-emails-an-hour reset cap when many requests arrive at once

Milestone: M3 · Type: fix · Depends on: T14 · Seriousness: medium (from M3 review)

## Why
The plan allows at most 3 reset emails per account per hour. `requestReset` (server/src/auth/reset.ts) counts the account's recent tokens and then inserts a new one, so requests sent at the same moment all see a count below 3. In the review, 20 requests sent at once for one account put 16 emails in its inbox. Anyone who knows an address can flood that inbox and burn the Resend sending quota; the code comment marks this as a known shortcut.

## What a fix must achieve
- However many requests arrive at once, one account gets at most 3 reset emails per hour (for example, reserve the slot atomically: a per-account counter updated with a conditional `findOneAndUpdate`, or a unique slot index 0-2 per hour window).
- Requests over the cap still get the same 202 answer and send nothing, as today.
- The existing one-at-a-time cap test and the hour-later test keep passing.

## Done when
- [ ] `npm run check` passes.
- [ ] The expected-failure mark on "sends at most 3 reset emails to one account even when many requests arrive at once" (server/src/settings/review-m3.test.ts) is removed, and the test passes.

## Blocks
Account recovery, Regression tests
