# Office Map

**See every facilities request on a 3D map of your office, inside the Jira Service Management queue you already use.**

For the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management. Your JSM admin installs it. Employees keep reporting in the help center they know, and a Rovo agent, the **Office Map agent**, answers "what keeps breaking?" by room.

DRAFT: install link · video link · Devpost link

![queue page](docs/img/queue.png) <!-- TODO swap after 11/15 -->

## The problem

- **"The tap is broken."** Which tap? Someone writes back to ask, or walks the floor to find it.
- **The same room breaks again, and nobody sees it.** In a list, six plumbing requests in one set of bathrooms look like six separate jobs.
- **The same problem gets reported twice.** A JSM user on the Atlassian Community asked for a floor map that shows what's already reported, to cut duplicate tickets.

## What you get on day one

- **Every request on a 3D map of your office**, in the JSM queue page your team already works in. A pin per open request, with its real JSM status: Waiting for support, In progress, Resolved.
- **Employees click the spot.** On the help center form they click the room and pick the kind of problem. If it's already reported, and they can already open that request, they see it and click **Add me** to become a request participant instead of raising a duplicate.
- **Repeat problems by room.** Three or more requests of one kind in one room in 90 days are flagged. Rooms stacked on two floors with the same problem are flagged together as "may be one problem". The hint says what's worth checking, never the cause.
- **A room note.** When facilities resolve a request, they say what fixed it. A person approves the note, and the next person who reports a problem in that room sees it.
- **Rovo answers "what keeps breaking?"** The Office Map agent reads the same queue. It also checks for an open request before anyone raises a second one. Sites without Rovo get the same answers in a panel on the map.
- **A Confluence page for the whole office.** The **Office Map guide** macro shows the live map and what's not working right now.

**Not yet: your own floor plan.** Today the app draws one sample office, two floors, defined in the code. Loading your own plan is the next thing to build, and the first thing a real office needs.

## Why not a separate facilities platform

Putting requests on a floor plan isn't new. The tools that do it are separate platforms, sold on quotes, per seat or per site:

- **ServiceNow Workplace Service Delivery** lets employees "report a workplace issue using the floor map" ([ServiceNow Store](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb12)). A ServiceNow partner says it needs fulfiller licences, "the priciest seats ServiceNow sells", and a floor plan exported from AutoCAD, one file per floor ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)).
- **ServiceChannel** puts work orders on a map of each location, priced per location ([ServiceChannel](https://servicechannel.com/blog/see-your-facilities-in-a-whole-new-way-with-servicechannel-spaces), [Facilio](https://facilio.com/blog/servicechannel-pricing)).
- **Planon and Archibus** are enterprise workplace systems with prices you get from a sales call ([Planon](https://planonsoftware.com/us/software/iwms/asset-maintenance-management), [Archibus](https://help.archibus.com/user_en/Subsystems/webc/Content/background_gen/space_hier.htm)).
- **Maintenance tools** like UpKeep, MaintainX and Limble charge about $20 to $75 per technician seat a month, and bring a second system for employees to learn ([UpKeep](https://www.upkeep.com/), [rfp.wiki](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble)).

Office Map asks for none of that. No new system: employees use your help center, facilities use your queue. No CAD export. No per-seat platform licence. Nothing to migrate: the requests, statuses and request participants are the ones already in JSM, and a request's spot is saved on the Jira issue itself.

## Proof

Only what was measured. There are no customers yet, so there are no time-saved figures and no quotes.

- **Run on a real JSM site.** Every feature above was run on an Atlassian demo site with JSM and Rovo, with screenshots in `app/proof/`.
- **120 fps.** The in-app counter read 120 frames a second inside the Jira queue page, on a MacBook Pro.
- **The sample office cleans up after itself.** **Load sample office** adds 25 requests, each starting "Sample:" and labelled. **Remove sample requests** deletes only those. The site's 266 real Facilities requests were the same before and after, 0 missing, 0 extra.
- **81 tests.** For the sample office and the help center check, I broke each safety rule on purpose, 15 in all, and a test caught every one.

## Try it in a few clicks

1. Open Jira, the Facilities space, **Queues › Office Map**. The office loads with a pin for each open request.
2. If the map is empty, click **Load sample office**. It adds 25 made-up requests, each starting "Sample:", and **Remove sample requests** takes them out again.
3. Click **Both floors**. Level 2 lifts off Level 1.
4. Click **Ask Office Map** and pick "What keeps breaking in the office?" With the sample office loaded, click the Level 2 Bathrooms line in the answer. The rest of the office turns to glass, and a pipe joins those bathrooms to the Level 1 bathrooms directly below.
5. Open the Facilities help center, **Report a maintenance issue**, and click the Kitchen on the map.

## Pricing

**Planned, not live.** Priced per JSM agent, not per Jira user. A company with 500 Jira users and 3 JSM agents, all in facilities, pays for 3 seats. If IT agents work in JSM on the same site, they count too. Atlassian lets apps that only use JSM bill this way ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). The price isn't set, and the app isn't on the Marketplace yet.

Built on Forge for Codegeist 2026, Business Teams category, with a Rovo agent. A one-page sales sheet: [docs/pitch/one-pager.md](docs/pitch/one-pager.md).

## Why

The research behind the problem, and behind the gap:

- **Requests say what broke, not where.** University facilities pages tell people to give the building, floor and room ([Georgetown](https://facilities.georgetown.edu/request/), [Bates](https://www.bates.edu/facility/customer-services/work-orders/), [Montana GSD](https://gsd.mt.gov/CFM/work-orders)), which I read as a sign people often leave them out. A facilities software vendor puts it plainly: requests "that simply state that a tap is broken, but don't specify a location... will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges); a vendor, not a study). I didn't find an independent study that measures the time lost, so I won't quote one.
- **Repeat problems hide in a list.** Maintenance teams already hunt for "bad actor" assets that keep failing, by going through their work-order history ([Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis)). One technician at a large tech office noticed about ten broken-toilet-seat work orders over six years, all in the women's restrooms, from memory, not from a tool ([r/maintenance](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in)).
- **Facilities already runs in JSM.** Atlassian ships a free Facilities template for JSM ([Atlassian](https://www.atlassian.com/software/jira/templates/facilities-service-management)), and says over 60% of its Service Collection customers use it for work outside IT ([Q3 FY26 letter](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)). The template has no floor-plan view.
- **Nothing on the Atlassian Marketplace does it.** On 2026-12-03 I searched the Marketplace for "floor plan", "floor map", "office map", "indoor map", "facilities", "3D" and more. I found street-map apps and desk-booking floor plans, but no app that puts JSM requests on an indoor floor plan. A keyword search can miss a brand-new app.
- **People have asked for it.** On the Atlassian Community, one JSM user wanted a "map view of each floor and able to drop a little pin of where the issue is". The reply: "I don't know any solutions on the Atlassian Marketplace" ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)). Another wanted a building plan of their rooms "without an app" and was pointed to the Assets schema graph ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Is-it-possible-to-create-a-building-plan-visually-in-Jira/qaa-p/3150284)).

## What it does, in detail

### The queue page

- **Pins are real requests.** The app reads the queue page's project as the signed-in agent and shows each request's own JSM status: Waiting for support, In progress, Resolved.
- **Place on map.** A request with no location gets **Place on map**. Click the floor and the spot is saved on the issue as the property `officeMap.location`, so it survives a reload and JQL can find it: `officeMapRoom = "l1-harbour"`.
- **Both floors.** Level 2 lifts off Level 1. When bathrooms stacked on two floors both have plumbing requests, the hint says they "may be one problem". Click it and everything outside that column turns to glass, a pipe joins the two rooms, and their requests drop back in, oldest first.
- **Load sample office.** A fresh site has an empty map. The button creates 25 sample requests in your project, each with "Sample:" in the summary and the `office-map-sample` label, and moves 11 to a Done status through your own workflow. **Remove sample requests** asks first, then deletes a request only if the app made it, it still has the label and its summary still starts with "Sample:".

![both floors](docs/img/both-floors.png) <!-- TODO swap after 11/15 -->

### The help center

- **Where is it?** A map panel on the Facilities help center's form. Click the room, pick the kind (Plumbing, Heating & cooling, Electrical and so on).
- **Already reported.** If an open request of that kind is in that room and the person can already open it in the help center, the panel shows it with **Add me**. If they can't open it, the panel only says "An open request about this in this room may already cover it." No key, no summary.
- **Room notes show here.** Once they pick a room and a kind, the room's newest approved note appears.
- **Only on Facilities.** Other help centers get no map.

![help center](docs/img/help-center.png) <!-- TODO swap after 11/15 -->

### Office Map agent (Rovo)

Ask it in Rovo chat, or click **Ask Office Map** on the queue page. Every action runs as the person asking.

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

With the sample office loaded, Rovo answered "What keeps breaking in the office?" on the demo site with three repeat problems: Level 2 Bathrooms (8 plumbing requests, 6 on Level 2 and 2 directly below on Level 1), Level 1 Harbour (4, heating and cooling) and Level 1 Kitchen (3, plumbing). Asked "The aircon in Harbour is freezing", it found the open sample request and offered to add me as a request participant. Those requests are sample data.

![rovo](docs/img/rovo.png) <!-- TODO swap after 11/15 -->

DRAFT: **Rovo in Automation.** A flow, "Office Map agent: note on new requests", is built on the demo site as a draft. When it's on, every new Facilities request gets an internal note from the agent: anything like it already open, and the room's note. It needs the site owner to click **Connect** (Automation to Rovo) before it can run, so it hasn't run yet. Steps: [docs/setup.md](docs/setup.md).

### Confluence

The **Office Map guide** macro shows the live map, Known issues, "Not working right now", "Where things are" and "New here?". With no approved notes, Known issues lists open requests by room. A room with two or more gets "May be one problem, worth checking."

## How it's built

- **Forge, one app.** A JSM queue page, a help center request-create panel, a Confluence macro, a Rovo agent with ten actions, a trigger, and an indexed entity property for JQL. Jira is required, Confluence optional.
- **The office:** React, three.js and React Three Fiber in Custom UI. The office plan is in `app/static/office-map/src/data/office.ts`.
- **Data stays in Jira.** A request's spot is an issue property. Room notes live in Forge storage under `notes:<roomId>`. The manifest allows no outside calls.
- **Tests:** `npm test` runs 81 tests (`app/proof/09-checks.log`). For the sample office and the help center check, I broke each safety rule on purpose and checked that a test failed: 7 rules for the sample office, 8 for the help center (`app/proof/05-REPORT.md`, `app/proof/06-REPORT.md`).
- **Real data stays as it was.** The demo site's Facilities project has **266** requests. After the sample office, help center and feature-map runs, a read-only count found the same 266 by key, 0 missing, 0 extra and 0 left labelled `office-map-sample` (`app/proof/05-census.log`, `app/proof/06-REPORT.md`, `app/proof/14-census.log`).

### Built overnight by agents

An overnight factory builds Office Map one brief at a time (`factory/FACTORY.md`). Claude writes and builds, and two reviewers, one from Anthropic and one from OpenAI, review every lane on its own. A lane is done only when each "Done when" line has a test, a passing check or a screenshot from the real site. The scripts that drive the site are in `app/e2e/`, and what each one proved is in `app/proof/`.

## What fell short

- **Rovo dropped a hedge.** The action said the stacked bathrooms "may be one problem". Rovo's answer left that phrase out. It still named no cause.
- **The first real-site run of Load sample office failed.** A wrong import of `@forge/resolver` broke every storage call. It failed before creating anything, and the count afterwards showed the site unchanged. A test now loads the file the way Node does.
- **Not run as a real customer.** The help center check was proven as an admin, who can open every request. The "can't see it" path is proven by unit tests and a labelled local preview.
- **Not live yet:** saving a room note or a Confluence page from Rovo is covered by unit tests only. The Automation flow is a draft. A room note's author shows as "Facilities", not the approver's name.

## What's next

**Demand is the open question.** Every map or booking app for JSM I found has a small install count, 5 to 227 ([Marketplace](https://marketplace.atlassian.com/apps/1231234/maps-locations-and-territories-for-service-desks), checked 2026-12-03). That could mean the gap is real, or that few teams want a map. I found no figure for how many JSM customers run a facilities project, and a one-floor office may be fine with a room dropdown. So the next step is talking to facilities managers who run their requests in JSM, and finding out whether they'd use this every day.

## Run it

Needs Node and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), logged in.

```bash
cd app
npm install
npm run dev          # the office outside Jira, on sample data
npm test
npm run typecheck && npm run build
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
```

Optional Confluence: `forge install --site <your-site>.atlassian.net --product confluence -e development`.

To run the real-site checks, see `docs/feature-map.md`.

## Project map

```
app/
  manifest.yml                 the Forge modules
  src/                         resolvers: sample office, help center, notes, Rovo actions, guide
  static/office-map/src/       the Custom UI: scene/, ui/, portal/, data/, insights.ts
  test/                        npm test
  e2e/                         scripts that drive the real site
  proof/                       what each brief proved, with screenshots
docs/                          feature map, setup
factory/                       the overnight factory: briefs, roadmap, rules
```

DRAFT: license
