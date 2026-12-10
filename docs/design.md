# Design: Plainpost (working name)

## Direction
"Ledger": a writer's workspace that feels like a notebook with its index always open. Every post sits in a sidebar beside the editor, and the public pages are quiet reading pages. Writers work at a desk for long stretches and readers come in from shared links on phones, so the workspace is compact and calm and the reading pages are generous. Everything is black, grey and white. The thing to remember: **status is a small circle plus a word** (● Published, ○ Draft, ◐ Hidden by staff), never a colour.

## References
None. The user asked for a light and a dark theme built only from black, grey and white shades, using different shades in each mode. Everything else was chosen from three directions; the user picked B, "Ledger".

## Colours
| Name | Used for |
|---|---|
| `--rail` | Sidebar background; mockup bands |
| `--surface` | Main working surface, header, fields, dialogs |
| `--surface-2` | Reading surfaces: preview pane, post page, notices |
| `--ink` | Main text, primary button fill, focus ring, alert border |
| `--ink-2` | Secondary text, excerpts, status words |
| `--ink-3` | Hints, dates, meta, table headings |
| `--line` | Borders and dividers |
| `--selected` | Current post row, pressed segment, hover, loading bars |
| `--on-ink` | Text on the primary button |
| `--focus` | Keyboard focus ring |

