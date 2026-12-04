# Brief 36: one click to try it, and a tour inside the app

Dec 4, 2026. Designer lane. Demo site (development environment), Facilities space FAC.

## What a judge sees now

One row under the app's bar does all of it. It never covers the map, and it stays put while panels open and close.

1. **Nothing chosen, you're an admin, no sample office:** one primary button, **Try it with sample data**, with two
   lines on what it does ("Sets Office Map to Facilities and adds 25 made-up requests, labelled Sample. Remove them
   any time.") and one quiet link, **Choose a request type instead** (the old prompt, now with **Back**).
   The list's own "Load sample office" steps down from primary while the start shows, so the page has one filled button.
2. **The click:** the space is chosen with the request type the sample office itself would pick (`deskPlan`:
   maintenance first, only a form it can fill), then the sample office loads. The five steps are already laid out,
   greyed, with the load's progress under them, so the wait shows what's coming.
3. **The tour** (and whenever the sample office is loaded, until hidden): five steps in reading order. Each does
   what it names, ticks, and puts one line under the row. The next step is the one raised chip.
   Step 3's line says when Harbour has no approved note and offers **Resolve FAC-n** on its open sample request
   (never a real one). Step 4 opens the help center's report form in a new tab. Step 5 opens the chat with
   "What keeps breaking in the office?" sent.
4. **Hide tour** is remembered; **Take the tour** in the app's bar brings it back, ticks kept.

Someone who isn't an admin sees nothing new. A space that already has the sample office keeps the old prompt.

Design choices, briefly: the brief asked for a small checklist panel. I made it a row, not a floating panel,
because in Jira's 1040px frame every corner of the map is taken at some step (repeat problems top left, room panel
and chat on the right, floor tabs bottom left, Jira's Rovo button bottom right), and the prototype's DESIGN.md puts
its tour caption "in its own row under the app, never over the map". Ticks are blue: green stays room memory.

## Done when

| Line | Result | Proof |
|---|---|---|
| From no space chosen, one click loads the sample office and the tour appears | **PASS**, twice on the demo site | `36-site/01-start.png`, `03-loading.png`, `04-tour-ready.png`; `36-site/01-drive.log`: `WROTE try: one click chose space FAC (request type 44, "Report a maintenance issue") and loaded the sample office (… · 25 sample); the tour is showing` |
| All five tour steps work | **PASS** | `36-site/05` to `10` (drive chain), `36-judge-path-tour/04` to `09` (the final build), `36-judge-path-tour/summary.json` |
| FAC setting restored | **PASS**: `Office Map uses Facilities · Change (space FAC, request type 44)` at the end of every run | `36-site/12-as-found.png`, `36-judge-path-tour/11-tour-site-as-found.png`, last line of both logs |
| Real data untouched | **SAME**: 266 FAC requests before and after, 0 labelled `office-map-sample` | `36-census.log`, `36-census-before.json`, `36-census-after.json` |
| The gate passes | Local parts pass: typecheck, build, `forge lint` (no issues), 144 unit tests, copy lint clean. I did not run the gate's own site checks (the default judge path, the help-center panel) | `36-checks.log` |
| The Devpost "How to test it" is three lines | **DONE** after main was synced: three numbered lines plus the guide link. The same short start, with two screenshots, is at the top of `docs/judges.md`; the full guide stays below as reference, with one line each in parts 3, 4 and 5 so it still matches the screen. Guide page rebuilt: `docs/legal/judges/index.html: 39 blocks, 12 screenshots` | `docs/devpost/story.md`, `docs/judges.md`, `docs/legal/judges/`, `docs/img/judges-try-it.png`, `docs/img/judges-tour.png` |

## The runs on the demo site

- **Drive chain** (build 36.1), about 2 minutes for the whole chain: `space:clear`, `try`, `tour:1` to `tour:5`, `tour:hide`,
  `tour:show`, `sample:remove`, `space`. All `ok`. Shots in `36-site/`.
- **`judge-path.mjs --tour`, run 1** (build 36.2): **FAILED at step 3**, kept in `36-judge-path-tour-run1-search-lag/`.
  Jira's search hadn't listed the newest sample request yet (Harbour's open one), so the line had nothing to offer.
  The run still removed its sample office and put the setting back.
  Fix: while the list shows fewer sample requests than the app made, the page reads again every 4 s for up to a
  minute, without re-dropping the pins already on the map (`useCatchUp`, `loadRequests(true, true)`).
- **`judge-path.mjs --tour`, run 2** (build 36.3, what's deployed now): **PASS**, 11 shots, 0 failed steps,
  0 console errors from the app. `36-judge-path-tour/`, `36-judge-path-tour.log`.

Two things differ between the drive shots and the final build: step 4's line now says to scroll to the map, and
step 5 pulls the map back to the whole floor. `36-judge-path-tour/` shows both.

## Off the site

`36-local/` (17 checks on the local stand-in, `36-local.mjs`): the start, the manual path and Back, the load, each
step, hide surviving a reload, reopen from the bar, and someone who isn't an admin seeing nothing. Not proof of the
real site.

## What changed

- `static/office-map/src/ui/Tour.tsx`, `tourState.ts`, `tour.css`, `data/tour.ts`: the row, its state, its look, its plain parts.
- `ui/SpacePicker.tsx`: the prompt steps aside for the start; "Choose a request type instead" and Back.
- `ui/AgentChat.tsx`, `agent/chat.ts`: the chat can be opened with a question from outside. Also fixed the local
  preview's chat, which answered "Cannot read properties of null" since brief 34 (stand-in only, never on a site).
- `store.ts`: `loadRequests` takes a quiet flag.
- `e2e/drive.mjs`: `try`, `tour:<1-5>[@file]`, `tour:hide`, `tour:show`; the `space` actions know the start.
- `e2e/tour-path.mjs` and `judge-path.mjs --tour`.
- `test/tour.test.mjs` (5 tests), one more in `test/drive-actions.test.mjs`.
- `docs/feature-map.md`: the new section and the drive rows.

## Still unknown, or not done

- **Production doesn't have this yet.** I deployed to development only, as the rules say. The install link in the
  story and the guide is the production app, so until someone deploys this to production a judge who follows the new
  three steps won't find "Try it with sample data". Deploy production before the rebuilt guide page is published.
- **The guide's two new screenshots are from the demo site**, not the fresh site the others came from. The page says so.
- **Other docs still give the old first steps** ("Use this space for Office Map", "Load sample office"): `README.md`,
  `FOR-REVIEWERS.md` and `docs/pitch/one-pager.md`. Both buttons still exist, so they aren't wrong,
  but they aren't the short way. Outside this brief; not touched.
- **"Remembered per person" is per browser.** It's `localStorage` in the app's frame, as the brief allows. A judge on a
  second browser sees the tour again.
- **Only run on the demo site**, where FAC has 21 open real requests. On an empty space the start shows next to
  "Facilities has no requests yet"; I checked that only on the local stand-in (`36-local/01-start.png`).
- **Step 3 on a fresh sample office has no room note to read**, only the offer to make one. The click through
  Resolve and Approve is the existing flow (brief 07); the tour doesn't do it for you.
- **The load still takes most of a minute.** The row says so while it runs.
- Shots are headless Chromium. Nobody has clicked it in a real browser yet.

## What a human must still do

Deploy this to production before publishing the rebuilt guide page (see above). Worth one real click-through in Chrome before the video.
