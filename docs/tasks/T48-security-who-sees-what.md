# T48: Security: who can see and change what

Milestone: M5 · Type: security · Depends on: T21

## What to review
Who may read, change and delete each thing: writers, visitors and staff. Try to break:
- One writer reading, editing, publishing, trashing or restoring another writer's post by its id, including the id written in other casing.
- Reading drafts, trashed posts, hidden posts or a suspended writer's posts through the public routes.
- A writer reaching any /api/admin/* route.
- An admin suspending another admin.
- Reading or changing another user's settings.
- Logged-out direct API requests to every logged-in route.
- All testing is against the app on this machine. Tests start their own copy of the API (the in-memory MongoDB test setup and the Playwright e2e API on port 3100), never the real .env keys, the real database or real email.
- Areas skipped because they do not apply: file uploads, payments, AI features.

## Blocks to check
- [x] (Authorization) Every action checks on the server that this user may do it. Hiding a button does not count as the check.
- [x] (Owner-only access) A logged-in user who asks for another user's item by its id is refused, for reading, changing and deleting.
- [x] (Role-based access) Each role can do exactly its allowed actions. A test tries each forbidden action as each role.
- [x] (Guessable IDs) Ids in links and API responses are not counting numbers. Changing an id by one finds nothing.
- [x] (Soft delete) A deleted item disappears for the user and can be restored for a set period.

## How to rate a finding
Rate each finding against this app as it is really used: a public text blog service: anyone can sign up free as a writer, readers need no account, and the platform owner has admin staff tools; it runs on the owner's own machine for now and will go live on the internet.
What would hurt most: taking over accounts (someone logs in as a writer or an admin, then posts, deletes or hides things in their name). Who might try: strangers on the internet, and any writer who signs up for free and pokes at other people's posts or at the staff tools.

- **high:** someone who should not be able to can do that damage, or reach private data, money or another person's account, and needs nothing special to do it.
- **medium:** real damage, but only under a special condition: a setting left wrong, a login the attacker must already have, exact timing, or a second mistake.
- **low:** hardening. No way was found to do harm with it in this app.

Every finding says what an attacker gains. A good practice that was skipped, with nothing to gain, is low at most. If you cannot say what could go wrong, it is not a finding: put it under "Noted" in one line, or leave it out.

## What to do with a finding
- **high or medium:** write a test that fails for the right reason, and mark it as an expected failure so the check command still passes. Then add the finding under "Findings".
- **low:** add the finding under "Findings". No test.
- Create no fix task and fix nothing. The user reads the report first and chooses what gets fixed.
- A box under "Blocks to check" that does not hold is a finding. Tick the ones that hold.

## Findings
Filled in by the reviewer, worst first. "None" when nothing was found.

None.

## Tried and held
Filled in by the reviewer: what was tried and did not break, in a few lines.

Probes are in `server/src/review-t48.test.ts` (all pass).
- Sara on Tom's draft, published and trashed posts, by id in lower and upper case: read, save, publish, unpublish, trash, restore all 404, no text leaked, nothing changed; her lists stay empty.
- A save with `userId`, `status`, `hidden`, `deletedAt` or `_id` in the body: the extra fields are dropped. A hidden post stays hidden through save, unpublish, trash, restore and republish.
- Public routes: draft, unpublished, trashed, hidden and suspended writers' posts are 404 (also for a writer or admin asking, and with the username in capitals), and none appear in the feed or writer page; public answers carry no ids, emails or roles.
- A writer on staff routes with the path in other casing or with a trailing slash: 404, nothing suspended.
- An admin suspending another admin or themselves, id in any casing: 400, nobody suspended. An admin gets 404 on a writer's draft through the writer routes and the hide route, and the staff list leaves drafts out.
- Settings with another account's id in the query or body: only the caller's own account is read, changed or deleted.
- A visitor holding a valid CSRF token on every writer and settings route (also `/api/POSTS/mine` and a trailing slash): 401; on every staff route: 404; nothing changed.
- Ids are ObjectIds; the existing "id changed by one finds nothing" test in `posts/posts.test.ts` holds.

## Noted
Filled in by the reviewer: things seen that are not findings, one line each.

- Restore has no time limit of its own: a post trashed over 30 days ago restores until MongoDB's TTL sweep (about once a minute) removes it. The writer only gets back their own post a minute late.
- ObjectIds carry their creation time, so a staff-visible or own id tells when the account or post was made.
- A deleted account's username becomes free (as planned), so a new sign-up can take over its old public addresses `/@name/slug`.

## Not tested
Filled in by the reviewer: what this task did not cover.

- The browser screens' own guards (only the server API was probed; the screens rely on it).
- The e2e-only `GET /e2e/make-admin` route (accepted decision; it is only in `server/scripts/e2e-api.ts`, not in `createApp`).
- Race timing between suspension or account deletion and requests already in flight (accepted in the plan).
- File uploads, payments, AI features: not in this app.
