---
status: tasked
app_type: web
stack: MERN (MongoDB Atlas + Mongoose, Express, React + Vite, Node), TypeScript
---

# Text Blog Platform

## What we're building
A modern, text-only blogging platform offered as a service. Anyone can sign up, write posts in Markdown and publish them. Each published post becomes a clean, styled web page that anyone can read at `yourdomain.com/@username/post-slug`, no account needed.

## Who it's for
- **Writers:** people who want a simple, distraction-free place to publish text.
- **Readers:** anyone with the link, no account.
- **You (platform owner):** keep the platform clean with simple staff tools.

## First version
**In:**
- Sign up, log in, log out (email + password)
- Password reset by email
- Account settings: change password, delete account
- Write and edit posts in Markdown with a live preview
- Save as draft, publish, update a published post, unpublish
- Delete to a trash; restore within 30 days, then gone for good
- Public home page: latest published posts from all writers
- Public writer page `/@username` and post page `/@username/post-slug`
- Staff (admin) tools: hide any post, suspend any writer account
- Works well on phones

**Not yet:**
- Images and file uploads (text only; Markdown image syntax shows as a link)
- Comments, likes, follows, tags, search
- Custom themes, RSS feed, email newsletter
- Email verification at sign-up
- Writer profile bio / avatar
- Changing username or email
- Redirects from an old slug after it is changed
- Readers reporting a post to staff

## What people can do

### Home `/` (public)
- See the latest published posts from all writers, newest first by first-published date: title, writer, date, short excerpt (first 200 characters of the text with Markdown stripped). 20 per page, "Older posts" to page on by page number. The pager is the shared one used on the writer page and My posts: a "Showing 1–20 of N" line with "Newer posts" / "Older posts".
- Hidden posts, trashed posts and posts of suspended writers never appear.
- Open a post or a writer page.
- Log in / sign up links (or "My posts" when logged in).
- Empty state when there are no posts yet; it offers "Sign up" to a visitor and "New post" to a logged-in writer.
- A page number past the last page shows "Nothing on this page" with "The list is shorter than this page number."; the writer page and My posts use the same text.
- If posts fail to load: "Couldn't load posts" with a "Try again" button.

### Writer page `/@username` (public)
- See that writer's published, not-hidden posts, newest first, 20 per page.
- Empty state when the writer has no published posts: "No posts yet." / "<name> hasn't published anything yet.", with no button.
- "Not found" if the username doesn't exist or the account is suspended.

### Post page `/@username/post-slug` (public)
- Read the full post, Markdown rendered to a styled page: title, writer, first-published date. Dates are shown in the reader's local time. The title is the h1 and the text's headings keep their level (`##` stays h2).
- "Not found" if the post doesn't exist, is a draft, is in the trash, is hidden by staff, or the writer is suspended. The page never says which: "This page doesn't exist. The link may be wrong, or the post is no longer here." with a link to the home page.
- Ends with a "More from <writer>" link to the writer page.

