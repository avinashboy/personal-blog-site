# T03: Install the secret scanner

Milestone: M0 · Type: you

## What you need to do
The secret scan (gitleaks) can't be installed inside the project, so it is installed once on your computer.
1. Open PowerShell.
2. Run:
```
winget install --id Gitleaks.Gitleaks -e
```
3. Close and reopen PowerShell, then run:
```
gitleaks version
```
It should print a version number.

## What to give back
Reply "done", or paste the error if the command failed.
