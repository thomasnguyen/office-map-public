# Office Map feature map

How to reach each shipped feature on the real site quickly, and how to check it worked. Agents read this before they reproduce or fix anything. Every command here was run on the demo site on Dec 3, 2026 (proof: `app/proof/14-REPORT.md`).

`drive.mjs` runs named actions left to right in one browser session, with the owner's saved login:

```
node app/e2e/drive.mjs [--site demo|dev] [--project FAC] [--headed] [--timeout ms] <action> ...
```

| Action | Writes? | What it does |
|---|---|---|
| `queue` | no | Opens the JSM queue page, waits for the 3D office and the fps counter |
| `list` | no | Prints each queue row: key, pin state, where, sample or real, place button |
| `floor:<1\|2\|both>` | no | Clicks a floor tab (on the queue page, or on the portal panel, which has no `both`) |
| `place:<KEY>@<roomId>` | **yes** | "Place on map" on KEY, clicks the middle of the room, waits for the save |
| `place:sample@<roomId>` | **yes** | The same, on the first sample request that says "Place on map" |
| `office:open` | no | Queue page: opens "Set up your office" (the room builder). Nothing is saved until Save |
| `office:setup` | **yes** | Draws the test office in the builder (one floor, 16 m x 10 m, 5 rooms, 4 doors, "Sample: Office Map test office") and saves it as the site's plan. Refuses if a plan is already saved |
| `office:reset` | **yes** | "Reset to sample" in the builder: deletes the saved plan, every map shows the sample office again |
| `office:upload:<file>@<w>` | no | Builder: "Upload a floor plan" with a picture (a name in `app/test/fixtures/plans/` or a path) and the building's width; waits for the traced draft (up to 220 s). Saves nothing. With `TRACE_OUT=<dir>` it writes the draft for `plan-trace-eval.mjs --provider site` |
| `office:fix` | no | Builder: renames the first traced room the office didn't have to "Training room", a quiet room |
| `office:save` | **yes** | Builder: Save office (says yes if it lists requests in removed rooms). Always `office:reset` after |
| `office:cancel` | no | Builder: Cancel, nothing saved |
| `sample:load` | **yes** | "Load sample office": 25 requests, "Sample:" summaries, label `office-map-sample` |
| `sample:remove` | **yes** | "Remove sample requests", confirms; deletes only the app's sample requests |
| `portal` | no | Opens the FAC help center's "Report a maintenance issue" form and waits for the map panel |
| `room:<roomId>` | no | Clicks a room on the map: opens the room panel on the queue page, drops the pin on the portal panel |
| `note:make` | **yes** | Resolves the open sample request in Harbour (sample requests only), approves the drafted room note |
| `note:remove` | **yes** | Deletes the note this session's `note:make` saved, by id. Also runs by itself if the chain fails |
| `guide` | no | Opens the Confluence office guide page (`app/proof/10-page-url.txt`) and waits for the macro |
| `repeat` / `repeat:<n>` | no | Queue page: opens "Repeat problems"; with n, picks the nth one (a stacked pair opens Both floors) |
| `cue:land:<roomId>` / `cue:tour:<a>,<b>,<c>` | no | Queue page: plays an agent cue on the map (brief 44) the way the agent's chat does. `cue:land:l2-bath` lands the room's newest open request again (add `:<KEY>` for one request, `:once` for no glass view, `:repeat` to force it). The page only: nothing is written anywhere |
| `agent:beat:<dir>` / `agent:hold` | **yes** | Lane 46. `agent:beat`: the whole agent beat on the open queue page (raise the Sample sink request, the land, the note, "What's going on upstairs?" and its tour), checks the chat's repeat-problem count equals the pipe's, deletes the request by key; shots `beat-*.png` pass snap:'s email check. `agent:hold`: raise and land, keep the request until the chain ends, then delete it; `held` in a later `cue:` stands for its key (`cue:land:l2-bath:held:once`) |
| `kind:<category>` | no | Picks a category chip and waits for the duplicate check |
| `addme` | **yes** | After `kind:`: clicks "Add me to FAC-n" on the duplicate (sample requests only), checks the participant with the REST API |
| `automation` | no | Opens FAC's Automation list, finds "Office Map agent: note on new requests", prints draft / enabled / disabled |
| `shot:<file.png>` | no | 1440x900 screenshot |
| `perf:<file.json>` | no | Queue page: measures the map and writes the numbers (frames drawn at rest, floor-switch and room-click stalls, orbit fps, click to settled, hidden tab). Run with `--chrome --dpr 2`: real Chrome on the Mac's GPU, as a Retina screen draws it. About 2 minutes; `PERF_ONLY=rested,settle` in the environment measures just those parts in about 1 minute |
| `space` | no | Queue page: prints the service space picker's state: the prompt "Use this space for Office Map", or "Office Map uses <Space> · Change" (admins of the space only) |
| `space:change` | no | Clicks "Change": the prompt opens again, nothing saved |
| `space:choose[:<type>]` | **yes** (app setting) | Picks the request type (by name; default the prompt's pick) and clicks "Use this space for Office Map", for the page's space |
| `space:clear` | **yes** (app setting) | Back to nothing chosen (an e2e hook), so the prompt shows again. Choose FAC again after |
| `try` | **yes** (app setting, 25 sample requests) | The one-click start (brief 36): clicks "Try it with sample data", which chooses this space with the best request type and loads the sample office; waits for the tour. Needs nothing chosen and no sample office (`space:clear`, `sample:remove` first) |
| `tour:<1-5>` | no | Clicks a step of "Take the tour" and waits for what it opens: both floors, the stacked pair, Harbour's panel, the help center form in a new tab (`tour:4@<file.png>` shoots that tab), the chat's answer |
| `tour:hide` / `tour:show` | no | "Hide tour", and "Take the tour" in the app's bar |
| `home` | no | Opens Apps › Office Map (brief 38) and prints its state and the service spaces it lists |
| `home:open:<KEY>` | no | On that page, clicks "Open Office Map" on a space; lands on its queue page |
| `home:create` | **yes, a Jira space** | Clicks "Create a Facilities space for me" and waits for the new space's queue page with "Try it with sample data". Refused on the demo and dev sites: it needs `--url` |
| `wait:<ms>` | no | Waits |
| `nav` | no | Presses `[`: folds (or unfolds) Jira's own sidebar so the app gets the width. Jira remembers it, so press it again before you finish |
| `top` | no | Scrolls the page so the Office Map frame sits near the top (help center form) |

The write actions print `WROTE ...` with what changed. The portal form is never sent. On a failure, it prints `FAIL` and saves a screenshot of the page to `$TMPDIR/drive-fail-<action>.png`.

Room ids of the sample office (`app/shared/plan.js`, shown until a company saves its own plan): Level 1 `l1-kitchen`, `l1-hall` (Stairs), `l1-reception`, `l1-open`, `l1-harbour`, `l1-summit`, `l1-booths`, `l1-bath`, `l1-it`. Level 2 `l2-lounge`, `l2-hall`, `l2-library`, `l2-open`, `l2-board`, `l2-print`, `l2-bath`, `l2-wellness`.
Categories: `hvac` (Heating & cooling), `plumbing`, `electrical`, `cleaning`, `av` (AV & screens), `furniture`, `other`.

## Gotchas that apply everywhere

- **Cross-origin Forge iframes.** The app runs in a Forge Custom UI iframe on another origin. Never select through Jira's DOM into it. Find the frame by what's in it: loop over `page.frames()` and take the first one with `[data-source="jira"], [data-source="sample"]` (queue page) or `[data-testid="portal-panel"][data-show="yes"]` (portal). The iframes load late; poll every 500 ms.
- **Map clicks.** The map is WebGL, so there's nothing to click by selector. Set `window.__officeMapE2E = true` with `context.addInitScript` before the page loads. The frame then has `window.__officeMapScreenPoint(roomId, fx, fz)`, which returns the CSS pixel of a point in a room. Click the canvas there. A pin or label can sit on the first point, so `drive.mjs` tries four points per room.
- **Shots as a person's browser draws them.** `drive.mjs --gpu` runs headless Chromium on the Mac's GPU (Metal). The scene then draws at full quality (1.5x to 2x, contact shading, SMAA) and the counter reads 60 fps, which is headless Chromium's limit. Keep the browser at 1x: at 2x it paints the Forge frame at half size. A deploy takes about two minutes to reach the site, so wait before shooting or you get the build before.
- **Headless WebGL.** Launch Chromium with `--enable-unsafe-swiftshader --use-angle=swiftshader`. Expect about 20 fps headless. That's the software renderer, not the app, and the scene drops its extras there on its own (`softwareRenderer` in `scene/Scene.tsx`).
- **Demo versus dev site.** Use `--site demo` (`demoSite` in `factory/config.local.json`, Facilities project FAC). The dev site's JSM isn't usable yet. Both point at the development environment's app id. `drive.mjs` defaults to demo.
- **Other lanes deploy to the same development environment.** What you see is whatever the last lane deployed. If a selector here stops matching, check `forge deploy` history before blaming your change.
- **Login.** `factory/state/auth.json` holds the owner's session. Never print or copy it. If a run lands on `id.atlassian.com`, the session expired. A human runs `node app/e2e/save-session.mjs --site demo` again.
- **Real data is sacred.** Only write to requests you created and labelled. Check with `node app/e2e/census.mjs --site demo --out <after.json> --compare <before.json>` (read-only), which should print `SAME`.
- **The request list steps aside inside Jira.** The app's frame is about 1040px wide there. While a room panel, "Repeat problems", the both-floors view or the agent's chat is open, the list collapses to its chevron and `.queue li` rows are not in the DOM. Click `.queue .queue-head` to bring it back (`drive.mjs` does this before `list`, `place`, `sample:` and `note:make`), or close the panel.
- **Selectors.** Use roles and accessible names, our `data-testid` / `data-*` attributes, and `.queue li[data-key]`. Never hashed classes or DOM position. Jira's own classes change without notice.

## Queue page and floor switcher

**Purpose:** the facilities team's queue as a 3D office, with a pin per open request and a list of requests beside it.

**How a user gets there:** Jira, the Facilities space, Queues, **Office Map** (the queue's app page). URL: `https://<demoSite>/jira/servicedesk/projects/FAC/queues/apps/<appId>/<envId>`. `queuePageUrl()` in `app/e2e/lib.mjs` builds it.

**Drive:**
```
node app/e2e/drive.mjs --site demo queue floor:both shot:/tmp/both.png floor:2 shot:/tmp/l2.png
```
You should see `ok queue page: FAC requests from Jira`. In the shot: "Open requests" with a count, rows with Waiting for support / In progress lozenges (JSM's own names), and the office with "Level 1", "Level 2", "Both floors" tabs at the bottom left of the map.

**Selectors (inside the app frame):**
- Data tag: `[data-testid="data-source"]`, with `data-source="jira|sample|loading"`, `data-count`, `data-sample`.
- Floor tabs: `getByRole('tab', { name: 'Level 1' | 'Level 2' | 'Both floors', exact: true })`. The selected one has `aria-selected="true"`.
- Rows: `.queue li[data-key="FAC-123"]`, with `data-pin="none|saving|placed"`. Where: `.where`. Summary: `.summary`. Sample tag: `.sample-tag`.
- Render loop is running: `window.__officeMapFps` is a number (it fills in after 2 s).

**Preconditions:** saved login; the app installed on the site. Open FAC requests to show (the demo has about 21).

**Evidence:** `app/proof/14-drive/queue-both.png`, `app/proof/14-drive/queue-level-2.png`.

**Gotchas:** wait about 0.6 s after a tab click for the floor animation (a switch is over in about 0.4 s since brief 27). The list is open requests only, until "Show resolved" (beside the floor tabs) is ticked.

**The app's bar and the keys (briefs 11 and 25):** the bar at the top of the frame has the app icon, the data tag (`[data-testid="data-source"]`, same attributes as before; the "Office Map" name is read out but not drawn, because Jira prints the page's name right above the frame) and the kinds of request with their icons (`.kind-key`, hidden under 940px). The floor bar at the bottom left is one surface: the floor tabs, "Show resolved", then the floor colour key (`.floorbar .heat-key`: Room shading 1, 2, 3+ open; it steps out in the both-floors view of a repeat problem and on a map narrower than 540px). There's no fps chip: the number is still in `window.__officeMapFps` and the console. A row's first line is the kind's icon, the key, the Sample tag (`.sample-tag`), a mail icon for email (`.via`, "Email" read out) and the status; "Place on map" is at the end of the row's last line (`button.place`, same names). `.app[data-chrome]` says which build of the chrome is on the site (`25.3` after brief 25, `27.2` after brief 27).

**Every surface of the queue page, before and after (brief 25):** `node app/proof/25-local.mjs <outDir> [--sizes jira,wide] [--only 05,11]` shoots 21 surfaces on the local stand-in (the preview on port 5193), setting loading and error states straight on the store. `node app/proof/25-site.mjs <outDir> [--expect <data-chrome>]` shoots the same panels on the demo site, read-only (take the lock; load the sample office first for the repeat-problem shots). `node app/proof/25-pairs.mjs <before> <after> <out>` puts two sets side by side.

**A floor switch as a strip of frames (brief 27):** `node app/proof/27-filmstrip.mjs <built dir | url> <out.jpg> [label]` clicks Level 2, Both floors and Level 1 on the local stand-in and tiles the picture at 0 to 1000 ms after each press. The timings live in `scene/motion.ts` (`CAM_MS`, `LIFT_MS`, `RISE_MS`, `WAVE_MS`, `SWITCH_DROP_MS`).

## Apps › Office Map: the way in, and "Create a Facilities space for me" (brief 38)

**Purpose:** Office Map is a page in a service space's queue, so a site with no service space had no way in. This page, in Jira's Apps menu, lists the site's service spaces with a way into each, and makes one when there are none.

**How a user gets there:** Jira's sidebar, **Apps › Office Map** (`jira:globalPage`, key `office-map-home`). URL: `https://<site>/jira/apps/<appId>/<envId>` (`homeUrl()` in `app/e2e/drive.mjs` builds it from the queue page's).
- **A Jira admin, service spaces exist:** the list (the space Office Map uses first, marked "Office Map uses this space", then by name), each with **Open Office Map**, which goes to that space's Queues › Office Map. Under it, quiet, **Create a Facilities space for me**.
- **A Jira admin, no service space:** one filled button, **Create a Facilities space for me**, and what it makes: "A Jira Service Management space called Facilities, from Atlassian's Facilities template. You can rename or delete it later." It then says "Facilities (FAC) is ready" and goes to the new space's queue page, where **Try it with sample data** is the next click.
- **Anyone else:** "A Jira admin sets Office Map up. Once they have, it's in your service space under Queues › Office Map." No list, no buttons.

**How the create works (`app/src/home.js`):** the resolver `createFacilitiesSpace` checks the caller has Administer Jira (`GET /rest/api/3/mypermissions?permissions=ADMINISTER`), picks the first free key of FAC, FACS, FAC2 to FAC9 (`/rest/api/3/projectvalidate/key`), takes "Facilities" or the name Jira offers when that's taken (`/projectvalidate/validProjectName`), and calls `POST /rest/api/3/project` as the caller with `projectTypeKey: service_desk`, `projectTemplateKey: com.atlassian.servicedesk:simplified-facilities-service-desk`, the caller as lead and the description "Created by Office Map from Atlassian's Facilities template." The page sends nothing. This is what the scope `manage:jira-configuration` is for; nothing else uses it. A refusal shows Jira's own words and "To make one by hand: Spaces › +, then the Facilities template."

**On the new space's queue page:** the one-click start shows when nothing is chosen, and now also on an empty space while Office Map is set to another one (its line then reads "Moves Office Map from Workplace to Facilities and adds 25 made-up requests…"; "Choose a request type instead" opens the switch prompt, with Cancel). A space with requests of its own keeps the quiet "Change" in the bar.

**Drive:**
```
node app/e2e/drive.mjs --site demo --gpu home shot:/tmp/apps.png home:open:FAC shot:/tmp/fac.png      # reads only
node app/e2e/drive.mjs --url <queue page of a site where a new space is allowed> --project WOR home home:create shot:/tmp/landed.png   # MAKES A SPACE
```
You should see `ok home: Apps › Office Map, list; 11 service spaces: Facilities (FAC) [Office Map uses this space], …; "Create a Facilities space for me" offered` and `ok home:open:FAC: landed on /jira/servicedesk/projects/FAC/queues/apps/…/…: Facilities requests from Jira`. Read-only as a test: `node app/e2e/judge-path.mjs --site demo --home --out <dir>`.

**Local, no site:** `npx vite --config static/office-map/vite.config.ts --port 5238 --strictPort` in `app/`, then `node app/proof/38-local.mjs <outDir>` (20 checks: no space and the create, the list, a failed create, someone who isn't an admin, the start on a new empty space). The preview's page is `?home`, `?home=empty`, `&viewer`, `&fail`.

**Selectors (inside the app frame):** `[data-testid="office-map-home"]` with `data-state="loading|none|list|viewer|error"`, `data-spaces`, `data-chosen`, `data-create="idle|busy|made|failed"`; rows `.home-spaces li[data-space="<KEY>"][data-chosen="yes|no"]`, each with the button "Open Office Map"; `[data-testid="home-create"]`; `[data-testid="home-status"]`, `[data-testid="home-error"]`, `[data-testid="home-viewer"]`, `[data-testid="home-found"]` (the bar's count). Code: `ui/Home.tsx`, `ui/home.css`, `data/home.ts`, `src/home.js`; tests `test/home.test.mjs`.

**Preconditions:** the list and the create are for Jira admins. The create needs the site's install to have accepted `manage:jira-configuration` (a new scope: `forge install --upgrade`, and on production the admin sees the updated permissions).

**Evidence:** `app/proof/38-REPORT.md`, `app/proof/38-site/` (the list on the demo site), `app/proof/38-site-fresh/` (the real create on the fresh site), `app/proof/38-local/`.

**Gotchas:**
- Never run `home:create` on the demo site. `drive.mjs` refuses before it opens a page.
- Jira prints the page's name above the frame, so the app's bar shows the count of service spaces, not the name.
- A project in Jira's trash still holds its key and name, so a second create can come out as FACS / "Facilities 2".
- **The create takes Jira about 20 seconds, and the browser's call can end first.** On the fresh site the invoke failed with "Failed to fetch" about 8 s after the click while the resolver finished (and logged the new space) about 18 s after it. So when the call ends with anything but one of our own refusals (`createRefused` in `data/home.ts`), the page keeps saying "Jira is building the space" and reads the list every 3 s for up to 75 s until a new space shows (`newSpace`), then goes on as usual. `?home=empty&slow` on the local preview plays this.
- **Room notes belong to rooms, not spaces.** A second space's sample office on the same site used to put a second identical "Sample note" on Harbour; the load now skips the note when the room already has an approved sample one (`seedNote` in `data/sample.ts`). Removing the first space's sample office then takes the shared note with it.
- **Jira answers `validProjectName` with the bare name, not JSON** (`Facilities 1`). Read it as text. And a refusal reaches the page with the bridge's own words in front ("There was an error invoking the function - …"): `refusalText` in `data/home.ts` finds ours anywhere in the message.
- `room:<roomId>` on the queue page now prints the room's notes with their ids, for `note:remove:<id>@<room>`.

## One-click start and the tour (brief 36)

**Purpose:** a judge installs, opens the queue page, clicks once, and the app shows them around. One row under the app's bar does it all, and never covers the map.

**How a user gets there:** queue page of a service space, as an admin, with nothing chosen and no sample office: the row shows one primary button, **Try it with sample data**, and the quiet **Choose a request type instead** (the old prompt, with **Back**). The click chooses this space with the request type the sample office itself would pick (`deskPlan` in `data/sample.ts`: maintenance first, and only a form it can fill) and loads the sample office; the five steps are laid out while it loads. Then, and whenever the sample office is loaded: **Take the tour**, five steps that each do what they name, tick, and say in one line what you're looking at:

1. **See both floors**: the Both floors tab.
2. **Find the repeat problem**: the Level 2 Bathrooms and the bathrooms below (the stacked pair, with its hedged hint).
3. **Read a room note**: Harbour's panel on Level 1, with the room note the sample office seeds (brief 37, below). With no approved note the line says so and offers **Resolve FAC-n** on Harbour's open sample request (never a real one).
4. **Report from the help center**: the chosen space's report form in a new tab (`/servicedesk/customer/portal/<desk>/create/<type>`); the line says to scroll to the map, click the Kitchen, pick Plumbing.
5. **Ask Office Map**: opens the chat with "What keeps breaking in the office?" sent. The chat opens at the start of the answer, the question at the top of its list.

**While it loads (brief 37):** the line reads "… Up to a minute. Meanwhile, try See both floors." and that step is the raised one; its tick is kept when the tour starts.

**The sample room note (brief 37):** the load ends by saving one approved note on Harbour, "Sample note: Harbour shares an air zone with Summit, …" (`SAMPLE_NOTE` in `data/sample.ts`), from the resolved sample request "Harbour too cold, people in jackets", author "Sam W. (sample)". The note card shows the Sample tag in its header and leads with the fix. Its id and room are in the load's batch (`notes: [{ id, roomId }]`, checked in `src/sampleStorage.js`), and **Remove sample requests** deletes the notes a batch lists and no others; the receipt ends "The sample room note went with them." A note that can't be deleted stays listed, so the next Remove tries again. No note is seeded when that request didn't reach a Done status.

**Hide tour** is remembered in the browser (`localStorage` `office-map.tour.v1` in the app's frame: hidden, and the ticked steps); **Take the tour** in the app's bar brings it back while the sample office is loaded. Someone who isn't an admin never sees the start; a space that already has the sample office keeps the old prompt.

**Drive (writes: the app's setting and the sample office; put both back):**
```
node app/e2e/drive.mjs --site demo --gpu queue space:clear shot:/tmp/start.png try tour:1 tour:2 shot:/tmp/pair.png tour:3 tour:4@/tmp/help-center.png tour:5 shot:/tmp/ask.png tour:hide tour:show sample:remove space
```
You should see `WROTE try: one click chose space FAC (request type 44, "Report a maintenance issue") and loaded the sample office (Facilities requests from Jira · 25 sample); the tour is showing`, a `tour:<n>: "…" ticked` line per step, and at the end `space: link: "Office Map uses Facilities · Change" (space FAC, request type 44)`. If `try` chose another request type, finish with `space:choose:Report a maintenance issue`.

**The whole walk as a test:** `node app/e2e/judge-path.mjs --site demo --tour --out <dir>` (`e2e/tour-path.mjs`). It refuses unless the page's space is chosen and no sample office is loaded, clears the setting, clicks through, then removes the sample office it loaded and puts the setting back as it found it, pass or fail. **Local, no site:** `npx vite --config static/office-map/vite.config.ts --port 5236 --strictPort` in `app/`, then `node app/proof/36-local.mjs <outDir> --url http://localhost:5236` (26 checks on the stand-in, including someone who isn't an admin).

**Selectors (inside the app frame):** the start `[data-testid="tour-start"]` with `data-phase="idle|failed"` (its error is `.tour-error`); the tour `[data-testid="tour"]` with `data-phase="loading|ready"`, `data-done="1,2,3"` and `data-last`; steps `[data-tour-step="<n>"]` with `data-done="yes|no"` and `data-next`; the line `[data-testid="tour-line"]`; the offer `[data-testid="tour-resolve"]`; the bar's button `[data-testid="tour-open"]`. The chat panel has `data-busy="yes|no"`. `.app[data-chrome]` is `37.1`. Chat messages carry `data-mid`. Code: `ui/Tour.tsx`, `ui/tourState.ts`, `ui/tour.css`, `data/tour.ts` (the plain parts, `test/tour.test.mjs`).

**Evidence:** `app/proof/37-REPORT.md`, `app/proof/37-site/`, `app/proof/37-judge-path-tour/`, `app/proof/37-local/`; brief 36: `app/proof/36-REPORT.md`, `app/proof/36-site/` (the drive chain), `app/proof/36-judge-path-tour/` (the walk on the final build), `app/proof/36-local/`.

**Gotchas:**
- With the one-click start showing, `space:choose` clicks "Choose a request type instead" first; `space` prints `start: "…"`.
- Just after a load Jira's search can list the newest sample request late (the first site run had 24 of 25, and step 3 had nothing to offer). While the list is short of the app's own count the page reads again every 4 s for up to a minute, quietly (`useCatchUp` in `ui/Tour.tsx`; `loadRequests(true, true)` keeps the pins that are already there). Step 2 does the same if no repeat problem is on the map yet.
- Step 4 opens a tab with `router.open`; in a test, wait for it with `context.waitForEvent('page')`, scroll down, and look for the panel's frame.
- The tour's ticks are per browser, so a fresh Playwright context starts at none. `try` starts a fresh tour (nothing ticked, shown even if it was hidden before).

## Public preview, no install (brief 39)

**Purpose:** a trailer for someone without a site: the queue page on sample data, as a static page anyone can open. It never passes for the real app: a bar on top of every view says "Preview with sample data. The real Office Map runs inside Jira Service Management, on your requests.", with **Install it on your site** (the install link, read from `docs/judges.md` at build time) and **Setup guide**.

**How a user gets there:** https://officemap-1pt.pages.dev/preview/ (the built folder `docs/legal/preview/`, published with the rest of `docs/legal`). The tour is there on arrival, nothing ticked; a reload starts the visit over.

**Build:** `npm run build:preview` in `app/` (`vite build --mode preview`). It is the same page on its stand-in for Jira (`STAND_IN` in `src/forge.ts`, a fake Jira in the tab), with the sample office loaded before the first paint (`src/preview/boot.ts`) and `@forge/bridge` swapped for a stub (`src/preview/noBridge.ts`). `PREVIEW` in `src/preview.ts` is false in the Forge build, in vite dev and in the tests. Build it again after any change to the queue page, or the preview goes stale.

**What only works in Jira, and what the preview does instead:**
- Resolve, Place on map, Load and Remove sample requests, room notes, the room builder: work on the sample in the tab. The Resolve dialog says "In the real app this goes on the Jira request as a comment, …".
- The tour's step 4 opens `?portal` in a new tab: the help center panel under a heading that says whose form it sits in. "Add me" answers "In the real app you're now a request participant on FAC-142 … nobody was added."
- The chat answers from the sample requests. Anything that writes (raise a request, add me, save to Confluence) answers "In the real app this …" and its card reads "Not in the preview". Rovo: the header says "In the real app, also a Rovo agent".
- Upload a floor plan: recorded tracings of the test plans, as in vite dev.

**Drive (no site, no login):** serve `docs/legal` with any static server, then the usual actions with `--url`:
```
python3 -m http.server 5239 --bind 127.0.0.1 --directory docs/legal &
node app/e2e/drive.mjs --url http://127.0.0.1:5239/preview/ queue tour:1 tour:2 tour:3 tour:5 list shot:/tmp/preview.png
```
**The whole check:** `node app/proof/39-preview.mjs [outDir] [--gpu]` serves the built folder itself and walks it at 1440x900 and 390x844: the bar on every view, the five steps, the Jira-only actions, no console errors, no request outside `/preview/`, then reads the built files for an email address, a site name, a token or the owner's private values (from `factory/config.local.json`, never printed).

**Selectors:** the bar `[data-testid="preview-bar"]` (`.pvbar-install`, `.pvbar-guide`); the help center tab's heading `[data-testid="preview-form-head"]`; `html.is-preview`. The data tag reads "25 sample requests · preview".

**Evidence:** `app/proof/39-REPORT.md`, `app/proof/39-shots/`.

**Gotchas:** the preview keeps nothing between visits (no sessionStorage, the plan and the tour's ticks are cleared on arrival), so never use it to check that something is remembered. On a phone the bar's "Office Map uses Facilities · Change" and "Set up your office" are hidden.

## Repeat problems and the both-floors view (brief 11)

**Purpose:** rooms with 3 or more requests of one kind in 90 days. Picking one that has the same kind of problem in the room directly above or below opens Both floors on the pair, with the count. The copy says what's worth checking, never a cause.

**How a user gets there:** queue page, the **N repeat problems** pill at the top left of the map (a list on pages 1280px or wider), then a row. "All repeat problems" goes back.

**Drive:**
```
node app/e2e/drive.mjs --site demo queue sample:load repeat shot:/tmp/repeat.png repeat:1 shot:/tmp/pair.png sample:remove
```
You should see `ok repeat: 3 listed: L2 Bathrooms; L1 Harbour; L1 Kitchen` and `ok repeat:1: L2 Bathrooms (both floors, the stacked pair)`.

**Selectors:** `[data-testid="repeat-problems"]` with `data-state="pill|open|focused"` and `data-count`; rows `.insight[data-insight="<roomId>:<category>"]`; the count on the map `.pipe-count`.

**Preconditions:** the real demo requests have no repeat problem, so the pill only shows with the sample office loaded (always `sample:remove` after).

**Evidence:** `app/proof/11-shots/2-repeat-problems.png`, `app/proof/11-shots/3-both-floors-stacked-pair.png`.

**Gotchas:** a row without a stacked pair opens its room panel and ticks "Show resolved" instead. With a room panel open the list steps back to the pill. Since brief 25 it also steps back while the agent's chat is open on a map narrower than 1500px.

## Room panel on the queue page

**Drive:** `node app/e2e/drive.mjs --site demo queue room:l1-harbour shot:/tmp/room.png` (read-only). Selector: `[data-testid="room-panel"][data-room="l1-harbour"]`. Evidence: `app/proof/11-shots/4-room-panel.png`.

## Local preview shots (no deploy)

`npm run dev` in `app/`, then `node app/e2e/local-shot.mjs <outDir> queue=#1040x684 room=@l1-harbour#1040x684 xray=+repeat+insight#1040x684 portal=portal@l1-kitchen#1000x900 guide=guide#1100x900`. It runs on the invented sample office in the browser, so it's for design work only, never proof of the real site. 1040x684 is the size of the app's frame in Jira at a 1440px window.

## The other surfaces' fixed shot set (brief 26)

**Local, no deploy:** `npx vite --config static/office-map/vite.config.ts --port 5194 --strictPort` in `app/`, then `node app/proof/26-local.mjs <outDir> [--only portal,guide,builder]`: sixteen shots of the help center panel (empty, a room and a kind, the hedged line, the duplicate box with a room note, added), the Confluence guide (wide, a room picked, a fixed-width page) and the room builder (empty, a confirm, the sample office, a room picked, doors, the upload dialog, a traced draft, a traced room picked), at 2x.

**Demo site (writes: loads the sample office and saves one room note, removes both before it ends):** take the environment lock, then `node app/proof/26-site.mjs <round> [--settle <seconds>]` writes `app/proof/26-<round>-site/` and `run.log`. `node app/proof/26-pairs.mjs` tiles the before and after rounds side by side.

## The 3D scene's fixed shot set (brief 22)

**Purpose:** the same six views of the model every time, for judging the scene: Level 1, Level 2, both floors, the stacked pair, a selected request, the help-center map.

**Drive (writes: loads the sample office if none is loaded, removes it only if this run loaded it):**
```
node app/proof/22-shots.mjs <round-name> [--expect <data-model>] [--keep-sample] [--skip-portal]
```
It writes `app/proof/22-<round-name>/`: `full-*.png` (1440x900), `map-*.png` (the same shots cropped to the Office Map frame) and `run.log` with the fps of each view. Take the environment lock first. `--expect` waits until the site serves the build whose scene carries that mark: `.scene-wrap[data-model]` (`MODEL` in `scene/Scene.tsx`; bump it when you want a round to prove it shot the new build).

**Local, no deploy:** `node app/proof/22-local.mjs <outDir> [--only level1,level2,both,pipe,selected,portal] [--uncapped]` runs its own vite server and shoots the same views on the invented sample office at 1040x684, 2x. `22-film.mjs` films the load and a floor switch and tiles frame strips. `22-sw-fps.mjs <app dir>` reads the fps on the software renderer.

**Gotchas:** after "Load sample office" Jira's search can take minutes to return the new requests, so the list (and the pins) lag the load. Judge a load by the sample panel's own `data-sample-count`, not by the list's `data-sample`. The walls nearest the camera fade above their sill, so a shot taken while the camera is still moving can catch a wall half open: wait 1.5 s after a camera move.

## Drawing on demand, and measuring it (brief 24)

**Purpose:** the map draws a frame only when something moves. At rest it draws nothing, so the GPU and the fan are quiet; nothing is drawn while the tab is hidden or the map is scrolled out of sight.

**How it works (`app/static/office-map/src/scene/motion.ts`, bottom):** the canvas is `frameloop="demand"`. Anything still moving calls `stir()` inside its `useFrame`. Anything that changes from outside the frame loop (the store, the pointer, a texture arriving) calls `wake(ms)`. Motion that never ends (the repeat rooms' slow pulse, the draft pin) calls `ambient(fps)` and rests 20 s after the last pointer or key event. A shadow caster that moved calls `cast()`; the shadow map is redrawn only on those frames. `Pacer` in `Scene.tsx` owns the rest: the hidden-tab and off-screen stop, the shader warm-up, the time-step clamp.

**If you add something that moves:** call `stir()` from its `useFrame` until it lands (snap it onto its target when it is within a hair, or it never lands). If it casts a shadow, call `cast()` while it moves. If it starts from a click handler or an effect and not from the store, call `wake()`. Without these it will not move at all: nothing draws by itself any more.

**Measure:**
```
cd app && npm run build
node e2e/perf.mjs --dist static/office-map/build --out /tmp/perf.json --shots /tmp/perf-shots   # local stand-in, sample office loaded
node e2e/perf.mjs --dist static/office-map/build --only switch,room,insight                    # just the click stalls
node e2e/perf.mjs --dist static/office-map/build --uncapped --only orbit                       # frame cost with vsync off
node e2e/drive.mjs --site demo --chrome --dpr 2 queue sample:load perf:/tmp/site.json sample:remove   # the real site (writes: the sample office)
node proof/24-diff.mjs <before shots> <after shots> <out dir>                                  # pixel diff and side-by-sides
```
The script counts frames itself (it wraps the WebGL draw calls and `requestAnimationFrame` before the page loads), so it reads any build the same way. `--only` takes `load,idle,rested,switch,room,insight,hover,settle,orbit,hidden`.

**Evidence:** `app/proof/24-REPORT.md`, `app/proof/24-local-*.json`, `app/proof/24-site-*.json`, `app/proof/24-shots/`.

**Gotchas:** other lanes use the same GPU, so one run can be 20% off the next: compare builds back to back, and repeat. With vsync off (`--uncapped`) the "longest task" numbers mean nothing (the main thread never rests); read only the frame rates there. Headless Chrome draws at 60 Hz; the owner's screen is 120 Hz, so the "before" idle number is twice as bad for a person as the script shows.

## Place on map

**Purpose:** give a request without a location a spot on the map. It saves to the issue property `officeMap.location` (`{ roomId, x, z }`), which also feeds the JQL field `officeMapRoom`.

**How a user gets there:** queue page, a row reading "No location yet", **Place on map**. A banner says "Click where FAC-123 is". Click the floor. Rows with a room but no exact spot say **Pin the exact spot** instead.

**Drive (writes):**
```
node app/e2e/drive.mjs --site demo list                      # find a key with "Place on map"
node app/e2e/drive.mjs --site demo place:FAC-399@l1-kitchen wait:1200 shot:/tmp/placed.png
```
Prints `WROTE FAC-399 officeMap.location: "No location yet" -> "Level 1 · Kitchen"` and the REST call that undoes it. It switches to the room's floor first.

**Selectors:** the row's `button.place` (accessible name "Place on map" or "Pin the exact spot"), the banner `getByRole('status').filter({ hasText: 'Click where FAC-123 is' })`, then `data-pin` goes `saving`, then `placed`.

**Preconditions:** the request is open and has no spot (or only a room). **Only place requests you created**: load the sample office first and use a sample key (the sample has one without a spot), then `sample:remove`.

**Evidence:** `app/proof/14-drive/placed-FAC-399.png` (a sample request, since deleted). The judge path's reload check: `node app/e2e/judge-path.mjs --site demo --out <dir>`.

**Gotchas:** placing on a real request changes real data. Don't, unless a human asks. The click goes through 3D picking, so a label in the way can eat it; `drive.mjs` retries nearby points.

## Load and remove the sample office

**Purpose:** a fresh site has an empty map. "Load sample office" adds 25 made-up FAC requests with spots, so a judge sees it working. "Remove sample requests" deletes them again, after asking.

**How a user gets there:** queue page, bottom of the list: **Load sample office**. Once loaded: **Remove sample requests**, then a confirm dialog, **Delete 25 sample requests**.

**Drive (writes):**
```
node app/e2e/drive.mjs --site demo sample:load list shot:/tmp/loaded.png
node app/e2e/drive.mjs --site demo sample:remove shot:/tmp/removed.png
```
Load prints `WROTE sample:load: Added 25 sample requests to FAC. 11 moved to a Done status through FAC's workflow.` Remove prints `Deleted 25 sample requests. Other FAC requests weren't touched.`

**Selectors:** panel `[data-testid="sample-office"]` with `data-sample-count` and `data-busy` (`idle` when done). Buttons by role and name: "Load sample office", "Remove sample requests". Confirm: `getByRole('alertdialog')`, button `/^Delete \d+ sample requests?$/`. Messages: `.sample-msg span`, errors `.sample-msg.is-error`.

**Preconditions:** saved login with permission to create and delete FAC issues. `sample:load` refuses if a sample is already loaded.

**Evidence:** `app/proof/14-drive/sample-loaded.png`, `app/proof/14-drive/sample-removed.png`, `app/proof/14-census.log` (back to 266 FAC requests, 0 labelled).

**Real help-center requests (lane 21):** in a service desk project the sample requests go through `POST /rest/servicedeskapi/request` with the best-fitting request type ("Report a maintenance issue" on the demo site), then get the mark, spot and label, and their reporter is cleared (`notifyUsers=false`) so the loading admin gets "Add me" in the help center, like a colleague would. The queue shows the made-up reporter from the sample mark. A project that isn't a service desk falls back to the old bulk create. Proof chain:

```
node app/e2e/drive.mjs --site demo queue sample:load portal room:l1-kitchen kind:plumbing shot:/tmp/addme.png addme shot:/tmp/added.png queue sample:remove
```

Evidence: `app/proof/21-portal-addme.png`, `app/proof/21-portal-added.png`, `app/proof/21-REPORT.md`.

**Fresh site (brief 33):** Jira's Facilities template makes "Report a maintenance issue" require a select ("What type of maintenance issue is it?"), a location text field and the priority. `deskPlan` now fills those (`fillField`: the select's "Minor repair" or first option, the room as "Level 1 · Kitchen", priority Medium) instead of skipping the type. Before, it fell back to "Manage maintenance issue", a Case (Intake, Assessment, no path to Done), so 11 samples stayed open and the room panel's Resolve failed. That workflow is To Do › Start › In Progress › Resolved › Done, which `moveTo` walks. A fresh site can have no resolutions at all: the Done transition then marks Resolution required with nothing to pick, and Jira takes it without one, so `transitionFields` sends none (brief 34; it was why the room panel's Resolve failed there too). The chat's `create-request` fills a required text field only when its name asks where (`PLACE_NAME`); anything else means a plain issue. drive: `note:make --keep-note` keeps the note after a clean run (demo sites), `note:remove:<id>@<room>` deletes it later. Its **Raise request** card lists what it fills under "Also sets" (`raisePreview`, `[data-testid="agent-confirm-detail"]`). The helpers live in `shared/requestForm.js`; the agent's `create-request` fills the chosen request type's form the same way. Proof: `app/proof/33-REPORT.md`. Drive a production site with `--url <its queue page> --project <KEY>`: the saved login signs in to a new site on the page's first load, and drive's REST calls now use the browser's live cookies.

**Gotchas:** loading takes up to a minute (25 creates plus workflow transitions). Always run `sample:remove` in the same session of work, and run the census after. The full load-and-check: `judge-path.mjs --site demo --sample-office`.

## Help-center report panel and "Add me"

**Purpose:** on the FAC help center's raise-request form, the person reporting clicks where the problem is and picks what kind it is. If an open request for the same room and kind exists, the panel shows it and offers "Add me", which makes them a request participant instead of filing a duplicate.

**How a user gets there:** `https://<demoSite>/servicedesk/customer/portal/5`, the **Report a maintenance issue** tile (request type 44 on the demo), scroll down to "Where is it?".

**Drive:**
```
node app/e2e/drive.mjs --site demo portal shot:/tmp/p.png room:l1-kitchen kind:plumbing shot:/tmp/p2.png
```
You should see `ok portal: "Report a maintenance issue" form on help center 5, map panel showing`, `ok room: Level 1 · Kitchen`, `ok kind: Plumbing; duplicate check: <KEY or none shown>`. The shot shows the map with the Kitchen outlined, a pin, "Level 1 · Kitchen" under it, and the Plumbing chip selected.

**Selectors (inside the panel frame):** `[data-testid="portal-panel"]` with `data-show="yes|no|loading"`, `data-check="done"`, `data-dup="<KEY>"`, `data-join="joined"`. Spot: `[data-testid="portal-where"]` with `data-room`. Kind: `getByRole('radio', { name: 'Plumbing' })`. Duplicate: `[data-testid="portal-dup"]`. Add me: `getByRole('button', { name: 'Add me to FAC-123' })`, then `[data-testid="portal-joined"]`. Floor tabs: Level 1 and Level 2 only.

**Layout (brief 26):** the panel reads as two more fields of JSM's form ("Where is it?", "What kind of problem?"). The map, the picked spot and the floor tabs are one frame (`.portal-frame`); `[data-testid="portal-where"]` is in its foot, with "Clear". A room note for the clicked room sits beside the map (`[data-testid="portal-room-note"]`, the card's header says "Facilities already know about this"). A sample request in the duplicate box carries the Sample tag instead of the "Sample:" prefix.

**Preconditions:** the duplicate box only shows if there's an open request in that room and kind. The demo usually has none, so `drive.mjs` shows "none shown". `drive.mjs` deliberately has no "Add me" or send action: both write to real requests. To prove them, run `node app/e2e/judge-path.mjs --site demo --portal --out <dir>`. It creates a labelled duplicate, clicks Add me, sends, checks, and deletes everything it made.

**Evidence:** `app/proof/14-drive/portal.png`, `app/proof/14-drive/portal-kitchen-plumbing.png`. Add me: `app/proof/06-judge-path-portal/`.

**Gotchas:**
- The cookie banner: click "Only necessary" (`drive.mjs` does, if it's there).
- Go through the help center tile, not straight to `/create/<id>`, and scroll down. The panel's iframe didn't appear in 90 s when the script went straight to the form and didn't scroll.
- The JSM form's own dropdowns ("What type of issue is it?", "Where is the maintenance issue located?") are react-select comboboxes. Their placeholder sits over the input, so focus and press ArrowDown, wait for an option that isn't "Loading..." or "No options", then press Enter. See `fillRequiredSelects` in `app/e2e/portal-path.mjs`. `drive.mjs` doesn't fill them, because it never sends.
- Typing a summary brings up "Suggested articles", which moves everything below it. Wait about 3 s before clicking further down.
- The map doesn't show on other help centers (IT Operations shows an empty panel, `data-show="no"`).

## Room notes (brief 07)

Notes live in Forge KVS under `notes:<roomId>` as `{ id, roomId, text, author, fromKey, createdAt, approved, category }`. Only `approved: true` notes show outside the queue page. Resolvers in `app/src/notes.js`.

**How a user gets there:** queue page, click a room, pick an open request, **Resolve**, say what fixed it, then **Approve and save** (or Save draft, then Approve on the card). The room gets a green line and a green note mark on its label.

**Drive (writes, sample requests only):**
```
node app/e2e/drive.mjs --site demo queue sample:load note:make shot:/tmp/note.png guide shot:/tmp/guide.png note:remove sample:remove
```
`note:make` prints `WROTE note:make: resolved FAC-123 and approved room note <id> on l1-harbour`. It only ever resolves a request with the Sample tag. The fix text it types starts with "Sample:".

**Selectors:** `[data-testid="room-panel"][data-room]`, `[data-testid="room-note"][data-note][data-approved="yes|no"]`, `.card[data-key] .resolve-btn`, `[data-testid="resolve-dialog"][data-step="resolve|note"]`, buttons "Resolve", "Save draft", "Approve and save", "Approve", "Delete".

**Evidence:** `app/proof/11-shots/4-room-panel-with-note.png`; the full path with the help center check is `judge-path.mjs --site demo --notes` (`app/proof/07-notes-run/`).

**Gotchas:** with a room panel open, "Repeat problems" stays a pill; `repeat` closes the panel first. Run `note:remove` before `sample:remove`. If a chain stops early, `drive.mjs` deletes its own note before it exits and says so.

## Confluence macro (brief 10)

**Purpose:** the office guide on a Confluence page: the live map (read-only), Known issues (approved room notes; with none, open requests by room) and what's not working right now.

**Drive:** `node app/e2e/drive.mjs --site demo guide shot:/tmp/guide.png` (read-only). It opens the test page "Sample: Office guide (Office Map test)" whose URL is in `app/proof/10-page-url.txt`; `node app/e2e/confluence-guide.mjs` makes that page if it's missing.

**Selectors (inside the macro frame):** `[data-testid="office-guide"]` (with `data-view="1|2|all"`), `[data-testid="known-issues"]` (room notes are `.rnote` inside it), `[data-testid="data-source"]` (in the caption under the map since brief 26), the same floor tabs. Its styles are in `ui/guide.css` (`g-` classes).

**Evidence:** `app/proof/11-shots/5-confluence-guide.png`.

**Gotchas:** the macro reads its requests through Jira, so the app has to be installed in Jira on the site too. A page has no project: it reads the service space an admin chose (brief 31), and FAC only when nothing is chosen.

## Room builder: "Set up your office" (brief 19)

**Purpose:** a company draws its own building, so the map is their office, not the sample. The plan is Forge KVS `office:plan` = `{ building, planW, planD, floors: [{id, name}], rooms, openings }` (+ `savedAt`). With nothing saved, every map shows the sample office.

**How a user gets there:** queue page, **Set up your office** at the right of the app's bar (Jira admins and project admins only; admins and the project's agents may save, checked in `src/officePlan.js` with `GET /rest/api/3/mypermissions`). Name the building, set width and depth (6 to 80 m), one or two floors and their names. **Rooms** tool: drag on empty grid to draw (snaps to 0.5 m), drag a room to move it, drag its edge handles to resize, Delete removes the picked one. Pick a room to name it and choose its kind. **Doors** tool: click a wall to add a door, click a door to remove it. **Start from the sample office** copies the sample in to edit. **Save office**; **Reset to sample** (only when a plan is saved) deletes it.

**Drive (writes):**
```
node app/e2e/drive.mjs --site demo office:setup shot:/tmp/own.png portal room:l1-meeting-room guide shot:/tmp/guide.png queue sample:load place:sample@l1-meeting-room sample:remove office:reset
```
You should see `WROTE office:setup: saved "Sample: Office Map test office" (5 rooms, 4 doors: l1-kitchen, l1-open-office, l1-meeting-room, l1-reception, l1-bathrooms)` and at the end `WROTE office:reset: ... the sample office (17 rooms)`. Always end with `office:reset`; a failed chain resets by itself if it saved.

**Local, no site:** `npm run dev` in `app/`, then `node app/e2e/builder-local.mjs <outDir>` (30 checks), or any drive chain with `--url "http://localhost:5191/?standin" --width 1040`. Outside Forge the plan lives in localStorage; `?viewer` hides the button.

**Selectors (inside the app frame):** the app root `.app[data-office="sample|saved"][data-office-rooms]`; the button `[data-testid="setup-office"]`; the builder `[data-testid="office-builder"]` with `data-floor`, `data-rooms`, `data-doors`, `data-dirty`, `data-busy`; the grid `svg[data-testid="builder-grid"]` with `data-px-per-m`, `data-origin-x`, `data-origin-y` (plan metres to pixels: origin + metres x px-per-m, from the svg's top-left); rooms `[data-room-id]`, edge handles `[data-edge="x0|x1|z0|z1"]`; the picked room's fields `[data-testid="builder-room"][data-room]` (labels "Name", "Kind of room"); width and depth by label "Width in metres" / "Depth in metres"; confirms `[data-testid="builder-confirm"][data-kind="save|reset|sample|blank"]`; the preview `[data-testid="builder-preview"]`.

**Evidence:** `app/proof/19-REPORT.md`, `app/proof/19-site/` (demo run, Dec 4), `app/proof/19-local/`. The look since brief 26: `app/proof/26-REPORT.md` (the hint `.b-hint` is under the grid; the ways to start over are text buttons, `.b-quiet`; the room list shows each room's area).

**Gotchas:**
- Room ids follow the name until the room is first saved, then never change. A drawn room called "Kitchen" is `l1-kitchen`, the same id as the sample's Kitchen, so requests placed there stay placed.
- A request in a room the saved plan doesn't have shows "No location yet"; one whose spot is outside its moved room goes to the room's middle ("Pin the exact spot"). Nothing is written to Jira. The builder lists the requests before a save that removes their rooms.
- A one-floor office has no floor tabs. `floor:1` passes without clicking; `floor:2` fails. With named floors, `floor:` clicks the tab by position.
- The preview is the app's scene, remounted 350 ms after the last edit. The scene's camera is tuned for 20 m x 12 m; very large footprints need it to back off (`planScale()` in `data/office.ts`).
- For brief 20: `loadDraftPlan(plan)` in `builder/state.ts` opens the builder on a traced plan, unsaved.

## Upload a floor plan (brief 20)

**Purpose:** an admin uploads a drawing of one floor (PNG, JPEG, one-page PDF) and gets the rooms traced into the builder as a draft: names where the plan has labels, a guessed kind, doors on shared walls. "Traced automatically, check every room before saving." The picture shows faintly under the grid. Nothing is saved until Save office.

**How a user gets there:** queue page, **Set up your office**, **Upload a floor plan**. Choose a file, type the building's width (depth optional: empty follows the drawing), **Trace rooms**. With two floors, "This plan is" picks which floor's rooms it replaces.

**How it works:** `startPlanTrace` (admins and agents only) queues the picture (shrunk under Forge's 100 KB queue limit) on `office-map-plan-trace`; the consumer `plan-trace` (180 s) calls the `officemap-ai-proxy` Worker (Llama 4 Scout on Workers AI, guided JSON, one repair try), cleans up with `shared/planTrace.js`, and leaves the rooms in KVS `trace:<id>`; the page polls `planTraceStatus`. `AI_PROXY_URL` / `AI_PROXY_TOKEN` are Forge variables, backend only. Outside Forge (vite dev) recorded tracings of the test plans stand in, and the dialog says so.

**Drive (writes the plan, then resets it):**
```
node app/e2e/drive.mjs --site demo queue office:open office:upload:mill-street.png@30 shot:/tmp/traced.png office:fix office:save shot:/tmp/3d.png office:reset
```
You should see `office:upload: 11 rooms, … traced from mill-street.png in ~15s (unsaved draft): Reception, Meeting room 1, …`. Read-only try: `… office:open office:upload:harbourside-level-1.png@20 shot:/tmp/t.png office:cancel`.

**Local, no site:** `npx vite --config static/office-map/vite.config.ts --port 5291` in `app/`, then `node app/e2e/upload-local.mjs <outDir>` (11 checks). Eval: `node app/e2e/plan-trace-eval.mjs --provider mock|claude|site` (`e2e/plan-fixtures.mjs` redraws the test plans and their truth).

**Selectors:** button `[data-testid="upload-plan"]`; dialog `[data-testid="builder-upload"]` with `data-step="pick|reading|tracing|error"`; file input `[data-testid="upload-file"]`; thumbnail `[data-testid="upload-thumb"]`; labels "Building width in metres", "Building depth in metres"; button "Trace rooms"; errors `.b-upload-status.is-error`; the draft's note `[data-testid="builder-traced"]` with `data-rooms`, `data-doors`, `data-preview`; the picture `[data-testid="builder-underlay"]`; checkbox "Show the floor plan". With `__officeMapE2E`, `window.__officeMapDraft()` returns the draft.

**Evidence:** `app/proof/20-REPORT.md`, `app/proof/20-site/`, `app/proof/20-eval/`, `app/proof/20-local/`.

**Gotchas:**
- Scout gets names and rough positions (mean IoU 0.5 to 0.7 on the test plans), guesses depth too deep when it's left empty, and often leaves out doors. Type the depth when you know it.
- A traced room whose id the office already has (Reception is `l1-reception`) keeps it; others are fresh (ids follow names until saved).
- The upload replaces the chosen floor's rooms in the draft. Cancel puts back what was there.
- Adding the proxy's egress made 13.0.0 a major version: deploys need `--approve MAJOR_VERSION_RULE` once, then `forge install --upgrade`.

## Rovo agent (brief 08)

One agent, "Office Map agent" (`rovo:agent` key `office-map-agent`), with eleven `action` modules (ten until brief 43). All of them are in `app/src/rovo.js` and run as the person asking. The in-app chat panel on the queue page calls the same code through the `agentAsk` / `agentRun` resolvers.

| Action | Verb | What it does |
|---|---|---|
| `get-repeat-problems` | GET | Rooms with 3+ requests of one kind in 90 days, stacked rooms, a hedged "worth checking" line |
| `get-open-requests` | GET | Open requests in a room, on a floor or across the office |
| `find-matching-request` | GET | An open request of the same kind in the room, plus the room's approved note |
| `get-room-notes` | GET | Approved room notes only |
| `draft-room-note` / `draft-contractor-brief` | GET | Drafts only, nothing saved |
| `create-request` | CREATE | Raises a request pinned to the room centre. A summary starting "Sample:" also gets the `office-map-sample` label |
| `add-participant` | UPDATE | Adds the caller only. Tries the servicedesk API first, then the "Request participants" field (needed for issues created outside the help center, which includes sample requests) |
| `save-room-note` | CREATE | Always saved as a draft (`approved: false`). Facilities approve it on the queue page |
| `save-confluence-page` | CREATE | v2 pages API, into a space named like Workplace/Facilities, else the first non-personal space |
| `place-on-map` | UPDATE | Brief 43: pins a request with no spot to the room its words (or the `room` input) name. Same code as the create trigger, below |

**Rovo chat (demo site only):** Jira › "Ask Rovo" (top bar) › "Change agent" › type "Office Map" in "Search agents" › "Office Map agent". If the panel is already open, clicking "Ask Rovo" again closes it.
**Chat panel:** queue page › "Ask Office Map" (top right of the map). It also shows "Open in Rovo" where `rovo.isEnabled()` is true.

**Prove it:** `node app/e2e/judge-path.mjs --site demo --rovo --out <dir>` loads the sample office, asks the chat panel both judge questions, clicks "Add me" and raises one Sample: request (then deletes it by key), asks the same two questions in Rovo chat, and removes the sample office. Rovo alone, read-only: `node app/e2e/rovo-path.mjs --out <dir>`.

**Evidence:** `app/proof/08-judge-path-rovo/`, `app/proof/08-REPORT.md`.

**Gotchas:**
- With no sample office loaded, the demo's FAC has no pinned repeat problems, so both answers come back as "nothing" (true, but empty).
- Forge function keys max out at 23 characters and can't reuse an action's key, so the functions are `fn-<action>` (two are shortened).
- Adding the Confluence scopes made a major version: deploy with `--approve MAJOR_VERSION_RULE`, then `forge install --upgrade`.

## The agent places new requests by itself (brief 43)

An employee writes "the sink upstairs is leaking again" in the help center without touching the map. A few seconds later the request is pinned to Level 2 Bathrooms, `officeMap.location` = `{ roomId, x, z, placedBy: "agent", reason }`, at the room's centre.

- **Words to room:** `matchRoom(text, plan)` in `app/shared/matchRoom.js` (plain JS, so the page can reuse it). Works on the SAVED plan (room builder or sample office): room names (0.9), words for kinds like loo/restroom/kitchenette (0.7), fixtures like sink/fridge (0.5), and floor words (upstairs = top floor, downstairs/ground floor = bottom, "level 2", "L1", "second floor", a floor's own name). Two candidates left (same name on two floors, no floor word) → null. No pin is better than the wrong pin.
- **Pin:** `placeOnMap` in `app/src/placeOnMap.js`. Never overwrites a spot (checks twice, right before the write). Skips the sample office's own requests (`officeMap.sample`).
- **Trigger:** the existing `avi:jira:created:issue` handler (`copySpot`, `app/src/portal.js`) looks for the help center panel's spot for ~3 s (3 tries, 1.5 s apart; was 5 × 2 s), then, in a Facilities project only (the chosen space, else FAC or a key/name with "facilit"), calls `placeOnMap` as the app.
- **Internal note:** if the room now has a repeat problem (`shared/insights.js`: 3+ of one kind in 90 days, plus stacked rooms), one internal comment (`sd.public.comment` internal), hedged: "7th plumbing request in Level 2 Bathrooms in 90 days. 2 more in Level 1 Bathrooms directly below. The bathrooms below may share this pipe, so they may be one problem. (Office Map agent)". No match → no pin and no comment.
- **Result for the scene (lane 45):** `{ placed, key, roomId, floor, repeat, reason, confidence, comment, cue: { kind: 'land', key, roomId, floor, repeat } }`. The trigger logs it; the Rovo action returns it.
- **Rovo:** action `place-on-map` (UPDATE; `issueKey`, optional `room`), starter "What's going on upstairs?" (the chat panel answers it with the floor's open requests and repeat problems), and the prompt now says never to turn "may be" into "is".

**Drive:** `node app/e2e/drive.mjs --site demo agent:place` raises the Sample request (REST, no page), waits for the pin, prints the seconds and the note, deletes it by key. Load the sample office first for the note.
**Prove it:** `node app/e2e/judge-path.mjs --site demo --agent-places --out <dir>` (same steps, as a judge-path step), or `node app/e2e/agent-places-path.mjs --site demo --out <dir>`. Rovo: `node app/e2e/rovo-path.mjs --out <dir> --ask "What keeps breaking?"`.
**Evidence:** `app/proof/43-REPORT.md`, `app/proof/43-run/`, `app/proof/43-judge-path/`.

**Gotchas:**
- The time is mostly the trigger waiting for the help center panel's spot (~3 s) plus Forge's event delay. Measured 6.9 s and 8.3 s on the demo site.
- The test request goes in through `POST /rest/servicedeskapi/request` (what the help center form sends, minus the map panel), not by clicking the portal UI.

## The map shows what the agent did (brief 44)

**Purpose:** when the agent places a request, the 3D office makes it a moment; when it answers about rooms, the camera visits them.

**The contract** (`store.ts`, lanes 43 and 45 call it; the scene plays the cue and clears it):

```ts
export type AgentCue =
  | { kind: 'land'; key: string; roomId: string; floor: FloorId; repeat: boolean }
  | { kind: 'tour'; stops: string[] }
agentCue: AgentCue | null
playAgentCue(cue: AgentCue): void   // the scene clears it when done
```

**Land:** the map goes to the room's floor, the camera flies in 900 ms to a few metres round the spot, a blue plumb line comes down on it with a survey mark on the floor, the pin falls along it, one ring spreads, and the label "FAC-n · Placed by Office Map agent" sits over the pin for about 2.6 s. The ticket with `key` should already be in the store (its pin is the one that drops); with no such ticket the mark lands in the middle of the room. With `repeat`, the office then turns to glass for 3 s (Both floors, the pipe with a bead of light, the count) and settles back to the room; the label returns for a last second. The glass view needs a real pair: a repeat problem "Repeat problems" lists across two floors, or at least one request of the same kind in the room above or below within 90 days. With none there the cue is the landing alone. The whole cue is about 4.4 s, or 8.3 s with the glass view.

**Calling it:** add the request to the store first (`addTicket`, or a quiet `loadRequests`), then `playAgentCue`, and change nothing else after it: selecting the request, a room or a floor counts as somebody taking over and stops the cue. A request that reaches the store up to a second after the cue is still picked up, and the line comes down on its own spot.

**Tour:** each stop (a room id) for 1.5 s, close in, with a violet frame round the room, or 2.6 s on the glass view when the room is half of a stacked repeat problem; then the floor, the panel and the camera go back to exactly where they were. A line along the top of the map says "Office Map agent is showing Level 1 Harbour · 1 of 3".

**Taking over:** a drag or the wheel on the map, a floor tab, a room or a repeat problem stops the cue where it is. **Reduced motion:** no flight and no fall; the camera cuts to the room with the pin and the label already there, and the glass view and the tour's stops are cuts.

**Dev hook (the preview and vite, never inside Jira):** `?cue=land:<roomId>[:<KEY>][:repeat|:once]` and `?cue=tour:<a>,<b>,<c>` play 2.4 s after the requests are in, e.g. https://officemap-1pt.pages.dev/preview/?cue=land:l2-bath once the preview is rebuilt.

**drive:** `node app/e2e/drive.mjs --gpu --url http://localhost:5191/ queue wait:2500 loop:/tmp/land@7600#om-queue-stage cue:land:l2-bath beat:7600` films it frame by frame; `--reduced-motion` opens the page as a browser set to reduce motion.

**Selectors:** the label `[data-testid="om-agent-placed"]` (in the map's label layer; `visibility: hidden` until it shows), the tour's line `[data-testid="om-agent-tour"]`. Script hook: `window.__officeMapCue('land:l2-bath')` when `__officeMapE2E` was set before load.

**Code:** `scene/AgentCue.tsx` (the player, the landing, the tour's frame and line), `scene/cuePlan.ts` (the timing and the hook's syntax, tested in `test/agent-cue.test.mjs`), `scene/cueRooms.ts` (which rooms and which stacked pair). `scene/cueStage.ts` is what is on stage right now (the camera and the pins read it). A floor that joins a pair turning to glass waits `GLASS_WAIT_MS` (320 ms) before it stands up, in the agent's cue and in "Repeat problems" alike, so it never shows as a solid plate; the pipe's count and tags start hidden and come in with the drawn pipe. Nothing of it is mounted, and no frame is drawn, when no cue plays. Proof: `app/proof/44-REPORT.md`.

## New agent pins land live, and the chat drives the camera (lane 45)

**Live:** while the queue page is visible it checks Jira every 3 s (`agent/live.ts`, one small search: the project's requests created in the last 30 min, with their spot). It stops while the tab is hidden and checks at once when it's back. A new key or a moved spot reloads the list quietly; a request the agent just pinned (`placedBy: "agent"`) is put in the store first, then `playAgentCue({ kind: 'land', ... })`, `repeat` from the insights rule (3+ of its kind in that room in 90 days). Measured on the demo site: pinned 7.5-7.8 s after the raise, landed on the open page 9.9-10.4 s after it, no reload.
**Note card:** the request's card in the room panel shows the agent's internal comment (`om-agent-note`): "Office Map agent", an "Internal note" lozenge, the words typing in once per page (cut with reduced motion), and the agent's reading of the words underneath.
**Chat → tour:** an answer from get-repeat-problems / get-open-requests / place-on-map plays `{ kind: 'tour', stops }`: the repeat problem's room and the one stacked with it first, then the requests' rooms, no repeats, at most 4. The answer carries "On the map: ..." (`om-chat-tour`), which plays it again. "What's going on upstairs?" is a starter.
**Late help center spot:** the create trigger keeps looking for the help center panel's spot for ~8 s more after the agent placed by text; if it comes, it replaces the agent's spot (never a person's). The page does the same when it reads both (`spotOf` in `data/jira.ts`).

**Drive:** `node app/e2e/drive.mjs --site demo --gpu queue wait:4000 agent:live:<dir> "ask:What's_going_on_upstairs?" shot:<file>` (writes `<dir>/live-*.png`, `note.png`, `live.json`; deletes the request by key).
**Prove it:** `node app/e2e/judge-path.mjs --site demo --agent-live --out <dir>`. Load the sample office first for the note.
**Code:** `agent/live.ts`, `agent/rules.ts` (tested in `test/agent-wiring.test.mjs`), `agent/AgentNote.tsx`, `ui/AgentChat.tsx`, `src/portal.js` (`copySpot`). Proof: `app/proof/45-REPORT.md`.

## The agent beat from one command (lane 46)

**Purpose:** the demo's agent moment, shot the same way every time: an employee writes "Sample: the sink upstairs is leaking again" in the help center as plain text, the pin lands on the open queue page, the request's card shows the agent's note, and "What's going on upstairs?" tours the rooms.

**Run it:** `node app/e2e/agent-beat.mjs --site demo [--out app/proof/46-takes/run-<n>] [--lane <id>]`. It takes the env lock itself (waits), runs the census, `drive.mjs queue wait:4000 agent:beat:<out>`, the census again (exit 1 unless the same keys), and releases the lock, pass or fail. About 50 s under the lock. Load the sample office first for the repeat problem; it never loads or removes it. Writes `<out>/beat-0-queue.png`, `beat-1-live-<s>s.png` (seconds since the raise), `beat-2-note*.png`, `beat-3-answer.png`, `beat-4-tour-<n>.png`, `beat-5-after.png` (1440x900), `live.json` (times, note, `chatCount`, `pipeCount`), `summary.json`, both censuses.

**One count:** the repeat-problem rule lives once, in `shared/insights.js` (`repeatGroups`, `repeatRequests`, `repeatTotal`). The page's `insights.ts`, the scene's pipe count and the Rovo actions (the chat's "Worth a look: N plumbing requests") all count with it. The live check (`agent/live.ts`, `arrivals` in `agent/rules.ts`) also reloads when a request it saw is gone from Jira, so a deleted request leaves the map's count within 3 s. Before this, 45's tour showed the chat at 8 and the map at 9: the run had deleted its request before asking. Tested in `test/repeat-count.test.mjs`.

**Devpost loops:** `agent-land` and `agent-tour` in `app/e2e/shots.json`. Film them on the demo site under the lock: `node app/e2e/loops.mjs --site demo --only agent-land,agent-tour`. `agent-land` raises one Sample request (`agent:hold`), replays its real landing, and deletes it when the take ends; run a census around it. `agent-tour` only reads.

**Judge path:** `node app/e2e/judge-path.mjs --site demo --agent-beat --out <dir>` (fails if the chat's count and the pipe's differ).

**Code:** `app/e2e/agent-beat.mjs`, `drive.mjs` (`agentLive`, `beatTour`, `agentHold`, `askChat`). Proof: `app/proof/46-REPORT.md`.

## Rovo in Automation: note on new requests (brief 09)

**Purpose:** when a request comes into FAC, the Office Map agent looks it up (GET actions only) and leaves an internal note on it.

**Where:** Facilities › Space settings › Automation › Automation (not Legacy) › "Office Map agent: note on new requests". Setup steps: `docs/setup.md`.

**Drive:** `node app/e2e/drive.mjs --site demo automation shot:/tmp/rule.png` prints `ok automation: "..." in FAC, draft` (or enabled / disabled).

**State on Dec 3, 2026:** a draft. The Use agent step needs the owner to click **Connect** (Atlassian Automation to Rovo) before the agent can be picked and the flow enabled. Not proven end to end yet.

**Gotchas:**
- The Rovo step is `rovo.invoke-agent.action` and runs on a per-user connection. Only the person who connected can edit that step.
- Drafts don't show in the public Automation API's rule summary.
- In Automation, the agent can only call GET actions, so it can't raise, add or save anything.

**Evidence:** `app/proof/09-REPORT.md`, `app/proof/09-*.png`.

## Which service space Office Map uses (brief 31)

**Purpose:** a judge's site has no FAC. An admin picks the JSM service space Office Map works with, and the request type new requests use. Stored once per site in Forge KVS `settings:space` = `{ v, projectKey, projectName, serviceDeskId, requestTypeId, requestTypeName, setAt, setBy }` (`src/space.js`). Read by: Rovo actions (`agentFor` in `src/index.js`: the page's project, else the chosen space, else FAC), the chat panel (its queue page's project, with the chosen request type when that's the chosen space), the Confluence guide (`projectKey()` in `forge.ts`), the help-center panel (`portalSetup`: the chosen space's portal shows the map, then the old Facilities rules), the sample office (`deskPlan` tries the chosen request type first) and `create-request` (raises a help-center request of the chosen type through `/rest/servicedeskapi/request`, then pins it). With nothing chosen, every surface behaves as before.

**How a user gets there:** the space's queue page, **Office Map**. With nothing chosen, an admin of that space sees a line under the app's bar: "Office Map isn't set to a service space yet. New requests [request type] **Use this space for Office Map**". Once chosen: "Office Map uses Facilities · **Change**" in the app's bar, left of "Set up your office". Change opens the same line (on another space's queue page it reads "Office Map uses Facilities. Switch it to <Space>?"), with Cancel. Someone who isn't a Jira admin or the space's admin sees neither. The resolver (`chooseSpace`) checks admin again as the caller (`mypermissions`), takes the project from Forge's context (never the page), and only accepts one of that space's request types.

**Drive:**
```
node app/e2e/drive.mjs --site demo space                       # read-only
node app/e2e/drive.mjs --site demo space:clear shot:/tmp/prompt.png space:choose shot:/tmp/chosen.png space:change shot:/tmp/change.png
node app/e2e/judge-path.mjs --site demo --space --out <dir>     # prompt (if nothing chosen) or link, Change, Cancel, then the help center
```
You should see `ok space: link: "Office Map uses Facilities · Change" (space FAC, request type 44)`. `portal` now says which rule showed the map: `(the space Office Map uses)` or `(by the old Facilities rule)`.

**Selectors (inside the app frame):** the prompt `[data-testid="space-prompt"]` with `data-state="choose|change"`, `data-busy`; the select by label "Request type for new requests"; buttons "Use this space for Office Map", "Cancel". The link `[data-testid="space-link"]` with `data-space="<KEY>"`, `data-request-type="<id>"`, button "Change". On the help-center panel's frame: `document.documentElement.dataset.officeMapSpace` = `chosen|rule|no`. Rovo: `forge logs` prints `[office-map] agent on FAC (the space Office Map uses, request type 44)`.

**Preconditions:** a Jira admin or the space's admin. The demo has FAC chosen with "Report a maintenance issue" (44) since Dec 4, 2026. After a `space:clear`, run `space:choose` again.

**Evidence:** `app/proof/31-REPORT.md`, `app/proof/31-site/`, `app/test/space.test.mjs` (another space, WRK, on a fake Jira).

**Gotchas:** with a space chosen and a 1040px frame, the kinds key in the bar keeps its icons only (names on hover), so the link fits. The picker lists every request type of the space; the sample office still skips one whose form needs fields it can't fill and falls back to the best fit.

## Devpost screenshots from one command (brief 40)

**Purpose:** every image in the Devpost story, made by a script, so a re-shoot is one command and needs no judgement.

**After a UI change:** `npm run build:preview && npm run shots` in `app/`. For the Jira ones: `npm run shots:site` (takes the environment lock itself, reads only, releases it at the end). Each prints one line per shot and a total; exit 1 if any shot failed.

**The shot list** is `app/e2e/shots.json`, in story order. Each entry: `n` (file number), `name`, `target` (`preview`, `site`, or `copy` for an existing image named in `from`), `steps` (drive.mjs actions, run in a fresh page), `crop` (a `data-testid`; omit it for the whole 1440x900 window), `size`, `caption`. Adding a shot is adding an entry. The images go to `docs/img/devpost/<nn>-<name>.png` at 2x. `node app/e2e/shots.mjs --gallery` rewrites `docs/devpost/gallery.md` (upload order and captions) from the list. Devpost's image gallery is uploaded by hand.

- `--target preview` (`npm run shots`): serves `docs/legal/` itself and runs the preview shots three at a time, about a minute with the GIFs. No Jira, no login, no lock.
- `--target site --site demo` (`npm run shots:site`): the shots that need Jira around them (the queue page in Jira, the help center, the Confluence guide, Apps › Office Map), one at a time on the demo site.
- `--only name,name`: just those shots.

**Privacy check:** before each shot, `snap:` reads the visible text of the page and every frame. An email address, an `*.atlassian.net` name or a site from `factory/config.local.json` and it refuses, saves nothing, and says where (the address masked). Fix the page or change the steps; never crop around it by hand.

**GIFs:** an entry with `"gif": true`, an `action` and `ms` films the page (or the crop) for `ms`: one still second, then while the action runs. Chrome's screencast frames, cut and made into a 960 px looping GIF by ffmpeg (`brew install ffmpeg`), on the Mac's GPU (`--gpu`; the software renderer only manages ~6 fps). Over 3 MB fails the shot. `query` opens the preview with that query string (`home=empty`: the Apps page on a site with no service space).

**Captions** live only in `shots.json`. `node app/e2e/shots.mjs --gallery` rewrites `gallery.md` and puts each caption under its image in `docs/devpost/story.md`.

**New drive.mjs actions:** `snap:<file.png>[#<testid>]` (the checked, optionally cropped shot; exit 1 on a missing test id), `film:<file.gif>@<ms>[#<testid>]` (the same check, then a GIF while the next action runs), `click:<testid>`. Before both, the signed-in account's address that Jira's and Confluence's header carry as screen-reader text is blanked in the host page. With `--url` on 127.0.0.1 or localhost no login is needed, `portal` and `guide` open `?portal` and `?guide`, and `--height` sets the window height.

**Test ids for shots** (`om-<area>-<thing>`, attributes only, no visual change):

| Test id | What |
|---|---|
| `om-app-root` | The whole queue-page app (crop for app-only shots: leaves out the preview's bar) |
| `om-app-bar` | The app's bar: data tag, kinds, space link, Set up your office |
| `om-queue-stage` | The map area of the queue page |
| `om-queue-list` | The request list |
| `om-queue-place` | Each "Place on map" / "Pin the exact spot" button |
| `om-floor-tabs` | Level 1 / Level 2 / Both floors |
| `om-tour-step-<1-5>` | Each step of Take the tour (the row itself is `tour`; Try it is `tour-start`) |
| `om-repeat-row` | Each row of the Repeat problems list (the pill and list are `repeat-problems`) |
| `om-pipe-tag` | The stacked pair's count on the map |
| `om-portal-floors`, `om-portal-kinds`, `om-portal-addme` | Help center panel: floor tabs, kind chips, Add me (the panel is `portal-panel`, the duplicate `portal-dup`, the note `portal-room-note`) |
| `om-builder-toolbar`, `om-builder-canvas` | Room builder: Rooms/Doors toolbar, the grid area (the builder is `office-builder`, upload `upload-plan`, the traced banner `builder-traced`) |
| `om-guide-stage`, `om-guide-floors` | Confluence guide: the map, its floor tabs (the guide is `office-guide`) |
| `om-home-bar`, `om-home-spaces`, `om-home-stage` | Apps › Office Map: bar, service space list, the model (create button `home-create`) |

The test ids that were already there keep their names (`agent-open`, `agent-input`, `agent-reply`, `room-panel`, `room-note`, ...): the e2e scripts use them.

**Evidence:** `app/proof/40-REPORT.md`, `app/proof/40-shots-*.log`, `docs/img/devpost/`.

## Devpost loops from one command (brief 41)

**What it is:** every image in the Devpost story is a short loop, made by `npm run loops` in `app/`: an animated AVIF for the story (`docs/legal/media/<name>.avif`, 1320 px wide, published at `https://officemap-1pt.pages.dev/media/`), a GIF fallback beside it (`<name>.gif`, 660 px, gifski, under 5 MB), and a gallery GIF that starts on its last frame (`docs/img/devpost/loops/<name>.gif`, because Devpost shows a gallery GIF as a still of its first frame). Each loop carries a bar under the frame: a kicker and one sentence, so it explains itself on a phone and as a gallery still. A contact sheet of each (three frames, then the last and the first) goes to `app/proof/41-loops/`, and `app/proof/41-loops/index.html` plays them all at the story's width.

**The loop list** is the `"loop": true` entries of `app/e2e/shots.json`, in story order: `name`, `target` (`preview`, `site`, or `still`), `steps` (drive.mjs actions before the take), `acts` (the actions filmed), `ms` (the take's length in the page's time, five seconds at most; six with the hold), `crop` (a `data-testid`), `size`, `card` (`[kicker, sentence]`), `caption` (the gallery caption and the alt text). A `still` entry is a slow push-in on a picture (`from`, `window`, `to`, `zoom`); with `shoot` the picture is taken first on the fresh site. The top-level `gallery` list is the upload order.

**How a take is made:** drive.mjs's `loop:<dir>@<ms>[#<testid>]` steps the page's clock 30 ms at a time and shoots every frame at 2x, so the motion is exact at 33.3 fps however slow the machine is. Actions made for takes: `beat:<ms>` (wait in the page's time), `orbit:<px>@<ms>` (turn the camera, eased), `scroll:<px>@<ms>` (scroll the page, eased), `fold` / `unfold` (the request list; `list` is the older action that prints its rows), `panel:close`, `ask:<words_with_underscores>` (type a question into Ask Office Map), `goto:</path>` (another page of the site), `bare` (hide the map's buttons). A pointer is drawn in the page (a headless page has none): it travels to each target before the click and rings on the press. On the preview the clock goes in before the page loads; inside Jira it goes in at the take, wound forward past the page's own `performance.now()`, because a clock that restarts makes every damped value in the scene explode for a third of a second.

```
cd app
npm run build:preview && npm run loops                       # all 19: preview on the Mac's GPU, Jira on the fresh site, the stills
node e2e/loops.mjs --only repeat-pipe,tour --keep           # some of them; --keep leaves the frames in app/.loops/
node e2e/loops.mjs --target site --site fresh               # the Jira ones: production on the fresh site, no lock
npm run cover                                               # docs/img/devpost/cover.jpg (3:2) and thumb.jpg (the gallery's first image)
npm run stills                                              # the story's two designed stills, docs/legal/media/still-*.png (counts: --briefs --merged --commits)
node e2e/shots.mjs --gallery                                # alt text into story.md, the order into gallery.md and entry.json
```

**Jira takes** come from the production install on the fresh site (`--site fresh`, the queue page brief 33 recorded), not the demo site's development install with its DEV tag. They use the software renderer: the GPU headless mode draws the app's cross-origin frame at half size when the page is 2x. The same privacy check as `snap:` runs before every take (no email, no site name). The one exception is `rovo`: the fresh site has no Rovo, so its picture is the demo site's chat, taken read-only under the environment lock with `node e2e/rovo-path.mjs --out proof/41-rovo --dpr 2 --width 1440 --height 840 --path <the queue page's path>` (the chat docked beside the queue, Jira's sidebar folded, the site's address blanked in Rovo's "Referencing" chip).

**Evidence:** `app/proof/41-REPORT.md`, `app/proof/41-loops/`, `app/proof/41-sim/`, `app/proof/41-rovo/`.
