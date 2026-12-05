# Brief 38: no service space? Office Map makes one

Dec 4, 2026. Designer lane. The list view is proven on the demo site (development, FAC). The create ran for real on
the fresh site (production 3.0.0, thomasnguyen.atlassian.net).

**Short version: it works on production now.** On the third try the create made a space and the page landed by
itself on its queue page with Try it ready (run 3). The first two tries each found a fault of mine; both are fixed,
unit tested and deployed.

- **Run 1** (production 3.0.0): the space was made, the page said "Failed to fetch". The browser's call ended about
  8 seconds in; Jira took about 18. Fixed and redeployed.
- **Run 2** (after the redeploy): **Jira refused, "A project with that name already exists"**, and the page waited
  a minute before saying something vague. Nothing was created. Details below.
- **Run 3** (after the second redeploy): **PASS.** Jira made "Facilities 1" (FACS), the page said so and opened its
  queue page by itself. That space is now in Jira's trash, as asked.

## The fresh-site check (production)

| Step | Result | Proof |
|---|---|---|
| 1. Apps › Office Map lists Workplace | **PASS.** "1 service space: Workplace (WOR) [Office Map uses this space]", the create offered as the quiet link | `38-site-fresh/01-apps-page-lists-workplace.png`, `01-list.log` |
| 2a. Create a Facilities space for me: Jira makes the space | **PASS.** Jira created **Facilities (FAC)** from `com.atlassian.servicedesk:simplified-facilities-service-desk`, as the admin, with the scope `manage:jira-configuration`. Neither had to change | `38-site-fresh/forge-log-create.txt` (the resolver's log line, 23:59:18), `03-apps-page-after-create.png` (the list now has Facilities) |
| 2b. …and the page lands on its queue page | **FAIL on production 3.0.0.** The page showed "Failed to fetch" and stayed put. The click was at about 23:59:00, the error by 23:59:08, the space made at 23:59:18 | `38-site-fresh/02-create-run1-failed-to-fetch.png`, `02-create.log` |
| 2c. The new space's queue page has Try it ready | **PASS**, reached with **Open Office Map** on the new row. "Try it with sample data", with the line "Moves Office Map from Workplace to Facilities and adds 25 made-up requests, labelled Sample." | `38-site-fresh/04-new-space-try-it-ready.png`, `03-open-new-space.log` |
| 3. Try it there, and the tour starts | **PASS.** One click chose FAC with request type 8, "Report a maintenance issue", and loaded 25 sample requests. All five tour steps ticked; step 4 opened `/servicedesk/customer/portal/2/create/8` with the map panel | `38-site-fresh/06-tour-started.png` to `10-tour-step-5.png`, `04-try-and-tour.log` |

### The fix for 2b (in this lane, not deployed)

When the create call ends with anything but one of our own refusals, the page keeps saying "Jira is building the
space from its Facilities template. This takes about 20 seconds." and reads the list every 3 s, for up to 75 s,
until a new space shows. Then it says "Facilities (FAC) is ready" and opens it, as before. A real refusal (not an
admin, no licence, keys taken) is still shown at once, in Jira's words.

- `ui/Home.tsx`, `data/home.ts` (`createRefused`, `newSpace`), one unit test, and three checks in `38-local.mjs`
  with a preview mode that plays the fresh site's timing (`?home=empty&slow`).
- I don't know why the call ended at 8 s. The function's own limit is 25 s and it finished in 18. The fix doesn't
  depend on the reason.
- **To prove it on the fresh site after a redeploy I'd have to create one more space** (it would come out as
  FACS, "Facilities 2"). Say if you want that, or if the local check and the log are enough.

### Run 2: the second create, after the redeploy (01:06 UTC, Dec 5)

Asked to prove the landing with one more create. It didn't get that far.