### Sign up `/signup`
- Enter username, email, password.
- Username: 3–30 characters, lowercase letters, numbers, `-` and `_`; unique. A fixed list of names is reserved: `admin`, `administrator`, `api`, `staff`, `support`, `help`, `root`, `system`, `login`, `logout`, `signup`, `dashboard`, `write`, `settings`, `forgot-password`, `reset-password`.
- Email: valid format, unique, stored lowercase. If it is taken: "This email already has an account. Log in or reset your password." (Without email verification this can't be hidden.)
- Password: 8–72 characters and at most 72 bytes (bcrypt ignores anything past 72 bytes). Over 72 bytes but within 72 characters: "That password is too long. Use fewer or simpler characters."
- Each field shows its own error: "Use 3 to 30 characters.", "Use only lowercase letters, numbers, - and _.", "This username is reserved. Choose another one.", "Enter an email address like name@example.com.", "Use 8 to 72 characters.". On success, logged in and sent to My posts.
- At most 5 sign ups per hour from one internet address, then "Too many attempts from your connection. Try again in an hour."

### Log in `/login`
- Email + password. Clear error on wrong details (doesn't say which one was wrong).
- After 5 wrong passwords for one email within 15 minutes, that email can't log in for 15 minutes; the screen says so. A password reset still works and clears the lock. The 5th wrong password still says the details are wrong; the lock message shows from the 6th try. A wrong email never counts towards any lock.
- A suspended account, after the correct password: "This account is suspended."
- "Forgot password?" link.
- After login, return to the page they came from (only paths on this site; anything else, or anything that cannot be read, goes to My posts; an odd but on-site path such as `/[` just shows not found).
- A login lasts 30 days from the last visit, then they log in again.
- However often it is used, a login ends 90 days after log in.
- A log in with the old password that is still being checked when the password changes looks like it worked, then asks to log in again on the next page. Another open tab of the browser that changed the password can rarely show "Please log in" once.
- Per internet address (an IPv6 /64 counts as one): at most 4 wrong passwords per email and 10 failed log ins in total every 15 minutes, then the "too many wrong passwords" message. People behind one address share these.
- A right password among the first 5 tries logs in and clears the misses, even if wrong guesses arrive at the same moment. A suspended writer's right password also clears them, so they keep seeing "suspended".

### Forgot / reset password `/forgot-password`, `/reset-password`
- Enter email. If an active (not suspended) account exists, a reset link is emailed. The screen says the same thing either way.
- At most 3 reset emails per account per hour; extra requests show the same screen and send nothing.
- At most 5 reset requests per hour from one internet address, then "Too many attempts from your connection. Try again in an hour."
- The link works once and expires after 1 hour. An expired or used link shows "This link has expired" with a way to ask for a new one.
- Setting a new password logs them in on this browser and ends all their other sessions.
- A reset that a suspension has overtaken does not set the new password; the link says it no longer works.
- If the email service fails after retries, the screen still says the same thing and the failure is logged.
- A badly formed email on the forgot-password screen gets the normal field error; it reveals nothing about accounts.
- The reset page learns a link is used or expired only when the new password is submitted; a bad new password does not use up the link, and using a link retires the account's other open links.

### My posts `/dashboard` (logged in)
- See own posts with status: draft, published, hidden by staff, as one full-width list (no sidebar on this page); each row has Edit, Publish post / Unpublish and Move to trash.
- New post, edit, publish / unpublish, delete (asks to confirm, moves to trash).
- Trash tab: posts deleted in the last 30 days, with days left; restore (comes back as a draft).
- 50 posts a page, with "Newer" / "Older".
- A line of counts under the tabs that always shows published and drafts, e.g. "0 published · 1 draft" (singular for 1), and adds "N hidden by staff" only when there are any.
- Empty state when they have no posts; an empty trash says "The trash is empty".
- Links to Settings and Log out.
- The trash is a Trash tab next to Posts on My posts and the editor rail. Days left round up: 30 on the day of deletion, "1 day left" on the last day.

### Editor `/write/new` and `/write/:id` (logged in, own posts only)
- "New post" opens `/write/new`; the post is created on its first save, then the address becomes `/write/:id`.
- Title (up to 200 characters), slug, Markdown text (up to 100,000 characters, with a counter).
- Slug: made from the title automatically, editable; lowercase letters, numbers and `-`; unique among all of this writer's posts, trashed ones included, so a restore never clashes. If the slug is taken (typed by the writer or made from the title), `-2`, `-3`… is added and the editor shows the slug actually saved. A base slug can be used by at most 1,000 of a writer's posts; past that the save is refused with a plain error on the slug field. While a draft's slug still matches its title, it follows the title as it is typed.
- Live preview beside the text on wide screens; a Write / Preview toggle on phones. In the preview the title is an h2 and the text's headings move down one level (`##` becomes h3).
- A rail lists the writer's newest 50 posts and, when there are more, a "See all N posts" link to My posts. Posts / Trash tabs sit above the list.
- A draft can be saved with an empty title (shown as "Untitled", slug `untitled`, then `untitled-2`…). Publishing needs a title and some text.
- A draft has "Save draft" and "Publish". A published post has "Update", which makes the change live at once, and "Unpublish", which turns it back into a draft. Publishing again keeps the first-published date.
- "Publish post" and "Unpublish" first save what is on screen, then change the status. "Publish post" is disabled with the hint "Add a title to publish" or "Add some text to publish" (spaces alone are not text).
- Changing the slug of a published post warns that the old link will stop working.
- Warn before leaving with unsaved changes, using the browser's own confirm box: "Leave without saving? Your changes will be lost."
- If a save fails (no connection, login expired), the text stays in the editor with an error and a retry button; nothing typed is lost.
- Opening another writer's post, or a post that doesn't exist, shows "Not found".
- A post hidden by staff can still be edited, unpublished or deleted by its writer; it stays hidden until staff unhide it.
- "Move to trash" shows only for a saved post; once confirmed it drops unsaved edits without the leave warning and goes to My posts.

### Markdown
- GitHub-flavoured Markdown: headings, lists, quotes, code blocks, tables, links. A single line break shows as a line break.
- Task-list checkboxes are dropped; their text stays.
- Image syntax `![text](url)` shows as a link with that text, never as an image.
- Raw HTML is cleaned to safe tags only, so a raw `<script>` in the text is removed, not printed; a script typed as code, or in a title, shows as text. Nothing runs either way. Links get `rel="nofollow ugc noopener"`.

### Settings `/settings` (logged in)
- Account: username and email shown read-only, with a note that changing them isn't possible yet.
- Change password: current password + new password. Ends all other sessions. A wrong current password shows "That's not your current password." The same message refuses a change that a reset, another change or a suspension has overtaken, and an account delete that a reset, another change or a suspension has overtaken, so the newer password or the suspension stands.
- Delete account: type the password in the Delete account section, then a final dialog warns that it is permanent and how many posts go with it. Removes the account, all its posts (trash included), sessions and reset tokens, for good. The username becomes free again.
- While a delete is running no new password can be set: Change password says "This account is being deleted. If it is still here in a minute, try again." and a reset link says it no longer works. A delete that fails lifts this at once; if the API stopped part way, it ends by itself after a minute. The account then still works, but some or all of its posts may already be gone.
- Wrong passwords typed on Settings (change password, delete account) count towards the same 5-in-15-minutes login lock.
- The delete-account password is checked when the final dialog is confirmed; a wrong one closes the dialog and shows the error under the field.

### Staff page `/admin` (admin role only)
- Accounts: list newest first, 50 per page; find by username or email (starts with), searching when Enter is pressed; "Newer" / "Older" to page. Each account shows Active or Suspended (icon + word); admin rows say "Admins can't be suspended" instead of a button.
- Posts: list published posts (hidden ones included) newest first, 50 per page; filter by writer username. Staff never see drafts or trash.
- Hide / unhide a post: it disappears from public pages; the writer sees "hidden by staff".
- Suspend / unsuspend a writer account: their sessions end at once, they can't log in, and their writer page and posts show "not found". Admin accounts can't be suspended.
- Anyone else opening `/admin` or its API gets "Not found" / 404.

- The staff Accounts list counts an account's published posts, hidden ones included, not drafts or trash.
- The staff Posts filter matches the whole writer username, not a prefix; posts of suspended writers stay in the list.
- Hide post and Unhide post act at once with no confirm question; a hidden post's title in the staff list is plain text.
- A post hidden and then unpublished stays hidden; staff see it again only once the writer republishes it.
- Admins get Staff, Settings and Log out in the site header beside My posts; writers keep just My posts. On phones the header wraps onto a second line.
- On a page past the end of a list, the pager says "N in all" and Newer goes to the last page with rows.
## What the app remembers
- **Users:** username, email, hashed password, role (writer or admin), suspended or not, failed-login count and lock-until time, when created. The password hash is never shown to anyone. The email is shown only to its owner and to staff. The username is public.
- **Posts:** belongs to one user. Title, slug, Markdown text, excerpt (first 200 characters with Markdown stripped, worked out when the post is saved), status (draft or published), hidden-by-staff flag, deleted date (for the trash), created / updated / first-published dates (stored in UTC). Only the owner can see drafts and trashed posts and change their posts; anyone can read published, not-hidden posts of active writers; admins can hide any published post.
- **Sessions:** which user is logged in on which browser; ended on logout, password change, password reset, suspension or account deletion; expire 30 days after last use.
- **Password reset tokens:** stored hashed, linked to a user, one-time, expire after 1 hour.
- Trashed posts are removed automatically 30 days after deletion.

## Stack
MERN with TypeScript: Express + Node API, React + Vite frontend, MongoDB Atlas with Mongoose. The user wants a clear backend / frontend / REST API split and knows React and Node.

Code organisation: two apps, `server/` and `client/`. In each, one folder per feature (auth, posts, users, admin, settings), with routes, business rules and data access kept in separate files.

## Blocks this app needs
| Block | Why this app needs it | Stage |
|---|---|---|
| Git | Track every change, undo mistakes | day-one |
| Branches | Build each task on its own branch | day-one |
| Env vars | Database URL, email key, session secret differ per machine | day-one |
| Secrets | Keys must never land in the code | day-one |
| CLAUDE.md | Rules every change follows | day-one |
| Modularity | One folder per feature | day-one |
| Separation | Routes, rules and data access apart | day-one |
| HTTP status codes | The React app relies on clear API answers | day-one-if |
| Databases | Users and posts live in MongoDB | day-one-if |
| Data modeling | Users, posts, sessions, reset tokens | day-one-if |
| Least privilege | App's database user can only reach its own database | day-one-if |
| Secure defaults | New things start private (posts start as drafts) | day-one |
| Authentication | Writers log in | day-one-if |
| Hashing | Passwords stored with bcrypt | day-one-if |
| Brute force | Password login can be guessed; 5 misses lock the email for 15 minutes | day-one-if |
| Authorization | Every API action checks who is asking | day-one-if |
| Owner-only access | Writers change only their own posts; drafts are private | day-one-if |
| Role-based access | Writer and admin roles | day-one-if |
| Input validation | Sign-up fields, posts, slugs come from users | day-one-if |
| XSS | Pages show text writers typed | day-one-if |
| Safe user HTML | Markdown becomes HTML; sanitized with DOMPurify | day-one-if |
| CSRF | Logins kept with cookies | day-one-if |
| CORS | In development the React app and API run on different ports | day-one-if |
| Secure cookies | Session cookie must be HttpOnly, Secure, SameSite | day-one-if |
| Open redirect | Login returns to the page the user came from | day-one-if |
| PII minimization | Only username, email, password hash collected | day-one-if |
| Guessable IDs | Post ids appear in editor links and the API | day-one-if |
| Account recovery | Password reset by email | day-one-if |
| Soft delete | Trash with 30-day restore | day-one-if |
| Admin panel | Staff hide posts and suspend accounts | day-one-if |
| Timeouts | Calls to the email service | day-one-if |
| Retry | Email sending can fail briefly | day-one-if |
| Error handling | Every app | day-one |
| Pagination | Post and account lists grow long | day-one-if |
| N+1 queries | Post lists show each writer's name and skip suspended writers | day-one-if |
| Store times in UTC | Posts have dates | day-one-if |
| Structured logs | Every app | day-one |
| Dependency scanning | Every app | day-one |
| Secret scanning | Every app | day-one |
| Accessibility | The app has screens | day-one-if |
| Responsive design | Must work on phones | day-one-if |
| Screen states | Lists and posts load data: loading, empty, error | day-one-if |
| Testing | Every app | day-one |
| Playwright | The app has screens | day-one-if |
| Regression tests | Every app | day-one |

**Before going live:** Edge front door, TLS, Security headers, Content Security Policy, Trusted client IP, Rate limiting, Backups & restore drills, Environments, CI/CD, Domain & DNS, Error tracking, Uptime monitoring, Core Web Vitals, Compression, Social preview, noindex.

**Trusted client IP is a must before going live (T22):** behind a hosting front door every visitor looks like one address and shares the per-address limits until Express `trust proxy` is set to that front door. Until then the API only logs a warning at startup in production.

**Later, when the app has users:** CAPTCHA / Turnstile, Content moderation, Audit trail, Data retention, Secret rotation, Indexing, Slow-query monitoring, Caching, CDN & edge, Health probes, Metrics, Request IDs, New-error alerts, Business metrics.

## Technical decisions
- Stack MERN over TanStack Start: wants a separate backend, frontend and REST API; knows React and Node (chosen by the user)
- TypeScript on server and client: catches mistakes early (left to Claude)
- Database MongoDB Atlas free tier with Mongoose: hosted, free to start (left to Claude)
- Login: email + password, server-side session in an HttpOnly cookie, sessions stored in MongoDB, 30 days from last use; not JWT in localStorage (left to Claude)
- Passwords hashed with bcrypt, 8–72 characters (left to Claude)
- Brute force: 5 wrong passwords in 15 minutes lock that email for 15 minutes; a password reset clears the lock (chosen by the user)
- Password reset email via Resend; one-time link, expires in 1 hour; at most 3 emails per account per hour (left to Claude)
- Markdown rendered with `marked` (GitHub-flavoured), then sanitized with `DOMPurify`, on the client for preview and public pages; images shown as links (chosen by the user); links get `rel="nofollow ugc noopener"` (left to Claude)
- Public pages render in the browser; before going live, Express fills the page title and preview tags into the HTML for post URLs (Social preview) (left to Claude)
- Editing a published post: one copy per post; "Update" makes changes live at once (chosen by the user)
- Account settings in v1: change password and delete account (chosen by the user)
- Trash: `deletedAt` date plus a MongoDB TTL index that removes posts 30 days later; restored posts come back as drafts (left to Claude)
- Admin role set with a server script, `npm run make-admin -- <email>`; `/admin` page to hide posts and suspend writer accounts (left to Claude)
- Frontend: React + Vite + React Router + Tailwind CSS (left to Claude)
- Public URLs `/@username/post-slug`; slug unique per writer, trash included; changing a published slug breaks the old link (no redirects in v1) (left to Claude)
- No email verification at sign-up in v1 (left to Claude)
- Tests: Vitest + Supertest for the API, Playwright for the real app, phone-width check (left to Claude)
- Code layout: `server/` and `client/`, one folder per feature (left to Claude)
- Hosting: decided before going live (left to Claude, during the build)
- Light or dark follows the device setting; no in-app theme switch in v1 (left to Claude, during the design)
- Main actions named the same everywhere: Publish post, Update post, Save draft, Unpublish, Move to trash, Restore, Delete my account, Hide post, Suspend account (left to Claude, during the design)
- Error and empty wording on Home, Post page, My posts, Settings and Staff as written in "What people can do" (left to Claude, during the design)
- Delete account: password typed in the settings section, then a final warning dialog (left to Claude, during the design)
- One repository with npm workspaces `server/` and `client/`; `npm run check` runs lint, type checks, all tests, Playwright, `npm audit --audit-level=high` and gitleaks (left to Claude, while writing the tasks)
- In development the React app (port 5173) calls the API (port 3000) and CORS allows only `CLIENT_ORIGIN`; when live, Express serves the built app from the same address (left to Claude, while writing the tasks)
- CSRF: a token kept in the session and sent in a request header, plus SameSite cookies (left to Claude, while writing the tasks)
- Sessions with express-session and connect-mongo; server-side input checks with zod (left to Claude, while writing the tasks)
- Ids are MongoDB ObjectIds, never counting numbers (left to Claude, while writing the tasks)
- Tests use an in-memory MongoDB (mongodb-memory-server) and a fake email sender; Atlas and Resend are never touched by tests (left to Claude, while writing the tasks)
- Secret scan with gitleaks, installed once on the computer; accessibility scan with axe inside Playwright (left to Claude, while writing the tasks)
- Excerpt stored on save; Home and writer pages page by number; Home skips suspended writers in one query, not one per post (left to Claude, while writing the tasks)
- Email calls give up after 10 seconds; a 5xx from Resend is retried up to 3 times with growing waits, a 4xx is not (left to Claude, while writing the tasks)
- TypeScript pinned to ~6.0 until the lint tool supports 7 (left to Claude, during the build)
- Vite proxies /api in development so the app calls relative /api paths; CORS still allows only CLIENT_ORIGIN (left to Claude, during the build)
- Tailwind v4 without its own reset; design.css base rules apply, tokens are CSS variables with a dark-mode media query (left to Claude, during the build)
- Fonts self-hosted from @fontsource, no request to Google Fonts (left to Claude, during the build)
- Secret scan covers git history plus staged and unstaged changes to tracked files; ignored files like .env are never read (left to Claude, during the build)
- Home's empty-state heading is an h2 to keep heading order (left to Claude, during the build)
- Passwords hashed with bcryptjs (pure JS, cost 12) instead of native bcrypt, since npm blocks install scripts; same hash format (left to Claude, during the build)
- Session cookie SameSite=Lax so links from other sites arrive logged in; changes still need the CSRF header token (left to Claude, during the build)
- Visitors get a session holding only the CSRF token on first load; the session id is regenerated at sign-up (left to Claude, during the build)
- Log out does a full page load to / so nothing the app held stays in memory (left to Claude, during the build)
- Logged-in API routes use one shared guard, auth/requireUser.ts: 401 for visitors and suspended sessions (left to Claude, during the build)
- The API waits for the session store's database index before it starts, so a broken database fails loudly at startup (left to Claude, during the build)
- Session cookie is always Secure: the live host must sit behind HTTPS that sets X-Forwarded-Proto, or logins will not stick (left to Claude, during the build)
- Guessing is limited per account only (5 misses / 15 min); a per-address limit comes with rate limiting before going live (left to Claude, during the build)
- The client uses a React Router data router (one catch-all route around App) so the leave-without-saving guard can work (left to Claude, during the build)
- Request bodies may be up to 1 MB, so a 100,000-character post fits once encoded (left to Claude, during the build)
- The shared Write / Preview toggle (Segmented) was built in T08, where it is first used (left to Claude, during the build)
- Client Markdown tests run in jsdom; other client tests run in node (left to Claude, during the build)
- Publish and unpublish are POST /api/posts/:id/publish and /unpublish; My posts pages are 50 posts, with no page-size option (left to Claude, during the build)
- The posts table uses the shared .table class directly; Tabs, Pager, EmptyState and Loading are shared components (left to Claude, during the build)
- A bad ?page= in the address shows page 1, while the API answers 400 for one; the post-handle helper lives in client/src/lib so shared components do not import from a feature (left to Claude, during the build)
- The slug rule is copied in the client so the link follows the title as it is typed; the server stays the authority, and both copies are tested with the same cases (left to Claude, during the build)
- Markdown HTML is cleaned to an allowlist (text, headings, lists, quotes, code, tables, links; only href/title/align/start/class, class only for the renderer's own); task-list checkboxes are dropped (left to Claude, during the build)
- Home is one database query that skips suspended writers and counts the total; each page still scans every public post, fine for v1, with an index to add when posts grow (Indexing, later) (left to Claude, during the build)
- A free slug is found in one query, with `-2` up to `-1000` and up to 6 tries; racing saves pick at random among the next free slugs, and when none is left the save gets a 409 with the error on the slug field, logged as a warning (left to Claude, during the build)
- Confirm dialogs use the browser's own modal dialog (focus kept inside, Escape cancels), tested in the browser tests (left to Claude, during the build)
- The forgot-password request answers before the email is sent, so neither the reply nor its timing shows whether an account exists (left to Claude, during the build)
- A hanging email call is dropped after 10 seconds and not retried; only server errors and network errors get the 3 retries (left to Claude, during the build)
- A wrong current password on Settings answers 400 with a field error, so the app never mistakes it for being logged out (left to Claude, during the build)
- The 3-an-hour reset email limit is kept on the user record and checked and recorded in one database write (left to Claude, during the build)
- A request already past the login check when its session is ended elsewhere finishes normally; the browser's next request gets 401 (left to Claude, during the build)
- Other sessions are ended by matching the user id inside connect-mongo's stored session text; a connect-mongo change to that format would leave other devices logged in (left to Claude, during the build)
- A session ended mid-request is recognised by connect-mongo's error wording; a reworded message brings the error log back, which the T37 test catches (left to Claude, during the build)
- The make-admin script reads MONGODB_URI from the environment first and .env only when it is unset, and prints a database error without its text, which can carry the database address (left to Claude, during the build)
- A staff POST without the app's CSRF token gets 403 from the CSRF check before the role check; with the token, everyone but an admin gets 404 (accepted, during the build)
- The browser tests make an admin through a test-only GET /e2e/make-admin that exists only on the throwaway e2e API; that API must never be deployed (accepted, during the build)
- The post rail's dates and "Untitled" use --ink-2 instead of --ink-3, since --ink-3 on the rail misses 4.5:1 contrast (accepted, during the build)
- The Settings lock race test holds 5 wrong guesses mid-check and shows the right password is refused, and covers the right password coming first (accepted, during the build)
- Per-source counts live in MongoDB (rate_limits, TTL index), not memory, so each count is one atomic step and survives restarts (left to Claude, during the build)
- Per-source limiter is now a sliding window (stores up to max claim times per key) instead of a fixed window, so two windows cannot add up to the 5-miss lock; keeps limit 4/15 min rather than lowering it (left to Claude, during the build)
- Source limit window = account lock window + 1 minute (CLOCK_MARGIN_MS) and one clock per login request; covers clock drift up to a minute between API copies (left to Claude, during the build)
- the error page's accessibility scan at phone width is the Playwright axe scan at 375 px in e2e/review-t56.spec.ts, not a unit test, since the client unit tests have no axe helper and jsdom cannot check contrast (left to Claude, during the build)
- SESSION_SECRET must have at least 10 different characters (MIN_DISTINCT_SECRET_CHARS) and not be one piece repeated; a hex or base64 random secret of 32+ characters always clears this (left to Claude, during the build)
- the T49 hostile-input probes now send each request from its own X-Forwarded-For address (trust proxy on for that test only) so the new per-source limits do not answer before validation (left to Claude, during the build)
- the throwaway e2e API raises all four per-source limits to 10,000 a minute (E2E_LIMITS in server/scripts/e2e-api.ts), as every browser test comes from one address; server/src/index.ts passes no limits, so the real app always has the defaults (left to Claude, during the build)
- every password check (log in and Settings) goes through checkPasswordWithLock (server/src/auth/passwordLock.ts), which counts the attempt as a miss first and clears the misses if the password is right. If the API dies in the moment between, that attempt stays counted as a miss (left to Claude, during the build)
- A screen that fails while drawing says "Something went wrong" / "This page could not be shown. Please try again later." with a "Go to the home page" button (accepted, during the build)
- When a source passes its limit the log records its address (IPv4, or the IPv6 /64), never the email or password (accepted, during the build)
- The dependency scan also runs as a GitHub Actions workflow on every push and daily at 06:17 UTC; it does nothing until the code is on GitHub, and another host needs its own file (accepted, during the build)
- The secret scan does not count a MongoDB address on a reserved example domain as a secret, and misses very simple database passwords such as "pass" or "root" (accepted, during the build)
- A visitor who is not logged in has the CSRF token in an HttpOnly cookie, not a stored session; risk: a sibling subdomain that can set cookies could plant one (log in CSRF only) (left to Claude, during the build)
- The dependency scan test pins micromatch 4.0.5 and nanoid 3.1.30 and needs the npm registry; risk: it needs other packages if those advisories are re-rated (left to Claude, during the build)
- The secret scan treats any ERR or FTL line from gitleaks as a failed scan, since gitleaks 8.30 exits 0 after stopping early; risk: a changed log format would break this (left to Claude, during the build)
- Each user has a password version that goes up with every new password and every suspension, and each session stores the one it was checked against; sessionUser (server/src/auth/session.ts) compares them in every login guard; risk: a route that reads req.session.userId directly skips the check (left to Claude, during the build)
- A confirmed delete first marks the account with the time it began (`deletingAt`), in one step and only if the checked password is still the stored one and the account is not suspended; a new password is then refused. Posts are removed before the account. A delete that fails takes the mark back; if the API stops, the mark counts for 60 seconds only (DELETION_CLAIM_MS). A new password clears the mark, and only a marked account can be removed, so a delete that was merely slow cannot remove an account whose password has changed since. Risk: the database may spend at most 30 seconds removing posts, but if the API freezes for over a minute in the middle of a delete, or loses the database while it is still removing posts, posts (not the account) could still go after a password change (left to Claude, during the build)

## Things only you can do
- Create a free MongoDB Atlas account and cluster (free tier, no card needed); give the connection string, with a database user limited to this app's database.
- Create a free Resend account and API key. During development the test sender only delivers to your own Resend email address; to send reset emails to anyone else, verify a sending domain (needs the domain below).
- After your first sign-up, run the make-admin script with your email, or tell Claude which account should be the admin.
- Install the secret scanner gitleaks once on your computer (one command).
- Later, before going live: buy a domain and choose hosting. If hosting is paid, set a spending limit.

## How we'll know it works
- **Code tests (Vitest + Supertest):** API rules, e.g. Sara can't read or edit Tom's drafts, drafts and hidden posts aren't public, suspended writers can't log in and their sessions end, 5 wrong passwords lock the email, reset links work once and expire, slugs stay unique, posts over 100,000 characters are refused, staff can't see drafts, a non-admin gets 404 from the admin API, deleting an account removes its posts.
- **Real-app tests (Playwright):** click through sign up → write → publish → read as a visitor → update → unpublish; reset password; change password; trash and restore; delete account; admin hides a post and suspends a writer.
- **Phone-width check:** every screen looks right and works at 375 px wide.

## Changed since the last challenge

## Challenge notes
- 2026-12-10, first challenge:
- Brute force made concrete: 5 misses in 15 minutes lock that email for 15 minutes; a reset still works (user's choice).
- Editing a published post: "Update" makes it live at once; one copy per post (user's choice).
- Markdown images show as links, keeping the site text-only and stopping reader tracking (user's choice).
- Added `/settings` with change password and delete account (user's choice).
- Added caps on reset emails (3 per account per hour) so nobody can flood an inbox or use up the free Resend quota.
- Defined new-post flow (`/write/new`, created on first save), title limit, and what publishing needs.
- Slugs unique across a writer's posts including trash, with `-2` suffixes, so restore never clashes; warning before changing a published slug.
- Suspension now ends sessions at once; admins can't be suspended; suspended accounts get no reset emails.
- Staff lists defined (find by username/email, 50 per page) and limited to published posts, matching "drafts are private".
- Home and writer pages explicitly skip hidden posts and suspended writers; added the N+1 queries block for that.
- Sign-up rules filled in: full reserved-name list, email taken message, password max 72 (bcrypt limit).
- Defined session length (30 days from last use), excerpt, date display, empty states, and what happens when a save or email fails.
- Admin is made with a script instead of a manual database edit.
- Noted that Resend's test sender only reaches your own address, and how link previews will work before going live.
- Tests extended to cover the new rules; phone width set to 375 px.

## Open questions
