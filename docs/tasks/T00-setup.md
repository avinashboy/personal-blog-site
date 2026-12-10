# T00: Set up the project

Milestone: M0 · Type: build · Depends on: T01, T03

## What to build
An empty but real app: `npm run dev` starts the API (Express, port 3000) and the React app (Vite, port 5173), the React app shows the shared page frame with the Plainpost header and an empty Home, and both follow the device's light or dark setting. One command, `npm run check`, runs lint, type checks, every test, the browser tests and both security scans.

Layout: one repository with npm workspaces `server/` and `client/`, TypeScript in both, one folder per feature inside each (auth, posts, users, admin, settings), with routes, business rules and data access in separate files. The API connects to MongoDB with Mongoose using `MONGODB_URI`; tests use mongodb-memory-server and never touch Atlas.

## Blocks
Git, Branches, Env vars, Secrets, CLAUDE.md, Dependency scanning, Secret scanning, Playwright, Databases

## Done when
- [ ] (Git) The project is a git repository, with its first commit on the work branch, not on the main branch.
- [ ] (Branches) Build work happens on a branch, not directly on the main branch.
- [ ] (Env vars) Settings that differ per machine come from the environment, and the app starts from the example env file once its values are filled in. `.env.example` lists `MONGODB_URI`, `SESSION_SECRET`, `CLIENT_ORIGIN`, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`; the API refuses to start, with a clear message, when a required one is missing.
- [ ] (Secrets) The real env file is ignored by git, the app reads every key and password from the environment, and the example env file holds no real values.
- [ ] (CLAUDE.md) CLAUDE.md exists, names the one check command, links to docs/plan.md, and lists the "Rules every change follows". The check command runs lint, type checks where the language has them, and every test, and it passes.
- [ ] (Dependency scanning) The check command scans the project's packages for known security problems, and fails when it finds a serious one (`npm audit --audit-level=high`).
- [ ] (Secret scanning) The check command scans the tracked files and the git history for keys and passwords, and fails when it finds one (gitleaks).
- [ ] (Playwright) At least one test drives the real app the way a person would, and the check command runs it. Each run starts its own copy of the app and never reuses one that is already running.
- [ ] (Databases) Data that must last is stored in a database and is still there after the app restarts: a test writes a record, reconnects, and reads it back.
- [ ] `GET /api/health` returns 200; an unknown `/api/...` path returns 404 as JSON, never the React page.
- [ ] The named values in `docs/design/design.css` (colours for light and dark, fonts, text sizes, spacing, radius) are brought into the app's own styles as the Tailwind theme, and the fonts load with their fallbacks.
- [ ] The two page frames every screen shares are in place as React layouts: the site frame (header with wordmark, Log in / Sign up or My posts, footer) and the workspace frame (rail + main pane), following `docs/design/screens/_shell.html`.
- [ ] Dark mode follows the device setting (`prefers-color-scheme`); there is no theme switch.
- [ ] An axe accessibility scan runs inside the Playwright tests and reports no serious problems on the empty Home.

## How to test
- Code tests: env loading refuses to start without a required value; health route; 404 JSON for unknown API paths; database round trip.
- App test: Playwright opens Home at 375 and 1440 px wide, in light and dark (`colorScheme`), and sees the header; the axe scan passes.
- Scans: `npm audit` runs through npm; gitleaks is the copy installed by T03 and is called by the check command. The secret scan never reads or prints the real env file. A finding that cannot be fixed in the project, such as a problem deep in a dev tool, is listed in CLAUDE.md with its reason and ignored by name, so the check still passes. Nothing else is ignored.
- By hand at the milestone: `npm run check` passes on a fresh clone after `npm install` and copying `.env.example` to `.env` with real values.

## Design
`docs/design/design.css` (tokens), `docs/design/screens/_shell.html` (both frames). Builds the shared Buttons and the two frames. `mockup.css` and `mockup.js` are mockup-only and are not brought in.

## Needs from you
T01 (database connection string), T03 (gitleaks installed).
