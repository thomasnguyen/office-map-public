# 18-sales-pitch: report

Writing only. No deploy, no site access, no git. Research notes are in
`../research_notes/Facilities tickets on 3D floor plans/`, short names below:
**BUY** `buyer_market_pitch.md`, **COMP** `competitors_and_marketplace_gap.md`, **LOC** `location_pain_evidence.md`.
Line numbers are the notes' own. R = `README.md`, D = `docs/devpost/story.md`, V = `docs/video/script.md`,
P = `docs/pitch/one-pager.md`.

**The one-line pitch:** See every facilities request on a 3D map of your office, inside the Jira Service Management
queue you already use. (R 3, D 1 tagline, P 3, V beat 11 card.)

## What changed

- **README** top rewritten as a pitch, in the brief's order: one-line pitch, who it's for (R 5), the problem (R 11–15),
  day one (R 17–26), why not a separate platform (R 28–37), proof (R 39–46), try it (R 48–54), pricing, marked planned
  (R 56–60). The old "What it does" table is gone: the day-one list replaces it. The "Big platforms" research bullet
  moved out of "Why" into "Why not a separate platform", so it isn't said twice. "Why" (R 62–70) keeps the research and
  gains one bullet, "Facilities already runs in JSM". The detailed sections, "What fell short" and "Demand is the open
  question" are unchanged.
- **Devpost:** new tagline and opening (D 1–11) naming the buyer and the problem. "What it does" opens with the day-one
  list, the "Not yet" line, "Why not a separate facilities platform" (moved from Inspiration) and planned pricing
  (D 25–44). Feature subsections, image placeholders and "What's next" are unchanged.
