# Plainpost

The plan: [docs/plan.md](docs/plan.md) · The design: [docs/design.md](docs/design.md) · The tasks: [docs/tasks/index.md](docs/tasks/index.md)

Check command: `npm run check` (added by T00: lint, type checks, every test, the browser tests, `npm audit` and gitleaks).

## Setup and commands
- First time: `npm install`, `npx playwright install chromium`, copy `.env.example` to `.env` and fill it in, and have `gitleaks` on PATH (T03).
- `npm run dev`: API on http://localhost:3000 and the React app on http://localhost:5173 (`/api` is proxied to the API).
- Layout: npm workspaces `server/` (Express + Mongoose, run directly by Node 24's TypeScript support, no build step) and `client/` (React + Vite + Tailwind). One folder per feature in each.
- Styles: `client/src/styles/app.css` holds the design tokens (as the Tailwind theme) and the shared classes; it is now the source for the look.
- Tests: Vitest in each workspace (`*.test.ts(x)` next to the code; the API uses an in-memory MongoDB), Playwright in `e2e/` (starts its own API on port 3100 and web app on 5180).
- Ignored scan findings: none. (The app's own rules in `.gitleaks.toml` do not treat a MongoDB address on a reserved example domain as a secret.)

## Rules every change follows
- (Modularity) Each file has one job that can be said in one line, and no file has become a catch-all.
- (Separation) Screen code, business rules and data access live in separate places, and the rules can be tested without the screen.
- (HTTP status codes) Errors return the matching status code (not found, not allowed, bad input), never a success code with an error inside.
- (Secure defaults) With a setting missing, the app takes the safe path: debug mode off, new things private, access refused.
- (Authentication) Pages and actions for logged-in users refuse a visitor who is not logged in, including direct requests that skip the screen.
- (Shared login check) Every server route that needs a logged-in user gets that user through `sessionUser` in server/src/auth/session.ts or a guard built on it, never by reading `req.session.userId` directly.
- (Authorization) Every action checks on the server that this user may do it. Hiding a button does not count as the check.
- (Owner-only access) A logged-in user who asks for another user's item by its id is refused, for reading, changing and deleting.
- (Input validation) Every input is checked on the server for type, size and allowed values. Bad input gets a clear error and is never saved.
- (XSS) Text containing a script tag, saved by one user, shows as plain text to another user and does not run.
- (CSRF) A request that changes something, sent from another site without the app's token, is refused.
- (Error handling) A failure shows the user a plain message and is logged with detail. No raw error or stack trace reaches the screen.
- (Structured logs) The app logs errors and key events with a time, a level and a message, and never logs a secret or a password.
- (Testing) Every feature has tests for the normal case and at least one failure case, and the check command runs them all.
- (Regression tests) Every bug fix comes with a test that fails without the fix and passes with it, and the check command runs it.
- (Accessibility) Every page works by keyboard alone, form fields have labels, and an automated accessibility scan reports no serious problems.
- (Responsive design) Every screen is usable at phone width: nothing cut off, no sideways scrolling, buttons large enough to tap.
- (Screen states) Every screen that loads data shows a loading state, an empty state and an error state. Tests force each one.
- (Design) Every screen uses the colours, type, spacing and shared components described in docs/design.md. No one-off values. A piece that a second screen needs becomes a shared component.
