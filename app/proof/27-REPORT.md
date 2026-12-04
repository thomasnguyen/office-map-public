# 27-fable-review: Fable reviews the whole app, then fixes what it finds

Designer and critic: Claude Fable 5.2. No Astra. Dec 4, 2026.

The owner: "Do another Fable redesign and re-review. Use Fable, not Astra. Make it look cleaner, everywhere possible." They also felt a slight lag on floor switches.

Short answer: the lag was real and it was the motion, not the machine. A floor switch took 0.8 to 1.1 s to come to rest. It now takes 0.38 to 0.40 s on the local build and 0.33 to 0.38 s on the demo site, and it still moves on the first frame. Idle is still 0 frames. Seven smaller things that looked off are fixed too. Briefs 25 and 26 left the panels clean, so most of this pass is motion, clipping and three places where two surfaces disagreed.

## Floor switch, before and after

Click to settled, in ms. "Settled" is the last frame whose picture differs from the one before, measured by brief 24's harness (`e2e/perf.mjs`): real Chrome 158 on the Mac's GPU, 1440x900 at 2x, the sample office loaded.

| Switch | Local before | Local after | Demo site before | Demo site after |
|---|---|---|---|---|
| Level 1 to Level 2 | 799 | **381** | 763 | **326** |
| Level 2 to Both floors | 1115 | **381** | 1029 | **377** |
| Both floors to Level 1 | 1119 | **398** | 1013 | **379** |
| Level 1 to Level 2 (again) | 803 | 381 | | 328 |
| Level 2 to Level 1 | 848 | 381 | | 346 |
| Level 1 to Both floors | 1114 | 381 | | 378 |

- Local before is this lane's tree before I touched it (briefs 24, 25, 26 merged). Local after is the final build.
- Demo site before is brief 24's own site run (`24-site-after.json`), the build that was on the site until today. I did not re-measure it. Demo site after is the final build (`data-chrome="27.2"`), `27-site-after.json`.
- First changed frame after the press: 14 to 15 ms before and after (the next frame).
- Longest main-thread task in any of eight floor switches, after: 9.8 ms. Click a room: 10 ms.

As strips of frames, 0 to 1000 ms after each press:
- `factory/state/lanes/27-fable-review/app/proof/27-filmstrip-before.jpg`
- `factory/state/lanes/27-fable-review/app/proof/27-filmstrip-after.jpg`

In the "before" strip the picture is still changing at 700 ms. In the "after" strip the 400 ms frame and the 1000 ms frame are the same picture.

### Why it took a second

Three tails, each longer than the move it belonged to:

1. **The camera.** The app's own camera moves ran on the controls' spring. A spring never arrives, it creeps: with its 0.13 s time constant it was still moving 1.1 s after the click. That was the whole tail on Both floors.
2. **The pins.** A floor's pins waited 150 ms, started up to 216 ms apart, fell for 320 ms and settled for 130. The last one landed about 800 ms after the click. That was the tail on Level 1 to Level 2.
3. **Walls and pin sizes easing after the camera.** The walls nearest the camera fade to their sills, and pins keep a constant size on screen. Both followed the camera on slow exponential eases and were still fading 0.4 s after it stopped.

### What changed

| What | Before | After |
|---|---|---|
| Camera move the app makes (floor tab, room, a panel opening) | The controls' spring, creeping for about 1.1 s | A timed move: 380 ms, ease-out (a quarter of the way after 26 ms), lands exactly. Turns the short way round. A hand on the map cancels it |
| Old floor's walls sink | 130 ms | 110 ms |
| New floor waits for the old one | 80 ms | 40 ms |
| New floor's walls rise, room after room | 300 ms rise over a 190 ms sweep | 230 ms rise over a 100 ms sweep |
| Level 2 lifts for Both floors | 400 ms | 340 ms |
| Pins arriving with a floor | wait 150, 18 ms apart (12 steps), fall 2.4 m in 320 ms, settle 130 | wait 40, 10 ms apart (10 steps), fall 1.3 m in 170 ms, settle 60 |
| Walls opening as the camera comes round | time constant 143 ms | 50 ms |
| Pin size following the camera | time constant 71 ms | 50 ms |

Left alone on purpose:
- **The first stand-up when the page loads** still takes about 1.1 s. It happens once and it is the app's entrance.
- **A pin you just placed** still falls the full 320 ms. That is the moment the product is about.
- **Opening a repeat problem** (the pipe drawing itself, the count ticking up as pins land) keeps its timing. It is a reveal, not a switch.
- **Dragging and the wheel** are still the controls' own smoothing.

