**Tagline:** Facilities requests on a 3D map of your office, in Jira. See which room keeps breaking.

Office Map puts every facilities request on a 3D map of your office, inside the Jira Service Management queue your team already works from. Employees report a problem by clicking the spot on the help center form. The map flags the room that keeps breaking and keeps what fixed it as a room note. The Office Map agent in Rovo answers "what keeps breaking?" by room.

It is one Atlassian Forge app, for the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management. Their JSM admin installs it. Nobody learns a new tool: employees stay on the help center, facilities stay in the queue.

**Try it:** **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** on any Jira Service Management site · no site handy? [the preview](https://officemap-1pt.pages.dev/preview/) runs on sample data · setup in the [judges' guide](https://officemap-1pt.pages.dev/judges/) · DRAFT: video link

![Bathrooms stacked on two floors: the office turns to glass and a pipe joins them.](https://officemap-1pt.pages.dev/media/repeat-pipe.avif)

**I'm entering Apps for Business Teams: the facilities team's queue, by place.** A request's context is its place: the room, what else has broken there, and what fixed it last time. The map is the queue page. The report form is the help center. The fix lives on as a room note. Rovo does the looking up. The loop above is the production app in a Jira Service Management queue.

## How to test it

You need a Jira Service Management site where you're an admin. A service space isn't needed: Office Map makes one.

1. **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** on your site.
2. Open **Apps › Office Map**. Click **Open Office Map** on a service space, or **Create a Facilities space for me** if you have none.
3. Click **Try it with sample data**, then the five steps of **Take the tour**. Each step opens the thing it names.

![A new space starts empty, and one click loads 25 labelled sample requests.](https://officemap-1pt.pages.dev/media/try-it.avif)

The sample is 25 made-up requests, each labelled Sample. **Remove sample requests** at the bottom of the list takes them out again. On a site with Rovo, pick **Office Map agent** in Rovo chat. The full guide, with what each permission is for: https://officemap-1pt.pages.dev/judges/

## Inspiration

**"A map view of each floor and able to drop a little pin of where the issue is."** A Jira Service Management admin asked the Atlassian Community for that in June 2019, so there would be "fewer repeat tickets about the same problem". The first reply: "I don't know any solutions on the Atlassian Marketplace". The newest reply, from August 2026, recommends GeoData for Jira, which puts issues on an outdoor map, not on a floor plan ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)).

![A request with no location: Place on map, click the room, and the pin drops in.](https://officemap-1pt.pages.dev/media/place-on-map.avif)

I haven't run a facilities desk. I started from what facilities teams and the people who file requests say in public, and from what Atlassian already ships.

**Requests say what broke, not where.** "The tap is broken." Someone writes back to ask which tap, or walks the floor. A college facilities page asks people to give the building, floor and room ([Bates](https://www.bates.edu/facility/customer-services/work-orders/)). A request that doesn't say where "will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges), a facilities software vendor).

**Repeat problems hide in a list.** Maintenance teams already go through their work-order history for the "bad actor" that keeps failing ([Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis)). One technician spotted about ten broken-toilet-seat work orders over six years, all in the women's restrooms, from memory ([r/maintenance](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in)). On a map they sit on top of each other.

**Nothing on the Marketplace does it.** On 2026-12-03 I searched it for "floor plan", "office map", "indoor map", "facilities" and "3D". I found street maps and desk booking, nothing that puts JSM requests on an indoor floor plan.

The numbers behind it:

- **70,000 customers.** Atlassian's Service Collection, which includes Jira Service Management, had passed that by November 2026 ([earnings call](https://s206.q4cdn.com/270053503/files/doc_financials/2027/q1/Atlassian-First-Quarter-Fiscal-Year-2027-Earnings_Transcript.pdf)).
- **Over 60% of Service Collection customers use it outside IT,** Atlassian said in April 2026 ([shareholder letter](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)).
- **71.7% name HVAC repair as their top reactive work order** in JLL's 2024 survey of facilities managers ([JLL](https://res.cloudinary.com/jll-am-cdn/images/v1725988433/WPCOE/www.jllt.com/The-State-of-Facilities-Management-Technology-2024-Report/The-State-of-Facilities-Management-Technology-2024-Report.pdf?_i=AA), which sells facilities software). "Too cold" is a complaint about a place.
- **19% of repair work orders come within 30 days of the last repair,** in one facilities company's own data ([Vixxo](https://www.vixxo.com/facilities-management-news/the-first-trip-fix-crisis?hs_amp=true), which serves shops and restaurants, not offices).

## What it does

### The queue as an office

![The map inside the Jira Service Management queue: Jira issues holding labelled sample content, pinned by room.](https://officemap-1pt.pages.dev/media/queue-in-jira.avif)

- **Each pin is a Jira issue.** One pin per open request, with the list beside the map. In these loops the issues hold labelled sample content.
- **Jira's own statuses.** A request shows the status its workflow gives it, so on Atlassian's Facilities template "To Do" stays "To Do".
- **Both floors at once.** Level 2 lifts off Level 1, and each room is shaded by how many requests are open in it.
- **Place on map.** A request with no location gets a button. The spot is saved on the Jira issue as a property, so JQL finds it: `officeMapRoom = "l1-harbour"`. The picture under Technological Implementation is that search, in Jira.

### Repeat problems, by place

![The repeat problems list names each room and its count, and a click goes there.](https://officemap-1pt.pages.dev/media/repeat-list.avif)

- **Three or more requests of one kind in one room in 90 days** is a repeat problem. The list names the room and the count.
- **Rooms stacked on two floors count together.** When the bathrooms on Level 1 and Level 2 both have plumbing requests, the rest of the office turns to glass and a pipe joins the two rooms. In the sample office that is 8 plumbing requests in one spot on two floors.
- **It never names a cause.** The hint says the requests "may be one problem" and that it is worth a plumber checking the drain stack. The map knows where and how often. It doesn't know why.

### Report by clicking the map

![On the help center form you click the room and pick the problem, and Add me replaces a duplicate.](https://officemap-1pt.pages.dev/media/help-center.avif)

- **Click the room, pick the kind of problem.** The panel sits in the help center's own request form, under Jira's fields. The spot is saved with the request.
- **Add me, not a duplicate.** If an open request of that kind is in that room and the person can open it, they see it with **Add me**, which makes them a request participant. On the site in the loop I clicked it, and Jira's own API listed me as a participant.
- **Nothing leaks.** If they can't open it, they only see "An open request about this in this room may already cover it": no key, no summary, nobody's name. This refusal is proven by unit tests, not yet by a real customer account.
- **The room's note shows here too,** before anyone sends a fourth request about the same thermostat.

### Room notes: the fix outlives the request

![A room's requests, and the note that says what fixed it last time.](https://officemap-1pt.pages.dev/media/room-note.avif)

Click a room and its panel lists the requests there, open and resolved, with the room's note on top. In the sample office, Harbour's note says it shares an air zone with Summit, so resetting the thermostat doesn't stick. The next person who reports Harbour as freezing reads that first.

![Resolving a request drafts the fix as a room note, which a person approves.](https://officemap-1pt.pages.dev/media/resolve-note.avif)

- **Resolve from the room panel.** The request moves to Resolved through its own workflow, and what fixed it goes on as a comment. The loop is the preview. On the Jira site in the other loops, the same clicks resolved a sample request and saved its note.
- **The app drafts the note. A person approves it.** Nobody else sees a note until someone on the team has read it and clicked approve.
- **Then it shows in three places:** on the room, on the help center when someone picks that room, and in Rovo's answers.

### The office guide in Confluence

![The same office on a Confluence page, with room notes as known issues.](https://officemap-1pt.pages.dev/media/confluence-guide.avif)

The **Office Map guide** macro puts the live map on a Confluence page, with Known issues by room, "Not working right now", "Where things are" and "New here?". The known issues are the approved room notes, so the page a new starter reads on day one is kept up by the people closing requests.

### Your own office

![A floor plan picture, traced into rooms you check before saving.](https://officemap-1pt.pages.dev/media/floor-plan-traced.avif)

Out of the box the map is a two-floor sample office. **Set up your office** draws yours.

- **Draw it:** rooms and doors on a grid that snaps to half metres.
- **Or upload it:** a picture or PDF of the floor plan, which the app traces into a draft.
- **You check it first.** Nothing is saved until you look the draft over and click **Save office**.
- **Why you check it.** The loop is the public preview replaying a recorded tracing of one test plan: 9 rooms and 9 doors. On a real site the same picture took 25.3 seconds and came back as 8 rooms and 4 doors.

### A sample office for an empty site

A judge's site has no facilities requests, and may have no service space.

- **Create a Facilities space for me** makes one from Atlassian's own Facilities template.
- **Try it with sample data** creates 25 made-up requests, each starting "Sample:" and labelled `office-map-sample`, and moves 11 to Done through your own workflow.
- **Remove sample requests** asks first, and deletes a request only if the app made it and it still has the label and the "Sample:" summary.
- **Real data stayed as it was.** On the demo site, the Facilities project held 266 requests before and after, 0 missing, 0 extra.

No site handy? The preview runs the 3D office on sample data, with nothing to install: https://officemap-1pt.pages.dev/preview/

## How Rovo is used

**One agent, ten actions.** Office Map ships the **Office Map agent** (`rovo:agent`). Six of its actions read and four write.

**It runs as the person asking.** Every action calls Jira and Confluence through Forge's `asUser`, so the agent can't show anyone a request they couldn't open themselves. Add me adds the person asking, and only them.

![The Office Map agent in Rovo, told the aircon in Harbour is freezing: it finds the open request and offers Add me.](https://officemap-1pt.pages.dev/media/rovo.avif)

**"The aircon in Harbour is freezing."** With the sample office loaded, the agent answered: "That looks already reported: FAC-1673 "Sample: Harbour is freezing again" (To Do, raised today). I can add you as a request participant so you get the same updates, instead of a second request." Then it read out the room's note.

**"What keeps breaking?"** It named three repeat problems, the biggest first: 8 plumbing requests in the bathrooms on Level 2 and Level 1 directly below, worth a plumber checking the drain stack.

![Asked what keeps breaking, the agent names three repeat problems and what is worth checking.](https://officemap-1pt.pages.dev/media/rovo-repeat.avif)

The six that read:

- **Get repeat problems:** rooms with 3 or more requests of one kind in 90 days, and what is stacked above or below.
- **Get open requests:** in a room, on a floor, or across the office.
- **Find matching request:** an open request of the same kind already in that room, and the room's note.
- **Get room notes:** what facilities learned about a room from past fixes.
- **Draft room note:** a short note from a resolved request. Saves nothing.
- **Draft contractor brief:** where, how often and the request history, for a tradesperson. Saves nothing.

The four that write:

- **Create request:** pinned to a room, only after nothing open was found and the person said yes.
- **Add me as request participant:** the asker, and only them.
- **Save room note:** as a draft. Facilities approve it before anyone else sees it.
- **Save Confluence page:** a contractor brief, saved as a page.

**Ask Office Map** is the fallback for sites without Rovo: a chat panel on the queue page that calls the same ten actions. It has no model, so it only knows a handful of phrasings. In Rovo, the model does the understanding. A write shows a confirm card first.

![Rovo in Automation leaves an internal note on a new request: nothing like this is open in Harbour.](https://officemap-1pt.pages.dev/media/automation-note.avif)

**Rovo in Automation** is a Jira Automation rule you add by hand: when a request is created, a Use agent step asks the Office Map agent, which answers with its read actions only, and the rule posts the answer as an internal note. The install doesn't create the rule. On the demo site I tested it once: about 10 seconds after a request about Harbour, the note said "Nothing like this is open in Harbour." That was true that day: the room had no open request and no note yet.

**The model drops hedges.** My action says the stacked bathrooms "may be one problem". One of Rovo's answers left that phrase out, and another quoted it in full. Neither named a cause, but the wording I wrote isn't always the wording people get.

## How we built it: Technological Implementation

I built it, with an overnight factory of coding agents doing the typing.

![A request's room is an indexed issue property, so Jira's own search finds it: officeMapRoom = "l1-harbour".](https://officemap-1pt.pages.dev/media/jql.avif)

- **One Forge app:** a JSM queue page, a help center request-create panel, a Confluence macro, an Apps page, a Rovo agent with ten actions, a trigger, and an indexed entity property for JQL.
- **The office:** React, three.js and React Three Fiber in Custom UI, ported from a prototype.
- **Requests and notes stay in Atlassian.** A request's spot is an issue property, which is why Jira's own search finds it. Room notes are in Forge storage.
- **One thing leaves, and only when you ask.** An uploaded floor plan picture goes through the app's own proxy to a vision model (Llama 4 Scout on Cloudflare Workers AI) to be traced. The job runs in a Forge queue consumer, because a resolver gets 25 seconds and a trace can take longer. Code cleans up the answer: duplicate rooms dropped, overlaps trimmed, rooms snapped to the half-metre grid.
- **Tests:** 174, run by `npm test`. For the sample office and the help center check, I broke each safety rule on purpose, 15 rules in all, and a test caught every one.

**The factory.** Each feature began as a one-page brief with "Done when" lines that a check or a screenshot can settle. An agent built each brief in its own git worktree. Two reviewers, Claude and an OpenAI model, checked it separately, and a third broke ties. On 4 December the repository held 42 briefs, 38 merged lanes, 305 commits and 174 tests.

![The factory, counted: 42 briefs written, 38 lanes merged, 305 commits, 174 tests.](https://officemap-1pt.pages.dev/media/still-factory.png)

**The pictures come from commands.** `npm run loops` makes the loops on this page: it steps the page's clock 30 milliseconds at a time and shoots every frame, so the motion you see is the app's own at 33 frames a second. The loops framed by Jira, the help center and Confluence are the production app on an Atlassian site. Rovo and the Automation note come from a second site that has Rovo. The rest are the public preview, which runs the same office on sample data.

| Atlassian piece | The job it does |
|---|---|
| JSM queue page | The map, beside the request list |
| Help center request-create panel | Click the room, pick the problem, Add me |
| Issue entity property | A request's spot, findable in JQL |
| Forge storage | Room notes, approved or waiting |
| Rovo agent, ten actions | Answers by room, as the person asking |
| A Jira Automation rule, added by hand | An internal note on each new request, from the agent |
| Confluence macro | The office guide, with known issues |
| Apps page | Lists service spaces, makes one if there are none |

## Design

Office Map should look like it came with Jira. Calm, professional, nothing toy-like.

![Level 2 lifts off Level 1 and the pins drop in as the walls rise.](https://officemap-1pt.pages.dev/media/floor-lift.avif)

- **Motion that explains.** Level 2 lifts off Level 1 in 340 milliseconds, the pins drop in one after another while the walls rise, and the last one has landed about 400 milliseconds after the click. With reduced motion turned on, everything arrives at once.
- **Still when nothing moves.** The map draws a frame only when something changes, so a queue page left open draws nothing.
- **Jira's own words.** Statuses are the ones your workflow uses. People are "request participants", never votes.
- **Hedged on purpose.** A repeat problem "may be one problem" and is "worth checking". The app never claims a cause.
- **Sample means sample.** Every made-up request and note carries a Sample tag, in the list and in the room panel.
- **A first minute with no reading.** One button loads the sample office, and five tour steps each open the thing they name and tick themselves off.

## Innovation: the idea

- **The map is the queue.** It sits in the Jira Service Management page facilities already open, on the requests already there.
- **A repeat is a place.** Requests are counted by room, and rooms stacked on two floors count as one spot. A list sorted by date can't show that.
- **The fix stays on the room.** The next reporter reads it on the help center, before they file.

**The floor-plan tools that exist are separate platforms.** ServiceNow's Workplace Space Mapping, part of Workplace Service Delivery, lists "Report a workplace issue using the floor map" ([ServiceNow Store](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb1e)). ServiceChannel puts work orders on a map of each location ([ServiceChannel](https://servicechannel.com/blog/see-your-facilities-in-a-whole-new-way-with-servicechannel-spaces)). Each is a second system to buy, fill and keep in step. On the Atlassian Marketplace I found nothing that puts JSM requests on an indoor floor plan.

## Potential Impact

**Who it's for.** The office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management.

**The problem.** A request says what broke, not where. The same fault gets reported three times. And the room that keeps breaking looks like a list of unrelated tickets.

**What the loops show.** The room clicked on the help center form, the request pinned in the queue, the repeat counted across two floors, the fix kept on the room, and the agent answering from all of it.

![One request, start to finish: help center, Jira issue, the queue, room note, Rovo.](https://officemap-1pt.pages.dev/media/still-request-path.png)

**The people are already here.** Atlassian ships a free [Facilities service management template](https://www.atlassian.com/software/jira/templates/facilities-service-management) with JSM: "Manage requests for maintenance, moving, and event planning." Its letter to shareholders tells of MillerKnoll, where "service requests for marketing, finance, ops and facilities were scattered across inboxes" before a JSM-first intake ([Atlassian, Apr 2026](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)).

**The history exists, and people still ask.** In Limble's 2026 survey of 686 US maintenance professionals, 71% said someone on their team had asked for information their maintenance system already contained ([Manufacturing Dive](https://www.manufacturingdive.com/news/maintenance-teams-downtime-AI-limble/832416); Limble sells maintenance software). A room note puts that history on the room.

**Employees want to see follow-through.** In a 2026 survey of 750 US office workers, almost 40% said they want a system where they can report issues and see follow-through ([Facilities Dive](https://www.facilitiesdive.com/news/air-quality-more-important-than-high-end-amenities-worker-survey/816834); run by GPS Air, which sells air-quality equipment).

**Planned work is cheaper than fixing things as they break.** The US Department of Energy's maintenance guide puts the saving at "12% to 18% on average" over a purely reactive programme ([PNNL](https://www.pnnl.gov/projects/om-best-practices/maintenance-approaches)). That figure is about building and plant equipment. Office Map doesn't schedule maintenance. It shows the room that keeps breaking, which is where planning starts.

**The other way is a second paid tool.**

| Tool | What it adds |
|---|---|
| JSM, already paid for | Nothing new. [$21.50 per agent a month](https://www.atlassian.com/software/jira/service-management/pricing) on Standard, and people reporting are free |
| UpKeep or Limble | A second place to file. About [$24](https://www.upkeep.com/pricing) to [$69](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble) per user a month |
| ServiceNow Workplace | Fulfiller licences, "the priciest seats ServiceNow sells", and a floor plan from AutoCAD ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)) |
| ServiceChannel | A separate platform, charged per location ([Facilio](https://facilio.com/blog/servicechannel-pricing)) |

Prices are from the day I looked. Office Map asks for none of that: no new system, no CAD export, nothing to migrate. The requests, statuses and request participants are the ones already in JSM.

**Pricing is planned, not live:** per JSM agent, not per Jira user, which Atlassian allows for apps that only use JSM ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). A company with 500 Jira users and 3 JSM agents would pay for 3. The price isn't set.

**What would prove it.** Office Map has no customers and no usage data yet. With the first teams that install it, I would measure:

- **Follow-ups for location:** how often an agent has to ask "where exactly?", before and after reporters can click a room.
- **Repeats caught:** how many requests the repeat flag puts together, and how many of those an agent agrees are one problem. If agents dismiss most flags, the feature is noise.
- **Room notes read:** how often a reporter sees a note and then doesn't file.
- **Whether the team still opens the map** after the first month.

## Challenges we ran into

- **The first real run of Load sample office failed.** A wrong import broke every storage call. It stopped before creating anything, and a count of the site afterwards showed nothing changed. The fix came with a test that loads the file the way Node does.
- **Atlassian's Facilities template broke the sample office.** On a fresh site, the template's request type required three fields the sample didn't fill. All 25 requests landed, but the 11 meant to be resolved stayed open. The sample now fills a required select, a required text field and the priority, with two tests that use the form exactly as that site returned it.
- **Add me returned a 404.** The first sample requests were made through the Jira API, with no request type, and JSM's participant API couldn't see them. They're now raised through JSM's own request API.
- **Who can see what.** The help center check runs as the app, because customers can't search issues. Then it asks Jira, as the customer, whether they can open the match. Anything but a clean yes gets the hedged line.

## Accomplishments that we're proud of

- **The whole loop runs inside Atlassian.** Report on the help center, see it on the map, resolve it, leave a note, see the note next time.
- **The first minute works on a clean site.** I installed it on a site that had never seen it and followed the judges' guide step by step. Where the guide was wrong, I fixed the guide.
- **Every write is labelled and undoable.** Sample requests carry a label and a "Sample:" summary, and the app deletes only what it made.

## What we learned

- **Proven as an admin isn't proven as a customer.** An admin can open every request, so the real site only showed the allowed path. The refused path is proven by unit tests and a labelled local preview.
- **A fresh site finds what a demo site hides.** On the demo site everything passed. The fresh one had Atlassian's current Facilities template, and it broke the sample on the first load.

## What's next for Office Map

**Demand is the open question.** Every map or booking app for JSM I found has a small install count, 5 to 227 on 2026-12-03. The gap could be real, or few teams want a map. A one-floor office may be fine with a room dropdown, and rooms with QR codes already tell a maintenance system where. So first I'll talk to facilities managers who run their requests in JSM.

- **Run it as a real help center customer,** with two customer accounts and an organization.
- **Show the approver's own name** on a room note. A note approved today says "approved by Facilities". Only the made-up sample note carries a name, "Sam W. (sample)".
- **Trace more real floor plans.** The tracer was checked on three test plans drawn for the purpose. Next is plans from real offices, fixed by the people who run them.
