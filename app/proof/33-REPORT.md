# 33: a judge's first 15 minutes on a fresh site

Dec 4, 2026. Site: thomasnguyen.atlassian.net. Before the run it had JSM and Confluence, no Jira projects, no service
space and no Office Map. I installed the production app from `factory/state/install-link.txt` in the Paseo browser
(owner's login) and followed `docs/judges.md` step by step. The saved Playwright login (`factory/state/auth.json`)
gets a 401 from this site's REST API at first, but the first page load signs it in through Atlassian's SSO. After that
`drive.mjs --url <queue page> --project WOR` drove the clicks inside the app's frame. The Paseo browser can't click
inside a cross-origin Forge iframe.

Production queue page: `https://thomasnguyen.atlassian.net/jira/servicedesk/projects/WOR/queues/apps/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df/fa81cb42-22e8-4845-bf75-f2be72045fc7`

## Step by step

Shots are in `app/proof/33-shots/`.

| # | Step (judges.md) | Result | Shot |
|---|---|---|---|
| 0 | Make a service space: Spaces › + › Facilities › Facilities service management › Use template › company-managed › "Workplace" (key WOR), team type Facilities | PASS, with a catch: Jira showed "Space not created" but the space was there (API: WOR, service desk 1, 7 request types). Was missing from the doc: added | `01-facilities-template.png`, `02-create-space-workplace.png` |
| 2.1 | Install link: permissions listed, **Get app** | PASS. The doc said "privacy policy and terms". The page has a privacy policy link and the permissions, and the button is **Get app**: fixed | `03-install-page.png` |
| 2.2–2.3 | Pick site; Jira; Confluence | PASS. Jira is fixed, not picked; Confluence is a checkbox: doc fixed | `04-install-dialog.png` |
| 2.4 | Consent | PASS, but there's no separate consent screen: **Install**, then "Installation successful" on Jira and Confluence (~1 min). Doc fixed | `05-install-successful.png` |
| 3 | Queues › Office Map; the "Use this space for Office Map" prompt; save | PASS. The prompt's default on this template is "Report a maintenance issue". After: "Office Map uses Workplace · Change" (space WOR, request type 3) | `06-queue-first-open-space-prompt.png` |
| 4 | **Load sample office** | PARTLY FAILS. 25 requests added, labelled and pinned, and the **3 repeat problems** pill shows. But "11 requests stayed in WOR's first status: the workflow has no transition to a Done status from here", so all 25 are open, with statuses "Intake" and "Assessment". Cause below (fix lane A, fixed in this lane's code) | `07-sample-loaded.png`, `33-sample-load.log` |
| 5.1 | Both floors | PASS | `08-both-floors.png` |
| 5.2 | Repeat problems and the pipe | PASS: L2 Bathrooms, L1 Harbour, L1 Kitchen; the pipe view says "may be one problem. Worth a plumber checking the drain stack" | `09-repeat-list.png`, `10-repeat-pipe.png` |
| 5.3 | Harbour panel, Resolve, room note | FAIL: "WOR-20 wasn't resolved: the workflow has no transition to a Done status from here." Same cause as step 4 | `11-harbour-panel.png`, `12-FAIL-room-note-resolve.png` |
| 5.4 | Place a pin (WOR-25, "No location yet") | PASS. Saved "Level 1 · Open office". Then I deleted the property again, so the next person has a request to place | `13-placed-pin.png` |
| 5.5 | Help center: Kitchen, Plumbing, **Add me to WOR-24** | PASS: the panel shows on the space Office Map uses, finds WOR-24, and "You're now a request participant" (checked via REST). I removed myself again afterwards | `14-portal-addme.png`, `15-portal-added.png` |
| 5.6 | **Set up your office**, **Upload a floor plan** (production proxy), **Cancel** | PASS: harbourside-level-1.png, 20 m wide. 8 rooms and 4 doors traced in 25.3 s; Cancel saved nothing | `16-builder.png`, `17-upload-traced.png` |
| 5.7 | Confluence: `/Office Map guide` on a page, publish | PASS. The live WOR map and "Known issues" by room. The button on an existing page is **Update**: doc fixed. Page: "Office guide (Sample)" in My first space (`33-guide-page-url.txt`) | `18-confluence-guide.png` |
| 5.8 | Rovo | N/A: no Ask Rovo on this site. Doc now says how to tell | none |
| 6 | **Ask Office Map** chat panel without Rovo | PASS. Subtitle "The same actions as the Rovo agent", no "Also in Rovo chat", both starters there. "What keeps breaking in the office?" names the 3 repeat problems with hedged copy | `19-chat-panel-open.png`, `20-chat-what-keeps-breaking.png` |

Judges' doc screenshots, cropped (no email; the avatar shows "TN"): `docs/img/judges-consent.png`,
`judges-space-picker.png`, `judges-sample-loaded.png`, `judges-upload.png`, `judges-chat-panel.png`. Every TODO in
`docs/judges.md` is gone. `factory/copy-lint.mjs docs/judges.md` is clean.

## Why the sample office breaks on the Facilities template

Jira's current Facilities template makes "Report a maintenance issue" (request type 3, issue type "Report a maintenance
issue") require three fields the sample didn't fill: `customfield_10052` "What type of maintenance issue is it?" (a
select: Minor repair, Major repair, A safety hazard, Replacement required), `customfield_10051` "What is the location
of the maintenance issue?" (text) and `priority`. So `deskPlan` skipped the chosen type and took the next best name
match, "Manage maintenance issue" (type 2). That type is a **Case**, with a case-management workflow: Intake ›
Assessment › Under Investigation / In Review › … › Closed. `moveTo` takes one step into In progress and then finds no
Done. So the 11 samples meant to be resolved stay open, and the room panel's Resolve fails the same way.

## Fix lanes

**A. Sample office on the Facilities template (high). Code fixed in this lane; needs a production deploy.**
`static/office-map/src/data/sample.ts`: `fillField`/`extraFields` fill a required select (prefers "Minor repair"), a
required text field (the room, "Level 1 · Kitchen") and the priority (Medium). `pickRequestType` counts a form as
fillable if all its required fields can be filled. `requestBody` sends those values. Two new tests use the form
exactly as this site returned it (`test/sample.test.mjs`); 133/133 pass after round 2 (`33-npm-test.log`). Typecheck, build and
`forge lint` are clean (`33-checks.log`). I checked the body against the live API: a request raised with those values
was accepted (201, WOR-26, deleted at once). Its workflow is To Do › Start › In Progress › Resolved (needs resolution) ›
Done (checked on WOR-27, deleted at once). That is the one step via In Progress that `moveTo` already takes, with
`transitionFields` filling the resolution. Not deployed: dev doesn't help a production site, and I may not deploy
production. **Lead: deploy production. Then, on the site's queue page, Remove sample requests › Delete 25 sample
requests › Load sample office. Expect "11 moved to a Done status". Then re-run tour step 3.**

**B. Chat "Raise request" on the same form (medium). Fixed in this lane (round 2); needs the production deploy.**
`fillField`/`extraFields`/`extraValues` moved to `app/shared/requestForm.js` (with `.d.ts`), used by both the sample
loader and `create-request` (`src/rovo.js`). `create-request` now reads the chosen request type's form and fills the
select ("Minor repair"), the priority (Medium), the location text (the room, "Level 1 Harbour") and the description.
If a required field can't be filled, it goes straight to the plain issue instead of sending a request Jira would
refuse. If the form can't be read, it sends the summary as before. Tests in `test/space.test.mjs` use this site's form.
Writing that test caught a bug: "Major repair" was picked over "Minor repair", because both say repair. Fixed. Not
tried live yet.

**C. App icon (low, human).** The install page shows a plain orange "O" (`03-install-page.png`). Set an icon in the
developer console before judging.

**D. Space name in the bar (cosmetic). Fixed in this lane (round 2); needs the production deploy.** The queue page's bar,
the request list's sample panel and the Confluence guide's caption say "Workplace has no requests yet" and "Workplace
requests from Jira" when the name is known: the chosen space, or the page's own space for an admin.
Otherwise they show the key, as before. `static/office-map/src/data/spaceName.ts`, with a test in `test/space.test.mjs`.

## Also changed in this lane

- `app/e2e/drive.mjs`: REST calls now use the browser's live cookies (`context.storageState()`), not the saved file.
  Without this, `portal` got HTTP 401 on a site the saved login had never visited.
- `docs/judges.md`: how to make a service space from the Facilities template; the install steps as they appear on
  screen; the space-picker wording; Publish/Update; how to tell whether Rovo is on; the five screenshots.
- `docs/feature-map.md`: a fresh-site note under the sample office.

## The site as I left it

- **Workplace (WOR)**: Facilities service management, company-managed. Office Map uses WOR, request type "Report a
  maintenance issue".
- **The sample office**: 25 sample requests WOR-1 to WOR-25, all open: the "Manage maintenance issue" Cases from
  before the fix. 24 are pinned. WOR-25 is "No location yet" on purpose.
- **Clean**: no participants added and no room note (that step failed). No office plan was saved.
- **Confluence**: "Office guide (Sample)" in My first space, with the macro.

To make it fully demo-ready, do fix lane A's deploy and reload, as above.