- **Video:** beat 1 opens on the buyer ("You run the office…"), beat 2 is the problem and the gap with no founder
  introduction ("I'm Thomas" is gone), beat 11 closes on "no new system, nothing to migrate" and the honest gap ("Your
  own floor plan is next"). The end card carries the one-line pitch. Header, status notes and sources table updated.
- **New:** `docs/pitch/one-pager.md`, the sales sheet.

## Claim → source

| Claim (where) | Source |
|---|---|
| Buyer: office manager or workplace team at a 50 to 2,000-person company (R 5, D 3, P 7) | BUY 11 (Robin: Office Manager/Workplace Experience owns it, 30%; vendor survey), BUY 13 (roles at 500+), BUY 22 (inference: 50–500 office manager, 500–2,000 workplace ops) |
| …that already runs facilities requests in JSM; the JSM admin installs it (R 5, D 3, P 7) | BUY 16 (Atlassian Facilities template), BUY 18 (MillerKnoll JSM-first facilities intake), BUY 22 ("installer is usually the Jira/JSM admin… a Marketplace app must be installed by a site admin") |
| "The tap is broken." Which tap? Someone writes back or walks the floor (R 13, D 5, P 11, V 2) | LOC 15 (FMI Works, vendor), LOC 28; already cited in R 66 |
| The same room breaks again and nobody sees it (R 14, P 13, V 2) | LOC 39, 42, 49 (bad-actor analysis; toilet seats noticed from memory); already cited in R 67 |
| Six plumbing requests in one set of bathrooms look like six jobs (R 14, P 13) | The sample office (invented data): 6 plumbing requests in Level 2 Bathrooms, `08-REPORT.md`; said as an illustration, not a customer |
| The same problem gets reported twice; a Community user asked for a map that shows what's already reported to cut duplicates (R 15, D 5, P 12) | COMP 98 |
| Day one: map in the queue page with JSM statuses (R 19, D 29, P 17) | `REPORT.md` (brief 01), `04-REPORT.md` |
| Help center click-the-spot, Add me as a request participant, only for requests they can open (R 20, D 30, P 18) | `06-REPORT.md` (PASS on the demo site, census SAME) |
| Repeat problems by room, stacked floors, "may be one problem", never a cause (R 21, D 31, P 19) | `08-REPORT.md` (Rovo: 8 requests, 6 above, 2 below), `10-REPORT.md` ("May be one problem, worth checking"), README detail section R 78 |
| Room note approved by a person, seen by the next reporter (R 22, D 32, P 20) | `07-REPORT.md`, `07-notes-run/01`–`06` |
| Rovo answers "what keeps breaking?"; same answers in a panel without Rovo (R 23, D 33, P 21) | `08-REPORT.md`, `08-rovo-what-keeps-breaking.png`, `08-chat-panel-harbour.png` |
| Confluence page with the live map and what's not working (R 24, D 34, P 22) | `10-REPORT.md`, `10-confluence-macro.png` |
| Not yet: your own floor plan; one sample office in the code (R 26, D 36, P 24, V 11) | README "How it's built" (`app/static/office-map/src/data/office.ts`), Devpost "What's next" ("Today the office is one plan in the code") |
| Floor-plan requests aren't new; the tools that do it are separate platforms sold on quotes, per seat or per site (R 30, D 40) | COMP 8, COMP 37 ("the pitch can't be 'nobody has thought of this'"), COMP 136 |
| ServiceNow WSD: "report a workplace issue using the floor map" (R 32, D 40) | COMP 49, COMP 53; BUY 135 |
| ServiceNow: fulfiller licences, "the priciest seats ServiceNow sells", floor plans exported from AutoCAD one file per floor (R 32, D 40, P 30) | COMP 57 (Elia, a ServiceNow partner), COMP 140 |
| ServiceChannel: work orders on a map, priced per location (R 33, D 40, P 31) | COMP 12, 13 (per-location fee via Facilio, a competitor) |
| Planon and Archibus: enterprise systems priced by quote (R 34, D 40, P 32) | COMP 17, 19, 20, 136. As in brief 17, no floor-plan claim is put on Planon |
| UpKeep, MaintainX, Limble: about $20 to $75 per technician seat a month; a second system (R 35, D 40, P 33) | BUY 95 (takeaway), BUY 98 (UpKeep $24/$55, own site), BUY 102 (MaintainX $20/$65 annual, $75 monthly), BUY 104 (Limble ~$28/~$69), BUY 115 ("one more system") |
| No new system, no CAD export, no per-seat platform licence, nothing to migrate; works on the JSM requests, statuses and request participants already there; spot saved on the Jira issue (R 37, D 42, P 34, V 11) | What's built: README "How it's built" (issue property, Forge storage, no outside calls), `04-REPORT.md` (location as an issue property), `06-REPORT.md` (request participants). Fits COMP 60, BUY 109 ("instead of… yet another standalone app with a new login") |
| No customers, so no time-saved figures and no quotes (R 41, P 38) | The brief. LOC 5 and 102: no independent study of the time lost |
| Run on a real JSM site with Rovo, every day-one feature with screenshots (R 43, D 11, P 40) | `REPORT.md`, `04`–`10-REPORT.md`; demo site one-atlas-mxlo |
| 120 fps in the queue page, MacBook Pro (R 44, P 41, V 11) | `REPORT.md` (brief 01) |
| 25 labelled "Sample:" requests; Remove deletes exactly those; 266 real requests the same before and after, 0 missing, 0 extra (R 45, P 42) | `05-REPORT.md`, `05-census.log`, `06-REPORT.md`, `14-census.log` |
| 81 tests; 15 safety rules broken on purpose, each caught (R 46) | `09-checks.log`, `05-REPORT.md` (7), `06-REPORT.md` (8); unchanged from before |
| Pricing planned, not live: per JSM agent, not per Jira user; 500 Jira users and 3 JSM agents pays for 3; IT agents on the same site count too (R 58, D 44, P 50) | BUY 74 (ordinary apps bill on the max Jira user count), BUY 75 (Atlassian docs: JSM-only apps can bill per agent, "500 Jira users and 100 JSM agents… pays for only 100"), BUY 85 (inference: a 2–10 agent team pays on agent count). The brief's "3-person team pays for 3 seats" is only true if those are the site's only JSM agents, so the copy says so |
| Facilities already runs in JSM; over 60% of Service Collection customers use it outside IT; the template has no floor-plan view (R 68) | BUY 16, BUY 67 (Q3 FY26 letter), COMP 96 |
| Demand is the open question; 5 to 227 installs; a room dropdown may be enough (P 54, R and D unchanged) | COMP 104, 136, 145, 151; `17-REPORT.md` |
| V 1: "facilities requests come in through JSM… three repeat problems… eight plumbing requests, on two floors" | `08-REPORT.md` (sample office). Beat 1's caption says Sample office |
| V 2: enterprise platforms put requests on floor maps at enterprise prices; nothing on the Marketplace does | COMP 49, 57, 136; COMP 3, 71, 103 (search 2026-12-03); `17-REPORT.md` |

## Left out on purpose

- **"See it in a minute."** Nothing measured how long Load sample office takes (the script says only "up to a minute",
  unmeasured), so the README heading is now "Try it in a few clicks" and the video says "load the sample office".
- **"No CAD files" in the video.** The app needs none today, but your own office isn't loadable yet, so a viewer could
  take it as a promise. The written pitch says "no CAD export" next to the "Not yet" line; the video says "Your own floor
  plan is next" instead.
- **Market size, ROI, minutes saved, customer quotes, the Atlassian $67B figure, the cost-per-year arithmetic** (BUY 114–116):
  none is a measured fact about Office Map.
- **A price.** BUY 116 suggests "a few dollars per agent", an inference. Not used.

## Checks

`node factory/copy-lint.mjs README.md docs/devpost/story.md docs/video/script.md docs/pitch/one-pager.md`:

```
copy-lint: clean
```

`node docs/video/count.mjs`:

```
11 beats, 390 words, 2:36 spoken at 150 wpm, cut ends at 2:58
```

Beat 1: 29 words, 11.6s, 2.4s spare (voice in at 0:02, so it ends at 0:13.6). Beat 2: 46 words, 18.4s, 1.6s spare.
Beat 11: 32 words, 12.8s, 2.2s spare. Beat 4's silence is unchanged. Under 3:00.

Honesty: "request participant" throughout, no votes or +1; statuses are Waiting for support, In progress, Resolved;
insight copy stays "may be one problem" and "worth checking"; pricing and the own-floor-plan step are marked not live;
the owner's background isn't mentioned.