| | Result | Proof |
|---|---|---|
| Jira's answer | **Refused, HTTP 400: "A project with that name already exists."** No space was made; the list still has Workplace and Facilities | the production log line in `38-site-fresh/20-create-run2.log` (below it), `22-run2-no-new-space.png` |
| What the page said | After 75 seconds: "Jira hasn't shown a new space after a minute. Reload this page before trying again…" It should have shown Jira's refusal at once | `38-site-fresh/22-run2-no-new-space.png` |

Two causes, both fixed in this lane:

1. **The name.** With "Facilities" taken, the resolver asks Jira for a free name. Jira answers with the bare name
   (`Facilities 1`), not JSON. I read it as JSON, the read failed, and the code fell back to "Facilities". I checked
   the endpoint on the fresh site afterwards (read-only): `validProjectName?name=Facilities` gives `Facilities 1`, and
   `key?key=FACS` says FACS is free. Now it reads the answer as text, and if Jira still says the name is taken it
   tries "Facilities 2" to "Facilities 5" before giving up. Unit tested, with the fake Jira answering as the real one did.
2. **The page took a refusal for a dropped call.** Forge's bridge puts its own words in front of the resolver's
   error, and my check only looked at the start of the message. Now it finds our refusal anywhere in the message and
   shows it at once, without the bridge's words. Unit tested; the local preview now hands a refusal over the same way.

Nothing to trash from this run: Jira made nothing. Office Map is still set to Workplace.

After the redeploy it came out as FACS, "Facilities 1", and landed by itself: run 3.

### Run 3: the create lands by itself (01:12 UTC, Dec 5): PASS

| | Result | Proof |
|---|---|---|
| The create | One click. Jira made **Facilities 1 (FACS)**: the name Jira offered, the next free key. The resolver logged it at 01:13:04 | `38-site-fresh/31-creating.png`, `forge-log-create.txt` (second line) |
| What the page said | "Facilities 1 (FACS) is ready. Opening its Office Map, where Try it with sample data is the next click." The new row is in the list, marked "Just created" | `38-site-fresh/32-created-is-ready.png` |
| The landing | By itself, on `/jira/servicedesk/projects/FACS/queues/apps/…`: "Facilities 1 has no requests yet", **Try it with sample data** showing, with "Moves Office Map from Workplace to Facilities 1 and adds 25 made-up requests…" | `38-site-fresh/33-landed-try-it-ready.png`, `30-create-run3.log` |
| The whole run | 36 seconds from starting the browser to the shot of the landed page | `30-create-run3.log` |

I didn't click Try it there: run 1's space already proved that part, and it would have moved Office Map off Workplace.

**Then, as asked, only that space went to the trash.** `proof/38-trash-space.mjs` refuses WOR and FAC outright,
checked FACS was a service space with Office Map's description and no requests, and moved it to Jira's trash:
"in the trash: FACS "Facilities 1", kept until 2027-02-02". Spaces left: Facilities (FAC), Workplace (WOR).
`38-site-fresh/34-trash-facs.log`.

**Office Map is on Workplace**, request type 3. The create never changes the setting, so there was nothing to put
back; I read it again to be sure. `38-site-fresh/35-as-left.log`, `35-apps-page-as-left.png`.

### A second thing run 1 showed, also fixed here

Room notes belong to rooms, not spaces. With the sample office in both spaces, Harbour had the same "Sample note"
twice (`38-site-fresh/08-tour-step-3.png`). The load now skips the note when the room already has an approved
sample one (`data/sample.ts`, one unit test). On the site I deleted the copy my run made (`note-mx9ngwo0-fui061`, by
id); Harbour has one again (`11-harbour-one-note.png`).

### How the fresh site was left

- **Workplace (WOR):** its sample office as before, 25 requests. **Office Map is set back to Workplace**, request
  type 3, as I found it (Try it had moved it to Facilities; one click on Change).
- **Facilities (FAC):** new, made by Office Map, with its own sample office of 25 and the tour showing. Its
  description says "Created by Office Map from Atlassian's Facilities template."
- **Facilities 1 (FACS):** made in run 3, empty, now in Jira's trash until 2027-02-02. Nothing else was trashed.
- Harbour: one sample note, the one Workplace's load made. Removing Workplace's sample office will take it.
- `38-site-fresh/35-apps-page-as-left.png`, `35-as-left.log` (after run 3); `12-apps-page-as-left.png`, `06-tidy.log` (after run 1).

## What a judge sees

**Apps › Office Map** in Jira's sidebar: a white column and the model on its mat beside it, both floors, empty.

- **No service space:** one filled button, **Create a Facilities space for me**, and "A Jira Service Management
  space called Facilities, from Atlassian's Facilities template. You can rename or delete it later." Then
  "Facilities (FAC) is ready", and its **Queues › Office Map**, where **Try it with sample data** is the next click.
- **Service spaces exist:** the list, the space Office Map uses first and marked, each with **Open Office Map**.
  The create is a quiet link under it.
- **Not a Jira admin:** "A Jira admin sets Office Map up. Once they have, it's in your service space under
  Queues › Office Map."

## The new scope

**`manage:jira-configuration`**, which the install page shows as **"Manage Jira global settings"**
(`38-site-fresh/13-install-page-permissions.png`). It is the scope Atlassian's table gives for creating projects, and
the real create confirms it is enough. It reads as a lot to ask for one button. The guide's permission table says
the create is the only thing that uses it.

## Done when

| Line | Result | Proof |
|---|---|---|
| Unit tests for the create resolver | **PASS**, 7 tests on a fake Jira (`test/home.test.mjs`); 163 in all | `38-checks.log` |
| The Apps page on the demo site, list view | **PASS.** 11 service spaces, Facilities first and marked; Open Office Map lands on FAC's queue page. Nothing created there; census SAME, FAC still request type 44 | `38-site/`, `38-judge-path-home/`, `38-census.log` |
| A space created on the fresh site, landing on its queue page | **PASS** on the third try (run 3). Run 1 made the space but the page said "Failed to fetch"; run 2 was refused over the name; both fixed and deployed | `38-site-fresh/30` to `35` |
| Docs updated | **DONE.** Step 2 is "Open Apps › Office Map" in the Devpost story (three lines), README, FOR-REVIEWERS, the one-pager and the judges guide. The guide has the new permission, a picture of the Apps page, and a new picture of the install page. Rebuilt: 41 blocks, 13 screenshots | `38-checks.log` |
| The gate passes | Local parts pass: typecheck, build, `forge lint`, 162 unit tests, copy lint. I didn't run the gate's site checks | `38-checks.log` |

## Changed since the gate

- `ui/Home.tsx`, `data/home.ts`, `forge.ts`: the wait for the new space.
- `data/sample.ts`: one sample note per room.
- `e2e/drive.mjs`: `room:` prints the room's notes with their ids.
- `proof/38-consent-shot.mjs`: opens the install page and takes its picture; it clicks nothing.
- `docs/img/judges-consent.png` (re-shot, cropped below Atlassian's header), `docs/img/judges-apps-page.png` (new),
  `docs/judges.md`, `docs/feature-map.md`, the rebuilt guide page.
- Tests: `test/tour.test.mjs`, `test/sample.test.mjs`.

## Still unknown

- **The no-space state on a real site.** The fresh site had Workplace, so the create was the quiet link. The one
  filled button has only been seen on the local preview.
- **Whether run 3's call came back in time or was caught by the wait.** The page handles both; the log doesn't say which it was.
- **Why the browser's call ended at 8 s.**
- **The fresh site's trash holds FACS "Facilities 1"** until 2027-02-02. While it's there, the next create on that
  site comes out as FAC2 or another free name: Jira keeps a trashed space's key and name.
- Lane 37b's `tour.css` line and its two pictures aren't in this lane.
- Shots are headless Chromium.

## What a human must still do

Nothing for this brief. The lane has two small files the last gate didn't see (`proof/38-trash-space.mjs` and
this report); the app code is what production runs.
