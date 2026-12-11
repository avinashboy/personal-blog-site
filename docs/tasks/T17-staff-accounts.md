# T17: Staff can find and suspend accounts

Milestone: M4 · Type: build · Depends on: T11

## What to build
A server script `npm run make-admin -- <email>` gives an account the admin role. Admins see a "Staff" link and the `/admin` page: an Accounts tab listing accounts newest first, 50 per page, searchable by username or email (starts with, on Enter), each with role, post count, joined date and Active / Suspended (icon + word). "Suspend account" asks to confirm, then ends that account's sessions at once; they can't log in, and their writer page and posts show Not found. "Unsuspend account" reverses it. Admin rows say "Admins can't be suspended". Anyone else opening `/admin` or its API gets Not found (404).

## Blocks
Admin panel, Role-based access, Pagination

## Done when
- [x] `npm run make-admin -- <email>` makes that account an admin and prints a clear message; an unknown email prints an error and changes nothing.
- [x] (Admin panel) Only admins can open the admin area. A normal user is refused on every admin page and action.
- [x] (Role-based access) Each role can do exactly its allowed actions. A test tries each forbidden action as each role: visitor, writer and admin against every admin route.
- [x] Suspending ends the account's sessions immediately and hides its posts and writer page; unsuspending brings them back.
- [x] An admin account can't be suspended, including by itself (400).
- [x] (Pagination) Long lists load a page at a time. No request returns every row: 50 accounts per page with "Newer" / "Older".
- [x] Search by username or email prefix finds matches; no match shows an empty state.

## How to test
- Code tests: the make-admin script, role checks on every admin route, suspension effects, admin protection, paging and search.
- App test: Playwright, as admin, finds a writer, suspends them, and checks their post is Not found; as a writer, opens `/admin` and gets Not found. At 375 and 1440 px.

## Design
`docs/design/screens/admin.html` (accounts, no results, suspend dialog). Reuses Table, Tabs, Pager and Confirm dialog.

## Needs from you
None.
