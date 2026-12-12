# T56: A page that fails while drawing shows a plain message, not the error and stack

Milestone: M5 · Type: fix · Depends on: T50

## What to build
The client router (client/src/main.tsx) has no error element, so any render error falls to React Router's built-in page, which prints "Unexpected Application Error!", the error message and the stack, in the production build too. A writer can publish a post of about 99,000 `>` characters that overflows the Markdown renderer, so its readers see "Maximum call stack size exceeded" and a stack trace; nothing private leaks.
Once fixed, a render error on any screen shows a plain message with a way back home, in the app's own look, and the detail never reaches the screen.

## Done when
- [ ] The router has an error element for every route, a shared component that shows a plain message and a link home, with no error text or stack
- [ ] It uses the colours, type, spacing and shared components in docs/design.md, works by keyboard, is usable at phone width and passes the accessibility scan
- [ ] The post with about 99,000 `>` characters shows the plain message (or the post), never the raw error
- [ ] The error detail goes to the console for the developer, not into the page

## How to test
- Write the test first and see it fail: an e2e test opens a post of about 99,000 `>` characters and expects the plain message and no "Unexpected Application Error" or stack text.
- Code tests: a component that throws while drawing shows the plain message; the error page passes the accessibility scan at phone width.