Every new piece of motion asks for frames with `stir()` or `wake()` (both call `invalidate()`) and stops asking when it lands. Idle, 28 s after the last input: **0 frames** locally (renderer CPU 1.1%) and **0 frames** on the demo site.

Constants are in `static/office-map/src/scene/motion.ts`: `CAM_MS`, `LIFT_MS`, `SINK_MS`, `WAIT_MS`, `RISE_MS`, `WAVE_MS`, `SWITCH_DROP_MS`, `SWITCH_SETTLE_MS`, `PIN_WAIT_MS`, `PIN_STEP_MS`. The timed camera move is `go()` in `CameraDirector` (`scene/Scene.tsx`).

## The review, ranked

Every surface, at the frame's size inside Jira (1040 x 684) and at a wide desktop size (1600 x 900), on the local stand-in; the queue page, help center form and guide on the demo site. I shot all 58 local surfaces before changing anything and read 15 of them at full size for the list below (the ones with the most on them: the sample list, room notes, repeat problems, Both floors, the chat, the dialogs, the help center, the guide, the builder). After the fixes I read the other surfaces on contact sheets and the site set.

| # | What looked off | Where | Fixed? |
|---|---|---|---|
| 1 | A floor switch takes 0.8 to 1.1 s to come to rest. Reads as lag | Queue page, guide, help center | **Fixed** (above) |
| 2 | Two sample counts that can disagree: the bar counted what Jira's search returned, the sample panel counted what the app made. Just after a load the search runs one behind ("24 sample" beside "25 sample requests") | Queue page bar | **Fixed.** The bar now reads the same record as the panel. `data-sample` on the tag still carries the search count for the tests |
| 3 | The "Level 1" tag cut in half by the map's left edge when a panel slides the model over | Queue page with the chat open, Jira's width | **Fixed.** A label cut by the map's edge steps away, like one under a panel |
| 4 | The ruler runs under the floor tabs and its "20 m" is cut by the bottom edge | Queue page on a wide window | **Fixed.** The ruler shows only where all of it is clear. The model keeps its size |
| 5 | The room's name sits on top of the pin you just placed | Help center form | **Fixed.** The label keeps clear of the pin being placed, as it already did of every other pin |
| 6 | "SAMPLE" in capitals here, "Sample" on the queue page | Help center duplicate box, guide | **Fixed.** One tag everywhere: sentence case, 11px |
| 7 | "Sample:" printed raw in two places where everywhere else it is a tag | The pin's hover label, the "Click where FAC-n is" banner | **Fixed.** A small Sample tag on the pin label; the banner drops the prefix (the row it belongs to carries the tag) |
| 8 | Traced room names cut short: "Meeting ro…", "Bathroo…", "Phone…", "Print…" | Room builder, traced plan | **Fixed.** A name goes to two lines, then a size down, and is cut only after that. All eleven traced rooms now read in full |
| 9 | The app is 684px tall whatever the window. On a 1080p window there is a white band under it | Queue page, wide | Not fixed. See below |
| 10 | With the chat and a room panel both open at Jira's width, the model gets a 390px slot between them | Queue page | Not fixed. Needs a rule for which panel yields |
| 11 | The picked room's link is underlined, the other nine are not; reads as a stray style | Guide, "Where things are" | Not fixed. Small |
| 12 | The tool chip (`find-matching-request GET`) is developer text in a facilities tool | Chat panel | Not fixed. It is there on purpose, to show the same actions as the Rovo agent. The owner's call |
| 13 | Sample requests show "To Do" on the demo site, not "Waiting for support" | Queue page, help center, on the site only | Not a style fault: the app prints the name FAC's workflow gives. Brief 26 said the same. Fixing it means renaming the status in Jira |
| 14 | The bar's data tag is cut with "…" | Local stand-in only ("· local stand-in" makes it too long). Fits on the site | Not fixed |
| 15 | The resolve dialog quotes the summary with its "Sample:" prefix | Queue page, resolving a sample request | Left. Nothing else in that dialog says the request is a sample |

Looked at and found clean: the request list and its rows, status lozenges, the room panel, room-note cards, the save-note dialog, the repeat-problems pill and list, Both floors on a stacked pair, the sample panel and its confirm, the empty, loading and error states, the guide's layout, the builder's bar, toolbar and room list, the upload dialog. I changed nothing there.

### 9, the fixed height

