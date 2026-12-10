# T18: Staff can hide and unhide posts

Milestone: M4 · Type: build · Depends on: T17

## What to build
The Posts tab of `/admin` lists published posts (hidden ones included) newest first, 50 per page, filterable by writer username, each with title, writer, published date, status (glyph + word) and "Hide post" / "Unhide post". Staff never see drafts or trash. A hidden post disappears from public pages at once; the writer sees "Hidden by staff" in My posts and, in the editor, "Hidden by staff. Readers can't see this post. You can still edit, unpublish or delete it." It stays hidden until staff unhide it.

## Blocks
Role-based access, Pagination

## Done when
- [ ] Hide post removes the post from Home, the writer page and its post page (Not found); Unhide post brings it back.
- [ ] The writer can still edit, unpublish or trash a hidden post, and it stays hidden after republishing.
- [ ] The staff list never includes drafts or trashed posts, even with a crafted request.
- [ ] (Role-based access) Each role can do exactly its allowed actions. A test tries each forbidden action as each role: a writer can't hide or unhide any post.
- [ ] (Pagination) Long lists load a page at a time. No request returns every row: 50 posts per page, filtered by writer.

## How to test
- Code tests: hide and unhide, list filters, role checks.
- App test: Playwright, as admin, hides a post and checks the public page and the writer's editor notice. At 375 and 1440 px.

## Design
`docs/design/screens/admin.html` (Posts tab) and `docs/design/screens/editor.html` (hidden-by-staff state).

## Needs from you
None.
