# 26-surfaces-clean: help center, Confluence guide and room builder, cleaner

The owner's words: "I think the 3D is good. Just make it look cleaner, everywhere possible." This is the same pass as brief 25, on the other three surfaces. No behaviour changed, no copy claims changed, the 3D scene (`src/scene/`), the queue page's panels and the design tokens weren't touched.

## What changed, and why

**Help center panel ("Where is it?")**
- It reads as two more fields of JSM's own form: "Where is it?" and "What kind of problem?" are set like JSM's field labels (12px, semibold, second ink), with one line of help under the first. Before, a 14px bold heading and a 13px paragraph sat above the map in the app's own voice.
- One frame instead of three things: the map, the picked spot ("Level 1 · Kitchen", Clear) and the floor tabs are one bordered control. The tabs were a white card with a shadow floating on the map; the picked spot was a loose line under it.
- The floor's name on the mat is hidden here (the tabs say it already).
- Kind chips: seven icons in seven colours became one quiet row; the picked one is blue. The kind colours stay where they mean something, on the queue page's pins.
- The duplicate box keeps its soft blue ground and gets a clear order: heading, the request (key, a Sample tag in place of the "Sample:" prefix, summary), status and place in small print, the reason, then one blue button. "It's a different problem" is a text button, not a second box.
- "You're now a request participant": the "Open FAC-n" button is white on the green, where it was pale blue on green.
- The room note beside the map: the card's own header says "Facilities already know about this room"; the heading above the card is gone, so the card lines up with the top of the map.

**Confluence guide**
- No frame around the macro and no bar above the map. The map is a rounded picture with a caption under it ("Office Map · FAC requests from Jira · click a room"), like any figure on a Confluence page.
- The floor tabs are one control on the map (they were tabs inside a card inside the map). With one floor showing, the floor's name on the mat is hidden; it stays for Both floors.
- One heading size (16px) and one gap (32px) for every section. "Known issues" by room and "Not working right now" are the same row now: room in bold, floor in grey, the summary under it, the count or JSM status at the right.
- "Where things are": ten underlined links became plain blue links that underline on hover, as Confluence draws its own.
- The guide's styles moved to their own file, `ui/guide.css`.

**Room builder and floor-plan upload**
- The bar: "Upload a floor plan", "Start from the sample office", "Clear" and "Reset to sample" are text buttons. Cancel and Save office are the only boxes, so the eye lands on Save.
- The toolbar is one row (floor tabs, Rooms / Doors). The hint moved under the grid as one centred line; it used to wrap in two lines beside the tabs.
- Width and depth: the "m" sits inside each box. The browser's own select arrow and number spinners are replaced with a plain chevron and nothing.
- The room list is one line a room: name, area. The square swatch that looked like a checkbox is gone.
- "Delete room" is a quiet text button. It was a filled red button, and red in this product means a hot room.
- The preview has no border; the scene's own backdrop frames it.
- The traced-draft banner: no border, the honest line ("Traced automatically, check every room before saving.") on its own line in 13px, the count under it.
- The faint plan overlay: our room names get a white edge, so they don't smudge into the drawing's own lettering, and a room's size shows only where it fits (narrow traced rooms had sizes running into each other).
- Upload dialog: the chosen picture stands on a quiet ground without a second frame; its file name and "Choose another file" share one line.

## Before and after, side by side

Local stand-in (invented sample office; for judging the look only): `node app/proof/26-local.mjs <outDir>`.

| Surface | Pair |
|---|---|
| Help center, empty | ![](26-pairs/local-portal-1-empty.png) |
| Help center, a room and a kind | ![](26-pairs/local-portal-2-room-and-kind.png) |
| Help center, the hedged line | ![](26-pairs/local-portal-3-nearby.png) |
| Help center, duplicate box and room note | ![](26-pairs/local-portal-4-duplicate-and-note.png) |
| Help center, added | ![](26-pairs/local-portal-5-added.png) |
| Guide | ![](26-pairs/local-guide-1.png) |
| Guide, a room picked | ![](26-pairs/local-guide-2-room-picked.png) |
| Guide, fixed-width page | ![](26-pairs/local-guide-3-narrow.png) |
| Builder, empty | ![](26-pairs/local-builder-1-empty.png) |
| Builder, a confirm | ![](26-pairs/local-builder-2-confirm.png) |
| Builder, the sample office | ![](26-pairs/local-builder-3-sample.png) |
| Builder, a room picked | ![](26-pairs/local-builder-4-room-picked.png) |
| Builder, doors | ![](26-pairs/local-builder-5-doors.png) |
| Builder, upload dialog | ![](26-pairs/local-builder-6-upload.png) |
| Builder, traced draft over the plan | ![](26-pairs/local-builder-7-traced.png) |
| Builder, a traced room picked | ![](26-pairs/local-builder-8-traced-room-picked.png) |

Demo site (real help center, real Confluence page, real Jira queue page; headless Chromium on the GPU, 1440x900): `node app/proof/26-site.mjs <round>`.

| Surface | Pair |
|---|---|
| Help center form, empty | ![](26-pairs/site-portal-1-empty.png) |
| Help center form, Harbour with its room note | ![](26-pairs/site-portal-2-room-note.png) |
| Help center form, duplicate box and Add me | ![](26-pairs/site-portal-3-duplicate.png) |
| Confluence guide | ![](26-pairs/site-guide-1.png) |
| Builder, open | ![](26-pairs/site-builder-1-open.png) |
| Builder, traced from mill-street.png | ![](26-pairs/site-builder-2-traced.png) |
| Builder, a traced room picked | ![](26-pairs/site-builder-3-room-picked.png) |

The single shots are in `26-before-local/`, `26-after-local/`, `26-before-site/`, `26-after-site/`.

## Checks

Run on Dec 4, 2026, Node 24.

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run build` | built |
| `npm test` | 118 pass, 0 fail |
| `forge lint` | No issues found |
| `node e2e/builder-local.mjs` (local, port 5194) | PASS 30 checks |
| `node e2e/upload-local.mjs` (local, port 5194) | PASS 11 checks |
| `forge deploy -e development` | deployed 14.7.0 (`26-deploy.log`) |
| `node proof/26-site.mjs before` (demo site, before the deploy) | every action ok (`26-before-site/run.log`) |
| `node proof/26-site.mjs after --settle 60` (demo site, after the deploy) | every action ok (`26-after-site/run.log`) |
| `node e2e/census.mjs --site demo --compare` after both runs | SAME: 266 FAC requests, 0 labelled `office-map-sample` (`26-census-before.json`, `26-census-after.json`) |
| `factory/copy-lint.mjs` on this report | clean |

What the site runs did: loaded the sample office (25 requests), resolved one sample request in Harbour and approved its room note, shot the help center form (empty, Harbour with the note, Kitchen and Plumbing with the duplicate box), the Confluence guide, and the builder (open, traced from `mill-street.png` in 23 s on the after run, a traced room picked). Then Cancel in the builder (nothing saved, so the demo site is still on the sample office; "Reset to sample" was never needed), the note deleted, the 25 sample requests removed. Both runs, same hold as their load. The "Add me" click wasn't run on the site this time: it's unchanged code, and the local shot `portal-5-added` shows its restyled result.

**One honest gap:** two small fixes came after the site's after shots, from looking at them: the room note's header on the help center is one line now ("Facilities already know about this", it wrapped to two beside the Sample tag in `26-after-site/portal-2-room-note.png`), and the builder's room list puts the count under the floor's name (it cut "Ground floor" short in `26-after-site/builder-3-room-picked.png`). They're in the code and in `26-after-local/`. The gate's deploy puts them on the site; I didn't take the lock a third time for two lines of CSS.

## Notes for the lead

- **Tokens:** none needed changing. Everything uses lane 25's tokens as they are.
- **Left alone on purpose:** the old guide rules in `styles.css` and `forge.css` (`.macro`, `.macro-bar`, `.lede`, `.cols`, `.guide-top`, `.known-issues`, `.guide .guide-row…`, `.guide-floorbar`) no longer match anything, since the guide has its own classes now. I didn't delete them because lane 25 is editing those two files. They can go after 25 merges.
- **Not mine, but visible in the shots:** on the demo site the duplicate box and the guide show the status "To Do" for sample requests. The panel prints the status name Jira returns (`issue.fields.status.name` in `src/portal.js`), and that's what FAC's workflow on the demo site calls it. Not styling, so I left it.
- The Confluence guide's two lists show the same requests when there are no room notes yet ("Known issues" falls back to open requests by room). It reads as a repeat on a narrow page. A content call, so I left it.
- I ran `git status` once (read-only) before remembering the rule. Nothing was staged or committed.