A Forge frame grows to fit its content and cannot see the window it is in, so "fill the window" is not one line of CSS. The safe version is a height taken from `screen.availHeight`, which is wrong whenever the browser is not maximised. I left it at 684px. On the 1440 x 900 window the video will be recorded in, the frame fills the page.

## The known items from the coordinator

- **Header "24 sample" against the panel's "25":** finding 2. The bar and the panel now read one number. On both site runs today the bar said "FAC requests from Jira · 25 sample" and the panel "25 sample requests in FAC".
- **Floor switches feel slow:** finding 1. 350 to 450 ms was the target; it is 381 to 398 locally and 326 to 379 on the site.
- **Lazy-load the room builder:** already true in the merged tree. `App.tsx` imports it with `lazy(() => import('./builder/Builder'))` inside a `Suspense`, asked for when the "Set up your office" button shows. In the build the builder is its own chunk (27.8 KB, 9.3 KB gzip, plus 11.3 KB of CSS), and plan tracing (12 KB) and the PDF reader (444 KB) are fetched only on upload. I changed nothing. The entry bundle was 1,376 KB (389 KB gzip) before this brief and is 1,378 KB (390 KB gzip) after.

## Before and after, side by side

Before on the left, after on the right. Local stand-in (invented data, for judging the look only), folder `factory/state/lanes/27-fable-review/app/proof/27-local-pairs/`:

| Surface | In Jira's frame | Wide |
|---|---|---|
| Queue (finding 4 at wide) | ![](27-local-pairs/01-queue-jira.jpg) | ![](27-local-pairs/01-queue-wide.jpg) |
| List with the sample office (2) | ![](27-local-pairs/05-sample-list-jira.jpg) | ![](27-local-pairs/05-sample-list-wide.jpg) |
| Room panel | ![](27-local-pairs/07-room-panel-jira.jpg) | ![](27-local-pairs/07-room-panel-wide.jpg) |
| Save a room note (7, the pin label) | ![](27-local-pairs/09-save-note-jira.jpg) | ![](27-local-pairs/09-save-note-wide.jpg) |
| Room notes | ![](27-local-pairs/10-room-note-jira.jpg) | ![](27-local-pairs/10-room-note-wide.jpg) |
| Both floors on a stacked pair | ![](27-local-pairs/12-both-floors-jira.jpg) | ![](27-local-pairs/12-both-floors-wide.jpg) |
| Placing a request (7, the banner) | ![](27-local-pairs/13-place-banner-jira.jpg) | ![](27-local-pairs/13-place-banner-wide.jpg) |
| Chat (3, the floor tag) | ![](27-local-pairs/15-chat-replies-jira.jpg) | ![](27-local-pairs/15-chat-replies-wide.jpg) |
| Chat with a room panel (10, not fixed) | ![](27-local-pairs/16-chat-room-jira.jpg) | ![](27-local-pairs/16-chat-room-wide.jpg) |

| Surface | Pair |
|---|---|
| Help center, a room and a kind (5) | ![](27-local-pairs/portal-2-room-and-kind.jpg) |
| Help center, duplicate box and room note (5, 6) | ![](27-local-pairs/portal-4-duplicate-and-note.jpg) |
| Guide | ![](27-local-pairs/guide-1.jpg) |
| Guide, a room picked | ![](27-local-pairs/guide-2-room-picked.jpg) |
| Builder, a room picked | ![](27-local-pairs/builder-4-room-picked.jpg) |
| Builder, traced draft (8) | ![](27-local-pairs/builder-7-traced.jpg) |
| Builder, a traced room picked (8) | ![](27-local-pairs/builder-8-traced-room-picked.jpg) |

Demo site, inside Jira, the sample office loaded for the run and removed in the same hold. Before is brief 25's site set (`25-site-after/`, the chrome that was live until today); after is the final build. Folder `factory/state/lanes/27-fable-review/app/proof/27-site-pairs/`:

| Surface | Before and after |
|---|---|
| The page in Jira, 1440 x 900 | ![](27-site-pairs/01-queue-in-jira.jpg) |
| Queue | ![](27-site-pairs/02-queue.jpg) |
| Room panel | ![](27-site-pairs/03-room-panel.jpg) |
| Repeat problems | ![](27-site-pairs/04-repeat-list.jpg) |
| Both floors | ![](27-site-pairs/05-both-floors.jpg) |
| Chat, empty | ![](27-site-pairs/06-chat-empty.jpg) |
| Chat, a reply | ![](27-site-pairs/07-chat-reply.jpg) |
| Show resolved | ![](27-site-pairs/08-show-resolved.jpg) |
| Placing a request | ![](27-site-pairs/09-place-banner.jpg) |
| Remove sample requests, asked | ![](27-site-pairs/10-sample-confirm.jpg) |
| The page in Jira, 1920 x 1080 | ![](27-site-pairs/11-wide-in-jira.jpg) |

