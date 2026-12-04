# 25-panels-clean: the queue page, cleaner everywhere

Designer: Claude Fable 5.2. Dec 4, 2026. The 3D scene is untouched (`src/scene/` has no change from this lane).

The final build is on the development environment (`.app[data-chrome="25.3"]`), shot on the demo site inside Jira. Real requests are as they were: 266 FAC requests before and after, none labelled `office-map-sample` (`25-census.log`: `SAME`).

## What "cleaner" meant here

Four rules, written at the top of the new stylesheet (`static/office-map/src/ui/queue-page.css`):

1. Two surfaces only. A panel (10px corners) and a control (8px corners), each with one hairline-and-lift shadow. Before there were five radii (6, 8, 10, 12, 999) and four shadows.
2. No lines inside a surface. Groups are set apart by space, a selected thing by a soft fill. The header rules, row hairlines, card borders and the selected row's outline are gone.
3. One type scale: 11 lozenge, 12 meta, 13 body, 14 row title and panel head, 16 panel title. Before the panels used 10.5, 11, 11.5, 12, 12.5, 13, 14, 15, 17, 18 and 20.
4. One inset: 12px from the map's edge, 16px inside a panel, 8px inside a row. Before it was 14 or 16 depending on the panel.

## The changes, surface by surface

| Surface | Before | After |
|---|---|---|
| App bar | Icon, "Office Map", the data tag cut off with "…", six kinds, an outlined "Set up your office" | Jira already prints "Office Map" above the frame, so the name is read out but not drawn. The data tag leads and fits ("FAC requests from Jira · 25 sample"). Kinds are quieter. "Set up your office" is a plain text button |
| Request list head | Title, count in a grey bubble, a rule under it | Title and count as text, no rule. The fold button is the same 28px square as every close button |
| Request rows | Text started under the icon. Upper-case SAMPLE tag in the meta line pushed "Place on map" onto a line of its own, in an outlined box. Selected row had an outline | The kind's icon hangs in the margin and every line of text shares one edge. Sample tag sits beside the key, same shape as the status lozenge, sentence case. "Place on map" is a text button that always stays on the where-and-when line. Email is a mail icon ("Email" is still read out). Selected row is a soft blue fill |
| Status lozenges | Two shapes (upper-case in the dialog, sentence case in the list); waiting and in progress both grey | One shape everywhere. JSM's own names. In progress is Jira's soft blue, resolved its green, waiting grey |
| Room panel | 20px title, floor on its own line, a third line of big numbers, outlined selected card, green Resolve | 16px title; one line under it: "Level 1 · 1 open · 3 resolved in 90 days". Request cards are the list's rows. "Sample:" prefix becomes the tag, as in the list. Resolve is the primary blue |
| Room notes | Card with a rule under its header and a rule above the evidence; underlined Approve / Delete | The same green card with no rules inside it; lead at 14px. Approve and Delete are quiet text buttons. In the save dialog the two fields are soft fills, not boxes inside the card |
| Repeat problems pill and list | Grey 12px header, four lines per row with a 17px count, hairlines between rows, a ruled footer | 14px head. Three lines at most: place, "6 plumbing requests", and the teal "2 more directly below on Level 1". "last 90 days" is said once, in the footer |
| Floor bar, Show resolved, shading key | Two floating boxes, wrapped onto two rows with the list open; a grey segmented control inside the white box | One surface, one row: floor tabs (selected is a soft blue fill), "Show resolved", then "Room shading 1 2 3+ open". On a narrow map the key gives way before anything clips |
| Sample-office panel | Grey strip with an outlined button; red-bordered confirm box | A quiet foot: one line and a text button. The confirm is a soft fill with no border. An empty project gets a heading, the explanation and the primary button at the top of the list |
| Ask Office Map launcher | Purple text in a bordered pill | The same control as the repeat pill: ink label, purple spark |
| Chat panel | Bordered panel, ruled header and footer, bordered cards, purple confirm card, yellow verb chip, separate blue send button | No rules. Starters, results and the confirm card are soft fills. The verb chip is blue-soft. Send sits inside the field. "Checking Jira…" has the app's spinner |
| Placing banner | Centred, three lines with a long summary | One line at the top left, the summary gives way |
| Empty, loading, error | Bare "Loading requests from Jira…" | Spinner and text on the row grid. Error boxes keep their words, with the shared 8px corners |
| Panel motion | Every panel faded up 10px with a blur over 500ms | Panels slide 10px from the side they live on over 360ms on the glide curve; controls fade in 220ms. No blur, no overshoot. Rows stagger 18ms, capped at 8 |

One behaviour change, found on the site at the frame's real width: with the chat open, the repeat-problems list now steps back to its pill on a map narrower than 1500px, as it already did for a room panel. Before, the two panels squeezed the model to a thumbnail between them (`25-local-pairs/21-chat-over-repeat-list-jira.jpg`, `25-site-pairs/07-chat-reply.jpg`).

## Design tokens

None of the existing tokens changed. New ones, in `:root` of `queue-page.css` (free for other surfaces to use):

`--radius-panel` 10px, `--radius-control` 8px, `--radius-row` 8px, `--shadow-panel`, `--shadow-control`, `--fill-hover` #f1f2f4, `--fill-soft` #f7f8f9, `--line-soft` #ebecf0, `--blue-ink` #0c50b3, `--teal-ink` #0b7a7a, `--rovo` #6e5dc6.

Every rule in the new file is scoped to `.appbar` or `.body` (the queue page), so the help center, the Confluence guide and the room builder look as lane 26 left them. The builder shares the app's bar, so it gets the quieter bar too.

## Copy that changed

- Shading key: "Room shading · 1 open · 2 open · 3+ open" is now "Room shading 1 2 3+ open".
- Repeat problems row: "6 requests / Plumbing · last 90 days" is now "6 plumbing requests". Footer: "3 or more requests of one kind in one room, last 90 days".
- The local stand-in's data tag: "(local stand-in, not a site)" is now "· local stand-in". Still labelled, and it fits.

No status name, no "participants" wording and no insight copy changed.

## Dead guide rules deleted (the coordinator's note from lane 26)

The guide's styles now live in `ui/guide.css`. I deleted every rule in `styles.css` and `forge.css` whose selector names a class nothing in `src/` uses any more (`.conf*`, `.macro*`, `.cols`, `.plain`, `.newhere`, `.lede`, `.byline`, `.crumbs`, `.asset*`, `.known-issues`, `.guide-top`, `.notes-col`, `.guide-row*`, `.guide-groups`, `.guide-count`, `.guide-foot`, `.guide-error`, `.small-text`, `.macro-brand`). `styles.css` went from 2127 to 1937 lines, `forge.css` from 595 to 514.

Two guide rules stay in `forge.css` because they are live: `html.in-guide` (set by `main.tsx`, named in `guide.css`'s own header) and `.guide { padding }`.

Proof it changed nothing: `node proof/25-css-check.mjs <prefix>` screenshots the guide at 1100px and 700px, the help-center panel and the queue page with the canvas hidden. The four hashes were the same before and after the deletion: `5677f686dfa6`, `c917c2d33a12`, `67d712dd4a56`, `1253ba6f568e`.

## Before and after, side by side

Local stand-in (invented data, never proof of the real site): 21 surfaces at the frame's size in Jira (1040 x 684) and at a wide desktop window (1600 x 900). `25-local-pairs/`, made by `node proof/25-local.mjs` and `node proof/25-pairs.mjs`. The raw 2x shots (136 MB) are not kept; the two scripts make them again.

| Surface | In Jira's frame | Wide |
|---|---|---|
| Queue, three real-looking requests | ![](25-local-pairs/01-queue-jira.jpg) | ![](25-local-pairs/01-queue-wide.jpg) |
| Empty project | ![](25-local-pairs/02-empty-jira.jpg) | ![](25-local-pairs/02-empty-wide.jpg) |
| Loading | ![](25-local-pairs/03-loading-jira.jpg) | ![](25-local-pairs/03-loading-wide.jpg) |
| Read error | ![](25-local-pairs/04-read-error-jira.jpg) | ![](25-local-pairs/04-read-error-wide.jpg) |
| List with the sample office | ![](25-local-pairs/05-sample-list-jira.jpg) | ![](25-local-pairs/05-sample-list-wide.jpg) |
| Show resolved | ![](25-local-pairs/06-show-resolved-jira.jpg) | ![](25-local-pairs/06-show-resolved-wide.jpg) |
| Room panel | ![](25-local-pairs/07-room-panel-jira.jpg) | ![](25-local-pairs/07-room-panel-wide.jpg) |
| Resolve | ![](25-local-pairs/08-resolve-jira.jpg) | ![](25-local-pairs/08-resolve-wide.jpg) |
| Save a room note | ![](25-local-pairs/09-save-note-jira.jpg) | ![](25-local-pairs/09-save-note-wide.jpg) |
| Room notes, approved and draft | ![](25-local-pairs/10-room-note-jira.jpg) | ![](25-local-pairs/10-room-note-wide.jpg) |
| Repeat problems | ![](25-local-pairs/11-repeat-list-jira.jpg) | ![](25-local-pairs/11-repeat-list-wide.jpg) |
| Both floors on a stacked pair | ![](25-local-pairs/12-both-floors-jira.jpg) | ![](25-local-pairs/12-both-floors-wide.jpg) |
| Placing a request | ![](25-local-pairs/13-place-banner-jira.jpg) | ![](25-local-pairs/13-place-banner-wide.jpg) |
| Chat, empty | ![](25-local-pairs/14-chat-empty-jira.jpg) | ![](25-local-pairs/14-chat-empty-wide.jpg) |
| Chat, replies and a confirm card | ![](25-local-pairs/15-chat-replies-jira.jpg) | ![](25-local-pairs/15-chat-replies-wide.jpg) |
| Chat with a room panel | ![](25-local-pairs/16-chat-room-jira.jpg) | ![](25-local-pairs/16-chat-room-wide.jpg) |
| Remove sample requests, asked | ![](25-local-pairs/17-sample-confirm-jira.jpg) | ![](25-local-pairs/17-sample-confirm-wide.jpg) |
| Sample load in progress | ![](25-local-pairs/18-sample-progress-jira.jpg) | ![](25-local-pairs/18-sample-progress-wide.jpg) |
| Sample load error | ![](25-local-pairs/19-sample-error-jira.jpg) | ![](25-local-pairs/19-sample-error-wide.jpg) |
| List folded | ![](25-local-pairs/20-list-collapsed-jira.jpg) | ![](25-local-pairs/20-list-collapsed-wide.jpg) |
| Chat opened over the repeat list | ![](25-local-pairs/21-chat-over-repeat-list-jira.jpg) | ![](25-local-pairs/21-chat-over-repeat-list-wide.jpg) |

Demo site, inside Jira, with the sample office loaded for the run and removed after it. `25-site-pairs/`, raw shots in `25-site-before/` and `25-site-after/`, made by `node proof/25-site.mjs`. The run is read-only: it opens panels, never clicks the map while placing, never confirms a delete.

| Surface | Before and after |
|---|---|
| The page in Jira, 1440 x 900 | ![](25-site-pairs/01-queue-in-jira.jpg) |
| Queue | ![](25-site-pairs/02-queue.jpg) |
| Room panel | ![](25-site-pairs/03-room-panel.jpg) |
| Repeat problems | ![](25-site-pairs/04-repeat-list.jpg) |
| Both floors | ![](25-site-pairs/05-both-floors.jpg) |
| Chat, empty | ![](25-site-pairs/06-chat-empty.jpg) |
| Chat, a reply | ![](25-site-pairs/07-chat-reply.jpg) |
| Show resolved | ![](25-site-pairs/08-show-resolved.jpg) |
| Placing a request | ![](25-site-pairs/09-place-banner.jpg) |
| Remove sample requests, asked | ![](25-site-pairs/10-sample-confirm.jpg) |
| The page in Jira, 1920 x 1080 | ![](25-site-pairs/11-wide-in-jira.jpg) |

## The gate

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run build` | built |
| `npm test` | 118 pass, 0 fail |
| `forge lint` | No issues found |
| `node e2e/selftest.mjs` (the judge path on the local stand-in) | SELFTEST PASS, 8 screenshots, 0 failed steps |
| `forge deploy -e development` | deployed three times (`25-deploy.log`) |
| Site shots from the final build | `25-site-after.log`: `build: data-chrome=25.3` |
| Help center and guide still load on the final build | `drive.mjs portal` and `guide`: both `ok` |
| Real requests untouched | `25-census.log`: 0 missing, 0 extra, 0 labelled left, `SAME` |

## What went wrong, and what is not done

- **A deploy without lane 26's work, for about ten minutes.** My second deploy started at 08:09:23 from a build made at 08:08:33. The sync of main into this lane (lane 26's merge) landed at 08:09:38. So from about 08:10 to 08:20 the development environment served a build without lane 26's help center, guide and builder changes. The third deploy at 08:19 was built from the synced tree, and I checked the help-center form and the guide on it. If lane 24 or anyone shot those two surfaces in that window, the shots are of the older look.
- **Three holds of the environment lock**, not one: 08:02 to 08:06 (site before, first deploy, site after), 08:09 to 08:12 (the chat fix), 08:19 to 08:22 (the synced tree). Each loaded the sample office and removed it in the same hold.
- **The site "before" is whatever was on development at 08:03**: the chrome before this brief (no `data-chrome` mark on `.app`).
- **In the final site run the list showed 24 of the 25 sample requests** when the shots were taken (Jira's search lagging the load). The sample panel's own count said 25, and all 25 were removed.
- **Shot only on the local stand-in**: empty project, loading, read error, sample load in progress, sample load error, the resolve dialog, the save-note dialog and the room-note card. They either can't be forced on the site or would write to it.
- **The local "before" of surface 21** was shot from the main checkout's preview that was already running on port 5191, because I added that surface after changing the code.
- **The frame is 684px tall in Jira, not 640**: `.app` has had a fixed 684px height since brief 11, and the whole frame is visible in a 1440 x 900 window. I shot at 1040 x 684.
- **Not consistent yet, outside this brief's surfaces**: the Sample tag is still upper-case in the Confluence guide and the help center, and the room-note card there still has its two inner rules. Both are one-rule changes (`.sample-tag` in `forge.css`, `.rnote-h` and `.rnote-ev` in `styles.css`); I left them because they change lane 26's surfaces.
- **No new judge-path flag**: this brief adds no feature. `proof/25-site.mjs` is its real-site run.
- The worktree had no `node_modules`; I ran `npm ci` in `app/`.

## Files

- New: `static/office-map/src/ui/queue-page.css`, `proof/25-local.mjs`, `proof/25-site.mjs`, `proof/25-pairs.mjs`, `proof/25-css-check.mjs`.
- Changed: `App.tsx` (the bar, the floor bar with the key inside it, the build mark), `ui/Queue.tsx` (row markup, loading line, `useChatOpen` exported), `ui/RoomNotes.tsx` (the subline, the Sample tag), `ui/Insights.tsx` (row copy, steps back for the chat), `ui/AgentChat.tsx` (send button, busy line), `main.tsx` (the import), `styles.css` and `forge.css` (dead guide rules out), `docs/feature-map.md`.
