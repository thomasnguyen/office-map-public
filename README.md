<h1 align="center"><img src="docs/readme/banner.avif" alt="Office Map: the two-floor sample office turns slowly one way and back, every open request pinned to its room" width="880"><br>Office Map</h1>

<p align="center">
  <a href="https://codegeist.devpost.com/"><img src="https://img.shields.io/badge/Codegeist%202026-Business%20Teams-0e9f9f?style=for-the-badge&labelColor=172b4d" alt="Codegeist 2026, Business Teams"></a>
  <a href="app/manifest.yml"><img src="https://img.shields.io/badge/Built%20on-Forge-7aa7f5?style=for-the-badge&labelColor=172b4d&logo=atlassian&logoColor=ffffff" alt="Built on Forge"></a>
  <a href="#5-the-office-map-agent-rovo"><img src="https://img.shields.io/badge/Rovo-Office%20Map%20agent-0e9f9f?style=for-the-badge&labelColor=172b4d" alt="Rovo agent: Office Map agent"></a>
  <a href="#license"><img src="https://img.shields.io/badge/License-DRAFT-7aa7f5?style=for-the-badge&labelColor=172b4d" alt="License: not chosen yet"></a>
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

**See every facilities request on a 3D map of your office, inside the Jira Service Management queue you already use.**

Office Map is for the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management. It puts each request on a 3D model of the office, flags rooms where the same kind of problem keeps coming back, and keeps what fixed a room as a room note the next reporter sees. Employees report in the help center they already know. A Rovo agent, the **Office Map agent**, answers "what keeps breaking?" by room.