After only, the final build on the real help center form and the real Confluence page: `27-site-after/12-help-center.png`, `27-site-after/13-guide.png`.

## Six things that behave differently, for the owner to judge

1. A floor switch is over in about 0.4 s. To slow it down, raise the constants named above; nothing else depends on them.
2. Clicking a room moves the camera in a timed 380 ms too, where it used to drift in for about a second.
3. Pins arriving with a floor fall a shorter way, faster. A pin you place yourself is unchanged.
4. The ruler and its "20 m" hide wherever they would be cut or covered: on a wide window, and on the help center form (where it used to sit a few pixels above the map's bottom edge).
5. A room label or floor tag that the map's edge would cut in half fades out instead.
6. On the help center form, the room's name moves aside when you drop the pin near it.

## Checks

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run build` | built |
| `npm test` | 118 pass, 0 fail |
| `forge lint` | No issues found |
| `node e2e/selftest.mjs` (the judge path on the local stand-in) | SELFTEST PASS, 8 screenshots, 0 failed steps |
| `node e2e/builder-local.mjs --base http://localhost:5195/` | PASS 30 checks |
| `node e2e/upload-local.mjs --base http://localhost:5195/` | PASS 11 checks |
| `forge deploy -e development` | 14.15.0, then 14.16.0 (`27-deploy.log`) |
| Site shots and numbers from the final build | `27-site-run.log`: `build: data-chrome=27.2` |
| Idle on the demo site, 28 s after the last input | 0 frames |
| Real requests untouched | `27-census.log`: 266 FAC requests, 0 missing, 0 extra, 0 labelled left, `SAME` |

Two holds of the environment lock: 09:06:36 to 09:11:46 and 09:14:03 to 09:18:53. Each loaded the sample office (25 requests) and removed it in the same hold. No room note was created.

## What went wrong, and what I don't know

- **Two deploys, not one.** My first fix for the ruler made it part of what the camera has to fit. On the site's wide shot and the help center form that shrank the model by about a quarter. I reworked it (the ruler hides, the model keeps its size), deployed again and re-shot and re-measured everything on the site. For about seven minutes (09:07 to 09:14) the development environment served the build with the smaller model. Every site shot and number in this report is from the second build.
- **The site's "before" numbers are brief 24's**, not a fresh run. The site's "before" pictures are brief 25's.
- **No reading from the owner's 120 Hz screen.** Headless Chrome ticks at 60 Hz. The moves are timed in milliseconds, so they take the same time at 120 Hz with twice the frames.
- **On the demo site the 2x scale did not reach the Forge frame** (the map was 1080 x 960 device pixels), the same as in brief 24.
- **A room click's click-to-settled time is not in the harness**, so I have no before and after number for the room click (the second item in the list of six above); only that its longest task is 10 ms.
- **I ran `builder-local.mjs` once with the address in the wrong place.** It tested the main checkout's preview on port 5191 and wrote its shots to a stray folder inside `app/`, which I deleted. The result in the table is the second run, against this lane's preview.
- **The fps probe still wakes on every screen refresh at rest** (`useFpsProbe` in `App.tsx`). It draws nothing and renderer CPU is 1.1%, and the judge-path test waits for its number, so I left it.
- **The raw 2x local shots** (about 130 MB) are not kept. `node proof/25-local.mjs` and `node proof/26-local.mjs` make them again; `node proof/25-pairs.mjs` tiles them.
- I went over the 75 minutes.

## Files

- Changed: `static/office-map/src/scene/motion.ts` (the timings, `easeOut`, `ruler`), `scene/Scene.tsx` (the timed camera move, labels cut by the map's edge, the ruler check), `scene/Pins.tsx` (the short fall, the Sample tag on the pin label), `scene/FloorModel.tsx` (wall fade rate, the label keeps clear of the draft pin), `scene/Ground.tsx` (the ruler hides where it does not fit), `App.tsx` (one sample count, `data-chrome="27.2"`), `ui/Queue.tsx` (the banner), `builder/Builder.tsx` and `builder/builder.css` (room names on two lines), `forge.css` (the Sample tag), `styles.css` (`.pin-sample`), `e2e/drive.mjs` (`PERF_ONLY`), `docs/feature-map.md`.
- New: `proof/27-filmstrip.mjs`, and the proof listed above.
