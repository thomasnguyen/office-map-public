<h1 align="center"><img src="docs/readme/banner.avif" alt="Office Map: the two-floor sample office turns slowly one way and back, every open request pinned to its room" width="880"><br>Office Map</h1>

<p align="center">
  <a href="https://codegeist.devpost.com/"><img src="https://img.shields.io/badge/Codegeist%202026-Business%20Teams-0e9f9f?style=for-the-badge&labelColor=172b4d" alt="Codegeist 2026, Business Teams"></a>
  <a href="app/manifest.yml"><img src="https://img.shields.io/badge/Built%20on-Forge-7aa7f5?style=for-the-badge&labelColor=172b4d&logo=atlassian&logoColor=ffffff" alt="Built on Forge"></a>
  <a href="#5-the-office-map-agent-rovo"><img src="https://img.shields.io/badge/Rovo-Office%20Map%20agent-0e9f9f?style=for-the-badge&labelColor=172b4d" alt="Rovo agent: Office Map agent"></a>
  <a href="#license"><img src="https://img.shields.io/badge/License-MIT-7aa7f5?style=for-the-badge&labelColor=172b4d" alt="License: MIT"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/React-19-24406b?style=for-the-badge&labelColor=172b4d&logo=react&logoColor=7aa7f5" alt="React 19">
  <img src="https://img.shields.io/badge/three.js-r187-24406b?style=for-the-badge&labelColor=172b4d&logo=threedotjs&logoColor=ffffff" alt="three.js r187">
  <img src="https://img.shields.io/badge/React%20Three%20Fiber-9-24406b?style=for-the-badge&labelColor=172b4d&logo=threedotjs&logoColor=7aa7f5" alt="React Three Fiber 9">
  <img src="https://img.shields.io/badge/TypeScript-7-24406b?style=for-the-badge&labelColor=172b4d&logo=typescript&logoColor=ffffff" alt="TypeScript 7">
  <img src="https://img.shields.io/badge/Vite-8-24406b?style=for-the-badge&labelColor=172b4d&logo=vite&logoColor=7aa7f5" alt="Vite 8">
  <img src="https://img.shields.io/badge/Forge-8-24406b?style=for-the-badge&labelColor=172b4d&logo=atlassian&logoColor=ffffff" alt="Forge API 8">
  <img src="https://img.shields.io/badge/Jira%20Service%20Management-24406b?style=for-the-badge&labelColor=172b4d&logo=jira&logoColor=7aa7f5" alt="Jira Service Management">
  <img src="https://img.shields.io/badge/Confluence-24406b?style=for-the-badge&labelColor=172b4d&logo=confluence&logoColor=ffffff" alt="Confluence">
</p>

**Facilities requests on a 3D office map, inside Jira Service Management.**

Office Map shows facilities teams which room keeps breaking. Employees report through the help center; approved room notes carry each fix to the next reporter.