Built on Forge for [Codegeist 2026](https://codegeist.devpost.com/), in the Business Teams category. An overnight factory of Claude agents built it from 24 one-page briefs. Scripts check the app on a real Jira site, and other models review the work ([how it was built](#how-it-was-built)).

Judging? Start with [FOR-REVIEWERS.md](FOR-REVIEWERS.md): video, preview, install, and the files that back each claim, on one page. To install it on your own site, follow [docs/judges.md](docs/judges.md) (also public at https://officemap-1pt.pages.dev/judges/).

**[Install][install]** · DRAFT: Video · DRAFT: Devpost · [Sales sheet](docs/pitch/one-pager.md)

No site handy? Preview the 3D office: https://officemap-1pt.pages.dev/preview/ (a preview with sample data, nothing to install; the real app runs inside Jira Service Management).

![A click on the stacked bathrooms in Repeat problems: the rest of the office turns to glass, a pipe joins Level 2 Bathrooms to Level 1 Bathrooms, the requests drop in, and a card counts 8 plumbing requests, one spot, two floors. Sample data.](docs/readme/repeat-pipe-preview.avif)

### Try it in a minute

1. **[Install it][install]** on a Jira Service Management site where you're an admin.
2. Open **Apps › Office Map**. Click **Open Office Map** on a service space, or **Create a Facilities space for me** if the site has none. Then click **Try it with sample data**. It adds 25 made-up requests, each labelled Sample, and one sample room note. **Remove sample requests** takes them all out again.
3. Click the five steps of **Take the tour**: both floors, the repeat problem, a room note, the help center's report form, and "What keeps breaking in the office?" asked for you.

<table>
<tr>
<td width="50%"><img src="docs/readme/try-it.avif" alt="An empty map in a new space: one click on Load sample office, and 25 labelled sample requests fill the list and drop onto their rooms. Public preview."></td>
<td width="50%"><img src="docs/readme/tour.avif" alt="Take the tour: step 3 opens Harbour's room panel and its note, step 5 asks the Office Map agent what keeps breaking and the stacked bathrooms light up with their 8 requests. Public preview, sample data."></td>
</tr>
</table>

### Keeping it running for judging

Judging runs Jan 5 to Feb 3, 2027. Until then these stay up: the production install and its sharing (the install link
above), the `officemap-ai-proxy` Worker and its token, and the Pages site with the privacy page and the judges' guide
(https://officemap-1pt.pages.dev/). Don't rotate `AI_PROXY_TOKEN` or stop sharing the app before Feb 4, 2027.

## Why Office Map exists

Facilities requests already run in Jira Service Management. What a list can't show is where they are.

1. **Requests say what broke, not where.** University facilities pages tell people to give the building, floor and room ([Georgetown](https://facilities.georgetown.edu/request/), [Bates](https://www.bates.edu/facility/customer-services/work-orders/), [Montana GSD](https://gsd.mt.gov/CFM/work-orders)), which I read as a sign people often leave them out. A facilities software vendor puts it plainly: requests "that simply state that a tap is broken, but don't specify a location... will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges); a vendor, not a study). I found no independent study that measures the time lost, so I don't quote one.
2. **Repeat problems hide in a list.** Maintenance teams already hunt for "bad actor" assets that keep failing, by going through their work-order history ([Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis)). One technician at a large tech office noticed about ten broken-toilet-seat work orders over six years, all in the women's restrooms, from memory, not from a tool ([r/maintenance](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in)).
3. **Facilities already runs in JSM.** Atlassian ships a free Facilities template for JSM ([Atlassian](https://www.atlassian.com/software/jira/templates/facilities-service-management)), and says over **60%** of its Service Collection customers use it for work outside IT ([Q3 FY26 letter](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)). The template has no floor-plan view.
4. **People have asked for it.** On the Atlassian Community, one JSM user wanted a "map view of each floor and able to drop a little pin of where the issue is". The reply: "I don't know any solutions on the Atlassian Marketplace" ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)). Another wanted a building plan of their rooms "without an app" and was pointed to the Assets schema graph ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Is-it-possible-to-create-a-building-plan-visually-in-Jira/qaa-p/3150284)).
5. **Nothing on the Marketplace does it.** On 2026-12-03 I searched the Atlassian Marketplace for "floor plan", "floor map", "office map", "indoor map", "facilities", "3D" and more. I found street-map apps and desk-booking floor plans, but no app that puts JSM requests on an indoor floor plan. A keyword search can miss a brand-new app.
6. **The tools that do it are separate platforms.** ServiceNow Workplace Service Delivery lets employees "report a workplace issue using the floor map" ([ServiceNow Store](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb12)); a ServiceNow partner says it needs fulfiller licences, "the priciest seats ServiceNow sells", and a floor plan exported from AutoCAD, one file per floor ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)). ServiceChannel is priced per location ([Facilio](https://facilio.com/blog/servicechannel-pricing)). Planon and Archibus are priced by quote. UpKeep, MaintainX and Limble charge about **$20 to $75** per technician seat a month, and bring a second system for employees to learn ([UpKeep](https://www.upkeep.com/), [rfp.wiki](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble)).

What Office Map does with this:

- **Put the place on the request.** Employees click the spot on the help center form. The spot is saved on the Jira issue itself, so JQL can find it.
- **Show the room that keeps breaking.** Three or more requests of one kind in one room in 90 days are flagged. Rooms stacked on two floors are flagged together as "may be one problem". The hint says what's worth checking, never the cause.
- **No new system.** Employees use your help center, facilities use your queue. No CAD export, no per-seat platform licence, nothing to migrate: the requests, statuses and request participants are the ones already in JSM.

## Features

Facilities work on the queue page. Employees work on the help center form. Everyone else reads the Confluence guide or asks Rovo.

| | |
|---|---|
| **The map is the queue** | Every open request is a pin on a 3D model of the office, with its real JSM status: Waiting for support, In progress, Resolved. |
| **Repeat problems by room** | Rooms with three or more requests of one kind in 90 days are flagged, and rooms stacked on two floors are flagged together. |
| **Already reported?** | On the help center form, a person clicks the room and the kind of problem. If an open request they can already see covers it, they click **Add me** and become a request participant instead of raising a duplicate. |
| **What fixed it last time** | When a request is resolved, facilities say what fixed it. A person approves the room note, and the next person who reports in that room sees it. |

All requests in the screenshots below are sample data, made by **Load sample office**, on an Atlassian demo site with JSM and Rovo.

### 1. The queue page

- **Pins are real requests.** The app reads the queue page's project as the signed-in agent and shows each request's own JSM status.
- **Place on map.** A request with no location gets **Place on map**. Click the floor and the spot is saved on the issue as the property `officeMap.location`, so it survives a reload and JQL can find it: `officeMapRoom = "l1-harbour"`.
- **Both floors.** Level 2 lifts off Level 1. Room shading counts open requests per room.
- **Load sample office.** A fresh site has an empty map. The button raises 25 sample requests through JSM's own request API, so they are real help center requests and **Add me** works on them in a demo. Each has "Sample:" in the summary and the `office-map-sample` label, and 11 move to a Done status through your own workflow. **Remove sample requests** asks first, then deletes a request only if the app made it, it still has the label and its summary still starts with "Sample:".

![The queue page on the demo site: the open requests list on the left, the 3D office on the right, and 3 repeat problems flagged. Sample data.](docs/img/queue.png)

<table>
<tr>
<td width="50%"><img src="docs/readme/place-on-map.avif" alt="A request with no location: Place on map, a click on the open office, and the pin drops into the room while the request's row gains its place. Public preview, sample data."></td>
<td width="50%"><img src="docs/readme/floor-lift.avif" alt="Both floors: Level 2 lifts off Level 1 and its pins drop in as the walls rise, then Level 2 is shown on its own. Public preview, sample data."></td>
</tr>
</table>

### 2. Repeat problems

- **By room.** Three or more requests of one kind in one room in 90 days. The sample office has three: Level 2 Bathrooms (plumbing), Level 1 Harbour (heating and cooling) and Level 1 Kitchen (plumbing).
- **Stacked rooms.** When bathrooms on two floors both have plumbing requests, the hint says they "may be one problem" and it's worth a plumber checking the drain stack. Click it and everything outside that column turns to glass, a pipe joins the two rooms, and their requests drop back in, oldest first.

<table>
<tr>
<td width="50%"><img src="docs/readme/repeat-list.avif" alt="The Repeat problems pill opens the list, and a click on L1 Kitchen flies the camera to the kitchen with its 3 plumbing requests. Public preview, sample data."></td>
<td width="50%"><img src="app/proof/15-shots/2-repeat-problems.png" alt="The Repeat problems panel: L2 Bathrooms with 6 requests and 2 more directly below on Level 1, L1 Harbour with 4, L1 Kitchen with 3. Sample data."></td>
</tr>
</table>

### 3. The help center

- **Where is it?** A map panel on the Facilities help center's form. Click the room, pick the kind (Plumbing, Heating & cooling, Electrical and so on).
- **Already reported.** If an open request of that kind is in that room and the person can already open it in the help center, the panel shows it with **Add me**. If they can't open it, the panel only says "An open request about this in this room may already cover it." No key, no summary.
- **Only on Facilities.** Other help centers get no map.

![On the demo site's help center form, Level 1 Kitchen and Plumbing are picked: the open sample request FAC-2017 "Kitchen tap drips all night" shows up, a click on Add me, and the form says you're now a request participant on FAC-2017. Sample data.](docs/readme/help-center.avif)

<table>
<tr>
<td width="50%"><img src="docs/img/help-center.png" alt="The Facilities help center form with the map panel: a room picked on the 3D office and the kinds of problem below. Sample data."></td>
<td width="50%"><img src="app/proof/21-portal-addme.png" alt="Level 1 Kitchen and Plumbing picked: an open sample request, FAC-1125, may be the same problem, with Add me to FAC-1125. Sample data."></td>
</tr>
</table>

### 4. Room notes

- **Written when it's fixed.** When facilities resolve a request from the room panel, the app drafts a room note on what fixed it. A person saves it as a draft or approves it. Reporters only ever see approved notes.
- **Shown where it helps.** On the room panel, on the help center form once someone picks that room and kind, and in the Confluence guide's Known issues.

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

Ask it in Rovo chat, or click **Ask Office Map** on the queue page. Every action runs as the person asking. Sites without Rovo get the same answers in a panel on the map.

| Action | Does |
|---|---|
| get-repeat-problems | Rooms with repeat problems, and stacked rooms across floors |
| get-open-requests | Open requests in a room, on a floor, or across the office |
| find-matching-request | An open request of the same kind in the room, and the room's note |
| get-room-notes | Approved room notes only |
| draft-room-note, draft-contractor-brief | Drafts only; nothing is saved |
| create-request | Raises a request pinned to the room |
| add-participant | Adds the person asking as a request participant |
| save-room-note | Saves a note as a draft; facilities approve it on the queue page |
| save-confluence-page | Saves a page to a space named like Workplace or Facilities, else the first shared space |

With the sample office loaded, Rovo answered "What keeps breaking in the office?" on the demo site with three repeat problems: Level 2 Bathrooms (8 plumbing requests, 6 on Level 2 and 2 directly below on Level 1), Level 1 Harbour (4, heating and cooling) and Level 1 Kitchen (3, plumbing). Asked "The aircon in Harbour is freezing", it found the open sample request and offered to add me as a request participant.

<table>
<tr>
<td width="50%"><img src="docs/readme/rovo-answer.avif" alt="Rovo chat beside the queue on the demo site: &quot;What's been fixed in the kitchen?&quot; is sent, and the Office Map agent answers from the room note: the washer on the kitchen tap was swapped, and 3 plumbing requests make it a repeat problem. Sample data."></td>
<td width="50%"><img src="docs/readme/ask-office-map.avif" alt="Ask Office Map on the queue page, for sites without Rovo: &quot;What keeps breaking?&quot; is asked, the answer names the three repeat problems, and the map visits the stacked bathrooms. Public preview, sample data."></td>
</tr>
</table>

![Rovo chat in Jira answering "What keeps breaking in the office?" with three repeat problems. Sample data.](docs/img/rovo.png)

**Rovo in Automation.** A flow, "Office Map agent: note on new requests", runs on the demo site. Every new Facilities request gets an internal note from the agent: anything like it already open, and the room's note. In Automation the agent may only use its read actions. Tested on the demo site on 2026-12-04: a new request about Harbour got an internal note from "Automation for Jira" about 10 seconds later, reading "Nothing like this is open in Harbour. No room notes on Level 1 Harbour yet." ([screenshot](docs/img/automation-note.png)). The test request was deleted afterwards. Setup steps: [docs/setup.md](docs/setup.md).

### 6. Confluence

The **Office Map guide** macro puts the live map on a Confluence page with Known issues, "Not working right now", "Where things are" and "New here?". With no approved notes, Known issues lists open requests by room, and a room with two or more gets "May be one problem, worth checking."

![A Confluence page with the Office Map guide: the live 3D office, the Harbour room note under Known issues, and what's not working right now. Sample data.](app/proof/15-shots/5-confluence-guide.png)

### 7. Your own office

The app starts on a sample office with two floors. Under **Set up your office**, an admin draws their own floors and rooms in the room builder ([brief 19](factory/briefs/19-room-builder.md)), or uploads a picture of a floor plan and checks the rooms a vision model traces from it before saving ([brief 20](factory/briefs/20-plan-upload.md)).

![On the public preview: Set up your office, Upload a floor plan, Trace rooms, and the sample floor plan picture comes back as a draft of rooms with their sizes, to check before saving. The preview replays a recorded tracing; no model runs there.](docs/readme/floor-plan-traced.avif)


## How it was built

Office Map was built by an overnight factory of agents, one brief at a time. The rules are in [`factory/FACTORY.md`](factory/FACTORY.md), and the coordinator's loop is in [`factory/playbooks/overnight.md`](factory/playbooks/overnight.md).

| What | Count | Where |
|---|---|---|
| Briefs | 45 one-page briefs, each ending in "Done when" lines | [`factory/briefs`](factory/briefs) |
| Roadmap | 46 rows done | [`factory/roadmap.md`](factory/roadmap.md) |
| Models | 5: Claude Opus 5.5, Sonnet 5.5, Fable 5.2 and Haiku 5.5, and Astra (gpt-6-astra) on OpenAI | [`factory/lib.mjs`](factory/lib.mjs) |
| Two-family review rounds | 8, on 5 briefs, with 4 split votes settled by Fable | review notes in [`factory/briefs`](factory/briefs) |
| Scripted gate | 10 checks per lane, 8 of them blocking: install, typecheck, build, `forge lint`, unit tests, deploy, the real-site judge path and the help center panel | [`factory/checks.json`](factory/checks.json) |
| Unit tests | 222, all passing | [`app/test`](app/test) |
| Browser scripts | 26, from the judge path on the real site to the census that counts real requests before and after | [`app/e2e`](app/e2e) |
| Proof | 42 reports and 956 screenshots | [`app/proof`](app/proof) |

<!-- Counts as of 2026-12-18. Recount: the commands are in app/proof/23-REPORT.md and FOR-REVIEWERS.md. -->

How a change gets proven:

- **Briefs end in lines a screenshot or a check can settle.** "Done when: on the demo site, Remove sample requests deletes only the app's requests" is a line a reviewer can fail.
- **The gate runs on a real Jira site.** Each lane deploys to Forge's development environment, upgrades the install on the demo site, and the [judge path](app/e2e/judge-path.mjs) clicks through the queue page with screenshots.
- **One lane on the site at a time.** Lanes share the development environment, so [`envlock.mjs`](factory/envlock.mjs) holds a lock from deploy to the end of the real-site run.
- **Agents get around fast.** The [feature map](docs/feature-map.md) says how to reach each shipped feature, with a [`drive.mjs`](app/e2e/drive.mjs) command for each.
- **Real data stays as it was.** The demo site's Facilities project has **266** real requests. After the sample office, help center and feature-map runs, a read-only count found the same 266 by key, 0 missing, 0 extra and 0 left labelled `office-map-sample` ([`05-census.log`](app/proof/05-census.log), [`06-REPORT.md`](app/proof/06-REPORT.md), [`14-census.log`](app/proof/14-census.log), [`21-REPORT.md`](app/proof/21-REPORT.md)).
- **Safety rules are tested by breaking them.** For the sample office and the help center check, each safety rule was broken on purpose and a test had to fail: 7 rules for the sample office, 8 for the help center ([`05-REPORT.md`](app/proof/05-REPORT.md), [`06-REPORT.md`](app/proof/06-REPORT.md)).
- **120 fps.** The in-app counter read 120 frames a second inside the Jira queue page, on a MacBook Pro ([`REPORT.md`](app/proof/REPORT.md)).

### The crew

The **Lead** (Claude Opus) writes the briefs and builds the hard ones. **Builders** (Claude Sonnet) take the rest, and Claude Fable builds anything tagged `ui`. Each brief gets its own git worktree, a lane, and a worker in its own tab that the owner can open and read. When the worker reports, the coordinator runs the scripted gate, then sends the lane to review. For the first briefs, Opus and Astra judged the same evidence without seeing each other, line by line against "Done when", and Fable settled a split. Partway through the first night, the owner switched the factory to speed mode: one Opus reviewer at a hackathon bar, and Astra scoring the 3D scene's screenshots out of 10 (15 critiques in [`app/proof`](app/proof)). A lane that passes is merged to main, and a digest email tells the owner what closed and what's waiting on them.

### What fell short

- **The two-family review didn't last the night.** 8 rounds on 5 briefs, then speed mode took Astra off the review. Eight briefs record a speed-mode merge, and five merged briefs (13, 14, 16, 17, 18) have no review recorded at all.
- **The 3D scene sits at 7 out of 10.** Astra scored both design passes 7/10. Briefs 11 and 15 aimed for 8; [brief 22](factory/briefs/22-scene-nine.md) aims for 9 and is still running.
- **The first real-site run of Load sample office failed.** A wrong import of `@forge/resolver` broke every storage call. It failed before creating anything, and the count afterwards showed the site unchanged. A test now loads the file the way Node does.
- **Rovo dropped a hedge.** The action said the stacked bathrooms "may be one problem". Rovo's answer left that phrase out. It still named no cause.
- **Not run as a real customer.** The help center check was proven as an admin, who can open every request. The "can't see it" path is proven by unit tests and a labelled local preview.
- **Not live yet:** saving a room note or a Confluence page from Rovo is covered by unit tests only. The Automation note has run once, on a test request; it hasn't met real traffic. A room note's author shows as "Facilities", not the approver's name.

## What's next

**Demand is the open question.** Every map or booking app for JSM I found has a small install count, 5 to 227 ([Marketplace](https://marketplace.atlassian.com/apps/1231234/maps-locations-and-territories-for-service-desks), checked 2026-12-03). That could mean the gap is real, or that few teams want a map. I found no figure for how many JSM customers run a facilities project, and a one-floor office may be fine with a room dropdown. So the next step is talking to facilities managers who run their requests in JSM, and finding out whether they'd use this every day.

**Early interest.** I asked on LinkedIn whether people would use it. Four replied. Interest, not customers yet.

| Who | Role | What they said |
|---|---|---|
| Luis | Facilities Technician | "I’d use it for repeat calls. We sent someone out twice for the same leak because the second ticket looked like a new issue." |
| Avery | Workplace Operations Lead | "Yep, I’d pull this up before our weekly maintenance check-in. Took me a sec to find the old requests, but that’s the part I’d use most." |
| Maya | Office Coordinator | "yeah id use it. “sink leaking” is not much help when we have 3 kitchens lol" |
| Anonymous | Not given | "I’d try it. We already require a location in Jira, but people enter “upstairs” and “second floor” for the same place. Picking a room would help. Who updates the map when a room gets renamed?" |

Then:

- **Pricing, planned, not live.** Per JSM agent, not per Jira user. A company with 500 Jira users and 3 JSM agents, all in facilities, pays for 3 seats; if IT agents work in JSM on the same site, they count too. Atlassian lets apps that only use JSM bill this way ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). The price isn't set, and the app isn't on the Marketplace yet.

## Run it locally

Needs Node 24 (the version the gate runs) and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), logged in with `forge login`.

```bash
cd app
npm install
npm run dev          # the office outside Jira, on sample data
npm test             # unit tests
npm run typecheck && npm run build
```

To put it on your own Atlassian site, register a copy under your account first (the app id in `manifest.yml` is ours):

```bash
forge register
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
forge install --site <your-site>.atlassian.net --product confluence -e development   # optional
```

The real-site scripts need a saved browser login:

```bash
npm run e2e:browsers   # Playwright's Chromium
npm run e2e:session    # log in once, saves the session
npm run e2e:selftest   # checks the scripts without touching a site
npm run e2e:judge      # the judge path, with screenshots
```

[docs/feature-map.md](docs/feature-map.md) lists every `drive.mjs` action. Anything that writes to the site deletes only what it created.

## Project map

```
app/
  manifest.yml                 the Forge modules: queue page, help center panel, Confluence macro, Rovo agent
  src/                         resolvers: sample office, help center, notes, Rovo actions, guide
  static/office-map/src/       the Custom UI: scene/, ui/, portal/, data/, insights.ts
  test/                        npm test
  e2e/                         scripts that drive the real site
  proof/                       what each brief proved, with screenshots
docs/                          judges' setup, feature map, setup, sales sheet, research, Devpost draft
factory/                       the overnight factory: briefs, roadmap, gate, review, rules
```

## License

DRAFT: no license chosen yet. Until there is one, all rights are reserved.

[install]: https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence
