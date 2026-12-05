# Brief 38: no service space? Office Map makes one

Dec 4, 2026. Designer lane. The list view is proven on the demo site (development, FAC). The create ran for real on
the fresh site (production 3.0.0, thomasnguyen.atlassian.net).

**Short version:** Jira accepted the template key and the scope and made the space. The page then said "Failed to
fetch", because the browser's call ended about 8 seconds in and Jira took about 18. That is fixed in this lane and
needs a production redeploy. Everything after the create works on production today.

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

### A second thing the run showed, also fixed here

Room notes belong to rooms, not spaces. With the sample office in both spaces, Harbour had the same "Sample note"
twice (`38-site-fresh/08-tour-step-3.png`). The load now skips the note when the room already has an approved
sample one (`data/sample.ts`, one unit test). On the site I deleted the copy my run made (`note-mx9ngwo0-fui061`, by
id); Harbour has one again (`11-harbour-one-note.png`).

### How the fresh site was left

- **Workplace (WOR):** its sample office as before, 25 requests. **Office Map is set back to Workplace**, request
  type 3, as I found it (Try it had moved it to Facilities; one click on Change).
- **Facilities (FAC):** new, made by Office Map, with its own sample office of 25 and the tour showing. Its
  description says "Created by Office Map from Atlassian's Facilities template."
- Harbour: one sample note, the one Workplace's load made. Removing Workplace's sample office will take it.
- `38-site-fresh/12-apps-page-as-left.png`, `06-tidy.log`.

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
| Unit tests for the create resolver | **PASS**, 6 tests on a fake Jira (`test/home.test.mjs`); 162 in all | `38-checks.log` |
| The Apps page on the demo site, list view | **PASS.** 11 service spaces, Facilities first and marked; Open Office Map lands on FAC's queue page. Nothing created there; census SAME, FAC still request type 44 | `38-site/`, `38-judge-path-home/`, `38-census.log` |
| A space created on the fresh site, landing on its queue page | **Created: yes. Landed by itself: no** (2b above; fixed here, needs a redeploy) | `38-site-fresh/` |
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
- **Whether the fixed page lands by itself on production.** Local only, until a redeploy and one more create.
- **Why the browser's call ended at 8 s.**
- **A judge on production 3.0.0 today** who clicks the create sees "Failed to fetch", and the space appears if they
  reload. The docs tell them to click it. Redeploy before pointing judges at the guide.
- Lane 37b's `tour.css` line and its two pictures aren't in this lane.
- Shots are headless Chromium.

## What a human must still do

1. Redeploy production with this lane (no new scope this time), then publish the guide page.
2. Decide whether I create one more space on the fresh site to prove the landing.