Built on Forge for [Codegeist 2026](https://codegeist.devpost.com/), Apps for Business Teams. [How it was built](#how-it-was-built).

**Judges:** [FOR-REVIEWERS.md](FOR-REVIEWERS.md) has the evidence and limits. Installation: [docs/judges.md](docs/judges.md) or https://officemap-1pt.pages.dev/judges/.

**[Install][install]** · [Video](https://youtu.be/vr1Y4i7yvOM) · [Devpost](https://devpost.com/software/office-map) · [Sales sheet](docs/pitch/one-pager.md)

No site? https://officemap-1pt.pages.dev/preview/ runs on sample data. Floor-plan tracing there replays a recording; no model runs.

![A click on the stacked bathrooms in Repeat problems: the rest of the office turns to glass, a pipe joins Level 2 Bathrooms to Level 1 Bathrooms, the requests drop in, and a card counts 8 plumbing requests, one spot, two floors. Sample data.](docs/readme/repeat-pipe-preview.avif)

### Try it in a minute

1. **[Install][install]** on a Jira Service Management site where you're an admin.
2. Open **Apps › Office Map**, then **Open Office Map** or **Create a Facilities space for me**.
3. Click **Try it with sample data**, then **Take the tour**. This adds 25 requests labelled Sample and one sample room note. **Remove sample requests** takes them out.

<table>
<tr>
<td width="50%"><img src="docs/readme/try-it.avif" alt="An empty map in a new space: one click on Load sample office, and 25 labelled sample requests fill the list and drop onto their rooms. Public preview."></td>
<td width="50%"><img src="docs/readme/tour.avif" alt="Take the tour: step 3 opens Harbour's room panel and its note, step 5 asks the Office Map agent what keeps breaking and the stacked bathrooms light up with their 8 requests. Public preview, sample data."></td>
</tr>
</table>

## Features

Every request shown below is sample data, labelled Sample.

### 1. The queue page

Open requests become pins with their real statuses. **Place on map** saves a missing location on the issue. **Both floors** lifts Level 2 above Level 1 so you can see each room.

![The queue page on the demo site: the open requests list on the left, the 3D office on the right, and 3 repeat problems flagged. Sample data.](docs/img/queue.png)

<table>
<tr>
<td width="50%"><img src="docs/readme/place-on-map.avif" alt="A request with no location: Place on map, a click on the open office, and the pin drops into the room while the request's row gains its place. Public preview, sample data."></td>
<td width="50%"><img src="docs/readme/floor-lift.avif" alt="Both floors: Level 2 lifts off Level 1 and its pins drop in as the walls rise, then Level 2 is shown on its own. Public preview, sample data."></td>
</tr>
</table>

### 2. Repeat problems

Three or more requests of one kind in one room in 90 days get flagged. Stacked rooms count together: 8 plumbing requests along one drain stack in the sample office. The hint says they "may be one problem". It suggests what to check, never a cause.

<table>
<tr>
<td width="50%"><img src="docs/readme/repeat-list.avif" alt="The Repeat problems pill opens the list, and a click on L1 Kitchen flies the camera to the kitchen with its 3 plumbing requests. Public preview, sample data."></td>
<td width="50%"><img src="app/proof/15-shots/2-repeat-problems.png" alt="The Repeat problems panel: L2 Bathrooms with 6 requests and 2 more directly below on Level 1, L1 Harbour with 4, L1 Kitchen with 3. Sample data."></td>
</tr>
</table>

### 3. The help center

Pick a room and problem. If an open request you can already see covers it, **Add me** makes you a request participant. If you can't open a match, its key and summary stay hidden. Only the Facilities help center gets the map.

![On the demo site's help center form, Level 1 Kitchen and Plumbing are picked: the open sample request FAC-2017 "Kitchen tap drips all night" shows up, a click on Add me, and the form says you're now a request participant on FAC-2017. Sample data.](docs/readme/help-center.avif)

<table>
<tr>
<td width="50%"><img src="docs/img/help-center.png" alt="The Facilities help center form with the map panel: a room picked on the 3D office and the kinds of problem below. Sample data."></td>
<td width="50%"><img src="app/proof/21-portal-addme.png" alt="Level 1 Kitchen and Plumbing picked: an open sample request, FAC-1125, may be the same problem, with Add me to FAC-1125. Sample data."></td>
</tr>
</table>

### 4. Room notes

Resolve a request and record the fix. The app drafts a room note; a person approves it. The next reporter sees approved notes before sending. Notes also appear in the room panel and Confluence guide.

<table>
<tr>
<td width="50%"><img src="docs/readme/room-note.avif" alt="A click on Harbour: the camera flies in and the room panel opens on its approved room note about the shared air zone, above the room's requests. Public preview, sample data."></td>
<td width="50%"><img src="docs/readme/resolve-note.avif" alt="Resolve on a Harbour request: the fix is typed, the app drafts it as a room note, and Approve saves it on the room. Public preview, sample data; nothing is saved there."></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="app/proof/15-shots/4-room-panel-with-note.png" alt="Harbour's room panel on the queue page: an approved room note about the shared air zone, and the room's resolved requests. Sample data."></td>
<td width="50%"><img src="app/proof/07-notes-run/06-notes-help-center.png" alt="The help center form: Level 2 Bathrooms picked, Plumbing chosen, and the room's note shown below. Sample data."></td>
</tr>
</table>

### 5. The Office Map agent (Rovo)

"The aircon in Harbour is freezing" finds the open request and offers Add me. "What keeps breaking?" returns repeat problems by room.

The Rovo agent has **11 actions: 6 read, 5 write**, all running as the person asking (`asUser`). Sites without Rovo use **Ask Office Map** on the queue page.

| Read | Write |
|---|---|
| Get repeat problems, open requests, matching requests and approved room notes; draft a room note or contractor brief | Create a request, add the requester as a participant, save a draft room note, save a Confluence page, place a request on the map |

<table>
<tr>
<td width="50%"><img src="docs/readme/rovo-answer.avif" alt="Rovo chat beside the queue on the demo site: &quot;What's been fixed in the kitchen?&quot; is sent, and the Office Map agent answers from the room note: the washer on the kitchen tap was swapped, and 3 plumbing requests make it a repeat problem. Sample data."></td>
<td width="50%"><img src="docs/readme/ask-office-map.avif" alt="Ask Office Map on the queue page, for sites without Rovo: &quot;What keeps breaking?&quot; is asked, the answer names the three repeat problems, and the map visits the stacked bathrooms. Public preview, sample data."></td>
</tr>
</table>

![Rovo chat in Jira answering "What keeps breaking in the office?" with three repeat problems. Sample data.](docs/img/rovo.png)

**Automation:** add a rule by hand to pass new requests to Rovo for an internal note about the room's open requests and past fixes. It uses read actions only. [Setup](docs/setup.md) · [Demo result](docs/img/automation-note.png).

### 6. Confluence

The **Office Map guide** macro puts the live map and known issues on a Confluence page. Without approved room notes, Known issues lists open requests by room.

![A Confluence page with the Office Map guide: the live 3D office, the Harbour room note under Known issues, and what's not working right now. Sample data.](app/proof/15-shots/5-confluence-guide.png)

### 7. Your own office

An admin can [draw rooms](factory/briefs/19-room-builder.md) or [upload a floor-plan picture](factory/briefs/20-plan-upload.md). An outside AI model traces the rooms. Check its work before saving.

![On the public preview: Set up your office, Upload a floor plan, Trace rooms, and the sample floor plan picture comes back as a draft of rooms with their sizes, to check before saving. The preview replays a recorded tracing; no model runs there.](docs/readme/floor-plan-traced.avif)

## Why Office Map exists

"The tap is broken" leaves facilities asking which tap. Repeat faults look like unrelated tickets. Office Map puts that history on the room.

On **2026-12-03**, I searched the Marketplace and found no app putting Jira Service Management requests on an indoor floor plan. A keyword search can miss an app. These sources point to the problem. I found no independent study measuring the time lost.

| Evidence | Sources |
|---|---|
| Facilities teams ask reporters for a location | [Georgetown](https://facilities.georgetown.edu/request/), [Bates](https://www.bates.edu/facility/customer-services/work-orders/), [Montana GSD](https://gsd.mt.gov/CFM/work-orders); [FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges) describes the follow-up, as a vendor |
| Repeat faults need request history | [Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis); a technician's [anecdote](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in) |
| Facilities already uses Jira Service Management | [Facilities template](https://www.atlassian.com/software/jira/templates/facilities-service-management), without a floor-plan view; [Atlassian's non-IT usage report](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26) |
| Users have asked for indoor maps | Community requests for [floor maps with pins](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580) and [building plans](https://community.atlassian.com/forums/Jira-Service-Management/Is-it-possible-to-create-a-building-plan-visually-in-Jira/qaa-p/3150284) |
| Other tools are separate platforms | [ServiceNow](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb12) and [partner overview](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview); [ServiceChannel](https://facilio.com/blog/servicechannel-pricing), [UpKeep](https://www.upkeep.com/), [MaintainX and Limble](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble) |

## How it was built

React, three.js and React Three Fiber in Forge Custom UI. The issue property `officeMap.location` makes rooms searchable in JQL: `officeMapRoom = "l1-harbour"`. Room notes use Forge storage.

**Requests and notes stay in Atlassian.** Uploaded floor-plan pictures go to Llama 4 Scout on Cloudflare Workers AI through a Forge queue consumer. That outside call makes the app ineligible for Runs on Atlassian.

Coding agents built it one brief at a time: [factory rules](factory/FACTORY.md), [coordinator loop](factory/playbooks/overnight.md), [model roles](factory/lib.mjs).

| Build evidence | Where to check |
|---|---|
| 45 briefs; 222 unit tests | [Briefs](factory/briefs), [roadmap](factory/roadmap.md), [tests](app/test) |
| 10 gate checks, 8 blocking; one deployment lane at a time | [Checks](factory/checks.json), [judge path](app/e2e/judge-path.mjs), [environment lock](factory/envlock.mjs) |
| 26 browser scripts; 42 reports and 956 screenshots | [Scripts](app/e2e), [proof](app/proof) |
| 266 real requests unchanged after sample runs | [First census](app/proof/05-census.log), [later census](app/proof/14-census.log), [help center report](app/proof/21-REPORT.md) |
| Sample-removal and visibility rules tested by breaking them | [Sample tests](app/proof/05-REPORT.md), [help center tests](app/proof/06-REPORT.md) |
| 120 fps observed on a MacBook Pro in the queue page | [Measurement](app/proof/REPORT.md) |

<!-- Counts as of 2026-12-18. Recount: the commands are in app/proof/23-REPORT.md and FOR-REVIEWERS.md. -->

**Limits:** the help center check still needs a real customer account test. Saving notes and Confluence pages from Rovo has unit tests only. Automation ran on one demo request, not real traffic. Rovo dropped "may be" once, though it named no cause. Room-note authors display as "Facilities".

The build had gaps too: two-model review covered only 5 briefs before reviews got lighter; some had none. The scene scored at best 7/10 ([design brief](factory/briefs/22-scene-nine.md)). Full evidence: [FOR-REVIEWERS.md](FOR-REVIEWERS.md).

## What's next

**Demand isn't proven.** Map and booking apps I found had 5 to 227 installs ([Marketplace](https://marketplace.atlassian.com/apps/1231234/maps-locations-and-territories-for-service-desks), checked 2026-12-03). A one-floor office may only need a room dropdown. Next: talk to facilities managers using Jira Service Management and test real offices.

**Early interest.** I asked people who handle office operations and facilities requests on LinkedIn whether they'd use Office Map. Four replied. Interest, not customers yet.

| Who | Role | What they said |
|---|---|---|
| Luis | Facilities Technician | "I’d use it for repeat calls. We sent someone out twice for the same leak because the second ticket looked like a new issue." |
| Avery | Workplace Operations Lead | "Yep, I’d pull this up before our weekly maintenance check-in. Took me a sec to find the old requests, but that’s the part I’d use most." |
| Maya | Office Coordinator | "yeah id use it. “sink leaking” is not much help when we have 3 kitchens lol" |
| Anonymous | Not given | "I’d try it. We already require a location in Jira, but people enter “upstairs” and “second floor” for the same place. Picking a room would help. Who updates the map when a room gets renamed?" |

**Pricing is planned, not live:** per Jira Service Management agent, including IT agents on the same site. The price isn't set; there is no Marketplace listing. [Billing rules](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps).

## Run it locally

Use Node 24 and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), logged in with `forge login`.

```bash
cd app
npm install
npm run dev          # sample-data preview
npm test
npm run typecheck && npm run build
```

For your own site, register a copy first; the manifest's app ID is ours:

```bash
forge register
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
forge install --site <your-site>.atlassian.net --product confluence -e development   # optional
```

Browser checks: `npm run e2e:browsers`, `npm run e2e:session`, then `npm run e2e:selftest` or `npm run e2e:judge`. The [feature map](docs/feature-map.md) lists [drive commands](app/e2e/drive.mjs). Site-writing scripts delete only what they created.

## Project map

`app/src/` holds resolvers; `app/static/office-map/src/` holds the UI. Tests, browser scripts and evidence live in `app/test/`, `app/e2e/` and `app/proof/`. Setup and submission docs are in `docs/`; build briefs are in `factory/`.

### Keeping it running for judging

Judging runs Jan 5 to Feb 3, 2027. Keep install sharing, the `officemap-ai-proxy` Worker and https://officemap-1pt.pages.dev/ running. Don't rotate `AI_PROXY_TOKEN` before Feb 4, 2027.

## License

MIT, see [LICENSE](LICENSE). The sample office and every request in it are invented.

[install]: https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence
