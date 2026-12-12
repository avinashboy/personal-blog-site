# T59: The dependency scan runs on its own, not only by hand

Milestone: M5 · Type: fix · Depends on: T52

## What to build
The scan only runs when someone runs `npm run check` by hand. There is no CI and no scheduled scan (plan.md leaves CI/CD until before going live), so a new advisory against an installed package goes unseen until the next manual run. It matters once the app is live.
Once fixed, the dependency scan runs on a schedule and on every push, and a failure is visible to the owner.

## Done when
- [x] A CI workflow (for example `.github/workflows/audit.yml`) runs `npm ci` and `npm run audit` on every push and once a day
- [x] A failing scan fails the run, so the host's notice reaches the owner
- [x] The workflow holds no secret and needs none
- [x] Where the code is hosted is the owner's choice (T22); if no remote exists yet, the workflow is ready for it and the task says so

## How to test
- Write the test first and see it fail: a test reads the workflow file and checks it has a push trigger, a daily schedule and runs `npm run audit`.
- Once pushed, see one scheduled or manual run pass.

## Notes
- Worker 35: `.github/workflows/audit.yml` is written for GitHub Actions. The project has no remote yet (hosting is T22), so the workflow is ready and waits for the first push; the "see one run pass" step can only happen after that.
