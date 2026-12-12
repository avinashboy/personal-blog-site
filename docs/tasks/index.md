# Tasks

Milestones:
- **M0: Project set up**: the app starts with the shared look, and `npm run check` runs lint, tests and both scans.
- **M1: Accounts**: sign up, log in and log out, with the 5-miss lock and safe return after login.
- **M2: Write and publish**: write a draft with live preview, publish, update and unpublish it, and read it on the post page, Home and the writer page.
- **M3: Trash, reset and settings**: trash and restore, reset a forgotten password by email, change your password, delete your account.
- **M4: Staff tools**: find and suspend accounts, hide posts, and a review of the whole app.
- **M5: Security check**: a fresh reviewer tries to break each area; findings are written down, nothing is fixed.
- **M6: Security check after the fixes**: fresh reviewers try to break the code the M5 fixes changed; findings are written down, nothing is fixed.

| ID  | Title | Milestone | Type | Depends on | Status | Note |
|-----|-------|-----------|------|------------|--------|------|
| T00 | Set up the project | M0 | build | T01, T03 | done |  |
| T01 | Create the MongoDB Atlas database | M0 | you | none | done |  |
| T02 | Create the Resend email account | M0 | you | none | done |  |
| T03 | Install the secret scanner | M0 | you | none | done |  |
| T23 | Keep secrets out of error logs | M1 | fix | T00 | done | from security review after M0 |
| T04 | Visitors can sign up | M1 | build | T00, T23 | done |  |
| T05 | Writers can log in and log out | M1 | build | T04 | done |  |
| T06 | Review milestone 1 | M1 | review | T04, T05 | done |  |
| T24 | Lock the email even when wrong passwords arrive at the same time | M1 | fix | T05 | done | from M1 review; high |
| T25 | Make the password limit match what bcrypt really checks | M1 | fix | T04 | done | from M1 review; low |
| T26 | Show an error, not a logged-out screen, when the session check fails | M1 | fix | T05 | done | from M1 review; low |
| T27 | Make the after-login return path refuse every way out of the site | M1 | fix | T05 | done | from security scan after M1; medium |
| T28 | Keep the after-login return check from crashing on a malformed path | M1 | fix | T27 | done | from security scan of T27; low |
| T07 | Writers can write and save drafts | M2 | build | T05 | done |  |
| T08 | The editor shows a safe live preview | M2 | build | T07 | done |  |
| T09 | Writers manage posts and publish them | M2 | build | T08 | done |  |
| T10 | Anyone can read a published post | M2 | build | T08 | done |  |
| T11 | Visitors browse the home page and writer pages | M2 | build | T10 | done |  |
| T12 | Review milestone 2 | M2 | review | T07, T08, T09, T10, T11 | done |  |
| T29 | Keep a published post from being saved without a title or text | M2 | fix | T09 | done | from M2 review; medium |
| T32 | Wrap long words and links so public pages never scroll sideways on phones | M2 | fix | T10, T11 | done | from M2 review; medium |
| T30 | Give every save its own slug when many arrive at once | M2 | fix | T07 | done | from M2 review; low |
| T31 | Show "nothing on this page" on Home and writer pages past the last page | M2 | fix | T11 | done | from M2 review; low |
| T33 | Keep slug retries small so one writer cannot make the server do runaway work | M2 | fix | T30 | done | from security review of T30; medium |
| T13 | Writers can move posts to the trash and restore them | M3 | build | T09 | done |  |
| T14 | Writers can reset a forgotten password | M3 | build | T05, T02 | done |  |
| T15 | Writers can change their password and delete their account | M3 | build | T13 | done |  |
| T16 | Review milestone 3 | M3 | review | T13, T14, T15 | done |  |
| T34 | Keep the 3-emails-an-hour reset cap when many requests arrive at once | M3 | fix | T14 | done | from M3 review; medium |
| T35 | Retire waiting reset links when the password is changed in Settings | M3 | fix | T15 | done | from M3 review; low |
| T36 | Keep the login lock when many Settings password guesses arrive at once | M3 | fix | T15 | done | from automated security scan of T15; medium |
| T37 | A request on a session that was just ended gets 401, not 500 | M3 | fix | T15 | done | from M3 review; low |
| T17 | Staff can find and suspend accounts | M4 | build | T11 | done |  |
| T18 | Staff can hide and unhide posts | M4 | build | T17 | done |  |
| T19 | Make your account the admin | M4 | you | T17 | done |  |
| T38 | Staff accounts see Log out and Settings in the header | M4 | fix | T17 | done |  |
| T20 | Review milestone 4 | M4 | review | T17, T18, T19, T38 | done |  |
| T39 | Suspending by an id written in capitals answers 204 and ends the sessions | M4 | fix | T17 | done | from M4 review; low |
| T40 | The pager on a page past the end claims no rows and leads back to rows | M4 | fix | T17 | done | from M4 review; low |
| T41 | Tests force the loading and error states of the staff lists | M4 | fix | T18 | done | from M4 review; low |
| T42 | Make the Settings lock race test deterministic | M4 | fix | T36 | done | from M4 review; low (flaky check) |
| T43 | An open tab recovers when its login ends: the editor says so, Retry save works, Log out works | M4 | fix | T07 | done | from whole-app review; medium |
| T44 | The post rail's dates are readable enough to pass the accessibility scan in light mode | M4 | fix | T08 | done | from whole-app review; medium |
| T45 | The editor's title and slug fields are tall enough to tap on phones | M4 | fix | T07 | done | from whole-app review; low |
| T46 | Make the staff header log-out test wait for the log out to finish | M4 | fix | T38 | done | from whole-app review; low (flaky check) |
| T21 | Review the whole app against the plan | M4 | review | T06, T12, T16, T20 | done |  |
| T22 | Before going live: domain and hosting | M4 | you | T21 | todo | only before going live; not needed for the build |
| T47 | Security: logins, sessions and password reset | M5 | security | T21 | done |  |
| T48 | Security: who can see and change what | M5 | security | T21 | done |  |
| T49 | Security: hostile input | M5 | security | T21 | done |  |
| T50 | Security: private data in storage, logs and errors | M5 | security | T21 | done |  |
| T51 | Security: secrets in the code and git history | M5 | security | T21 | done |  |
| T52 | Security: dependencies | M5 | security | T21 | done |  |
| T53 | A login session ends at a fixed total age, however often it is used | M5 | fix | T47 | done | from T47, low (report #5) |
| T54 | One source cannot keep another person's account locked | M5 | fix | T47 | done | reopened and fixed: trimmed email key, sliding window |
| T55 | A visit without a cookie does not store a new session each time | M5 | fix | T47 | done | from T47, low (report #7) |
| T56 | A page that fails while drawing shows a plain message, not the error and stack | M5 | fix | T50 | done | from T50, low (report #8) |
| T57 | A weak SESSION_SECRET stops the app from starting | M5 | fix | T51 | done | from T51, low (report #9) |
| T58 | The dependency scan fails on a moderate advisory in a production dependency | M5 | fix | T52 | done | from T52, low (report #10) |
| T59 | The dependency scan runs on its own, not only by hand | M5 | fix | T52 | done | from T52, low (report #11) |
| T60 | One source is slowed down or refused after many log ins, sign ups or reset requests | M5 | fix | T47 | done | from T47, medium (report #2) |
| T61 | The secret scan catches a MongoDB address with its password and a Resend key | M5 | fix | T51 | done | from T51, medium (report #3) |
| T62 | The scan of unsaved changes fails, never passes, when git warns about line endings | M5 | fix | T51 | done | from T51, medium (report #4) |
| T63 | Password guesses sent at the same moment all get the same answer, so the lock stops guessing | M5 | fix | T47 | done | from T47, high (report #1) |
| T64 | A log in with the old password cannot slip through while that password is being reset | M5 | fix | T63 | done | gap was real (reset and Settings); fixed with a password version on accounts and sessions |
| T65 | An account cannot be deleted, or a suspended login kept, by a request caught mid-check | M5 | fix | T64 | done | both gaps were real; a delete must match the stored password, a suspension moves the password version on |
| T66 | A delete gives way to a suspension, and a failed delete does not lock the password | M5 | fix | T65 | done | both gaps were real; a suspended account cannot be deleted, and the delete mark ends with a failed delete or after a minute |
| T67 | Security: logins, sessions, limits and account deletion, after the fixes | M6 | security | T66 | done | 2 medium, 1 low; nothing fixed |
| T68 | Security: logs, error messages and the two scans, after the fixes | M6 | security | T66 | done | 2 medium, 4 low; nothing fixed |
