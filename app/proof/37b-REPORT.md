# Brief 37, item 6: the first minute on the fresh site, and its shots

Dec 4, 2026. Production app on thomasnguyen.atlassian.net, Workplace (WOR), driven with
`drive.mjs --url <production queue page> --project WOR --gpu`. The environment lock wasn't taken: nothing here
touches the development environment or the demo site.

## Steps

| Step | Result | Proof |
|---|---|---|
| As found | 25 sample requests, WOR chosen (request type 3), 13 open rows, all tagged sample, no real request in the list | `37b-site/00-as-found.log`, `00-as-found.png`, `00-harbour-as-found.png` |
| 1a. Remove sample requests | **PASS.** "Deleted 25 sample requests. Other WOR requests weren't touched." The page then reads "Workplace has no requests yet" | `37b-site/01-clear.log` |
| 1b. Delete lane 34's Harbour note by id | **PASS.** "deleted room note note-mx9gtlf5-m1i7hy from l1-harbour" | `37b-site/01-clear.log`, `01-harbour-note-deleted.png` |
| 1c. Clear the space setting | **PASS.** Nothing chosen; the one-click start shows, and the list has 0 rows | `37b-site/01-clear.log`, `02-start.png` |
| 2a. Try it with sample data | **PASS.** One click chose WOR with request type 3, "Report a maintenance issue", and loaded the sample office: "Workplace requests from Jira · 25 sample". Receipt: "Added 25 sample requests to WOR. 11 moved to a Done status through WOR's workflow. Harbour has a sample room note." (the receipt is in the shot, under the list) | `37b-site/02-try-and-tour.log`, `03-loading.png`, `04-tour-ready.png` |
| 2b. Step 1, See both floors | **PASS** | `05-step-1-both-floors.png` |
| 2c. Step 2, Find the repeat problem | **PASS.** Level 2 Bathrooms and the bathrooms below, 8 plumbing requests, the hint says "may be one problem" | `06-step-2-repeat-problem.png` |
| 2d. Step 3, Read a room note | **PASS.** Harbour's seeded note, tagged Sample, from WOR-110, approved by Sam W. (sample) | `07-step-3-room-note.png` |
| 2e. Step 4, Report from the help center | **PASS.** New tab at `/servicedesk/customer/portal/1/create/3`, the map panel showing | `08-step-4-help-center-tab.png`, `09-step-4-ticked.png` |
| 2f. Step 5, Ask Office Map | **PASS.** Asked "What keeps breaking in the office?"; it answered "3 repeat problems in the last 90 days…" | `10-step-5-ask.png` |
| 3. Re-shoot the two guide pictures | **DONE.** `docs/img/judges-try-it.png` (the start) and `docs/img/judges-tour.png` (step 2) are from this run, cropped to the app's frame: no site name, no avatar, no Jira chrome. The guide's line about where they came from is corrected. Guide rebuilt: 39 blocks, 12 screenshots, and its copies match | `37b-checks.log` |
| 4. Left demo-ready | **PASS.** Sample office loaded (25, with the Harbour note), "Office Map uses Workplace · Change" (WOR, request type 3). The tour shows to any browser that hasn't hidden it | last line of `37b-site/02-try-and-tour.log` |

## What a judge would trip on

- **Nothing blocks the path.** One click, five steps, all worked first time on production.
- **The start's second line wraps and leaves one word alone** ("…Remove them any / time.") when the space is called
  Workplace. It's in the new guide picture, because that is what production shows. Fixed in this lane with one CSS
  line (`text-wrap: balance` in `ui/tour.css`); it needs a production deploy to reach judges.
- **Atlassian's cookie banner** covers the top of the page on a browser's first visit and pushes the app down. It's
  Jira's, not ours. `drive.mjs queue` now clicks "Only necessary" so shots aren't cut off.
- **Step 4's form is long on the Facilities template.** The map sits under the form's own required fields, about a
  screen down. The tour's line says to scroll to it.
- **This site has no Rovo**, so there's no "Ask Rovo" in Jira's bar and no "Open in Rovo" in the chat. The guide
  already says so.

## Changed in this lane

- `docs/img/judges-try-it.png`, `docs/img/judges-tour.png`, `docs/judges.md` (one sentence), `docs/legal/judges/` (rebuilt).
- `app/e2e/drive.mjs`: `queue` dismisses the cookie banner.
- `app/static/office-map/src/ui/tour.css`: the balanced wrap. Not deployed anywhere.

## Not done, or unknown

- I didn't run a census on this site: `census.mjs` only knows the dev and demo sites. The list showed no real request
  before the removal and 0 rows after it, and both receipts say only sample requests were touched.
- The old note is gone for good, as asked. WOR-97, the request it came from, went with the old sample office.
- Shots are headless Chromium on the Mac's GPU. Nobody has clicked it in a real browser on this site since the deploy.
- The republished guide page still has the old pictures until this lane is merged and the page is published again.

## What a human must still do

Publish the guide page again after this merges. Deploy production if the balanced wrap should reach judges.