Light and dark each have their own values for every name (light: white surfaces, #111 ink; dark: #121212 to #1F1F1F surfaces, #F0F0F0 ink). There is no hue anywhere, so nothing carries meaning by colour: status uses the circle glyphs, errors use the heavier `.alert` border plus an icon plus words, and danger buttons use a dark border plus their words.

## Typography
- **IBM Plex Sans** (fallback `system-ui, sans-serif`): all UI, lists, forms, tables.
- **IBM Plex Mono** (fallback `ui-monospace, Consolas, monospace`): the Markdown editing area and code.
- **Source Serif 4** (fallback `Georgia, serif`): anything a reader reads: the preview, the post page, feed titles and excerpts.

Sizes: 12 meta and status · 14 UI and editor text · 15 feed excerpts · 16 form fields on phones (stops iPhones zooming in) · 18 reading body, editor title, section headings · 28 post and page titles. Dates and counts use tabular figures.

## Spacing and shape
Spacing scale 4, 8, 12, 16, 24, 32, 48. Radius 4 px everywhere. 1 px `--line` borders separate panes. There are no shadows except on dialogs. The workspace is compact (44 px toolbar, 32 px controls); public pages are airy, with reading text at about 36em wide. On phones, every control is at least 44 px tall.

## Components
| Component | Mockup that shows it | How to use it |
|---|---|---|
| Workspace frame (`.workspace .app`, `.rail`, `.toolbar`) | `_shell.html`, editor, settings | Logged-in writer screens; the rail of posts hides on phones behind a "Posts" button. My posts uses `.app-solo`: no rail, its table is the list |
| Site frame (`.site`, `.site-header`, `.site-main`) | `_shell.html`, home, post, login, admin | Public, account and staff screens; `.is-form`, `.is-wide` and `.is-reading` set the width |
| Status marker (`.status` + glyph SVG) | `_shell.html`, editor, dashboard, admin | Every place a post status shows; always the glyph and the word |
| Buttons (`.btn`, `-primary`, `-plain`, `-danger`, `-block`) | all | One primary per screen |
| Tabs (`.tabs .tab`) | dashboard, admin | Posts / Trash; Accounts / Posts |
| Segmented toggle (`.seg`) | editor | Write / Preview on phones |
| Form field (`.field`, `.label`, `.input`, `.hint`, `.field-error`) | login, settings | Every form; errors sit under the field with an icon |
| Notice / Alert (`.notice`, `.alert`) | editor, home, login, settings | Notice for information; Alert when something failed, with the fix as a button |
| Empty state (`.empty`) | dashboard, home | Says what goes here and how to add it |
| Loading (`.skeleton`) | dashboard, home, post | Static grey bars, no shimmer |
| Confirm dialog (`.dialog`) | dashboard, settings, admin | Move to trash, delete account, suspend account |
| Table (`.table`, `.wrap`, `.table-tools`) | admin, dashboard | Rows stack on phones; long values wrap inside `.wrap` cells |
| Feed (`.feed`) | home | Public lists of posts |
| Prose (`.prose`) | editor preview, post | Rendered Markdown, identical in preview and on the post page |
| Pager (`.pager`) | home, admin | 20 per page in public lists, 50 for staff |

## Screens
| Screen | Mockup | States shown | Widths |
|---|---|---|---|
| Home `/` | `screens/home.html` | main, empty, loading, couldn't load, logged-in header | 375, 1440 |
| Writer page `/@username` | none, follows `home.html` | built from site frame, page title, feed, pager, empty | 375, 1440 |
| Post page `/@username/post-slug` | `screens/post.html` | main, Not found, loading | 375, 1440 |
| Not found | none, follows `post.html` (Not found state) | site frame, page title, link home | 375, 1440 |
| Sign up `/signup` | none, follows `login.html` (sign-up state) | site frame `.is-form`, form fields, field errors | 375, 1440 |
| Log in `/login` | `screens/login.html` | main, wrong details, locked, suspended, sign-up, reset sent | 375, 1440 |
| Forgot password `/forgot-password` | none, follows `login.html` (reset-sent state) | site frame `.is-form`, one field, notice | 375, 1440 |
| Reset password `/reset-password` | none, follows `login.html` | site frame `.is-form`, new password field, expired-link alert | 375, 1440 |
| My posts `/dashboard` | `screens/dashboard.html` | main, trash, empty trash, no posts, move-to-trash dialog, loading | 375, 1440 |
| Editor `/write/new`, `/write/:id` | `screens/editor.html` | main, save failed, published, slug warning, publish blocked, hidden by staff | 375, 1440 |
| Settings `/settings` | `screens/settings.html` | main, wrong password, password changed, delete dialog | 375, 1440 |
| Staff `/admin` | `screens/admin.html` | accounts, posts tab, no results, suspend dialog | 375, 1440 |

## Words
Plain and direct, and never blames the reader. Errors say what happened and what to do next. Main actions keep the same name everywhere: **Publish post**, **Update post**, **Save draft**, **Unpublish**, **Move to trash**, **Restore**, **Log in**, **Create account**, **Change password**, **Delete my account**, **Hide post**, **Suspend account**.

## Do and don't
- Do show status as glyph plus word, every time. Don't add any hue, not even for errors or links.
- Do use one primary (`.btn-primary`) button per screen. Everything else is plain or outlined.
- Do render Markdown with `.prose` in both the preview and the post page, so they match exactly.
- Do keep the reading pages generous and the workspace compact; don't put cards or shadows around groups.
- Do test every screen at 375 px; don't let tables or code blocks widen the page (they scroll inside themselves).
- Don't style anything with a one-off value; add a token to the theme instead.

## Where the values live
`docs/design/design.css` holds every colour, size and space as a named value. T00 brings them into the app's own styles, and from then on the app's styles are the source. The mockups are a starting point to reuse, not a picture to match exactly. `docs/design/mockup.css` and `mockup.js` are mockup-only and never go into the app.

## Decisions
- 2026-12-10: Light and dark themes, black, grey and white only, with different shades per mode (user: "this 3 is the main color. Use the different types of shades for the light mode and the dark mode").
- 2026-12-10: Direction B "Ledger" chosen over A "Graphite & Proof sheet" and C "Ink & Margin" (user: "Go with B").
- 2026-12-10: Mockups for 7 screens; Writer page, Sign up, Forgot/Reset password and Not found follow the closest mockup (user: "These 7 are fine").
- 2026-12-10: Theme follows the device setting; there is no in-app switch in v1 (the switch in the mockups is mockup-only).
- 2026-12-10: After the review, My posts dropped the sidebar (it listed the posts twice) and became the one full list with a single "New post"; public headers show "Sign up" as a plain button so it never outshouts the page.
