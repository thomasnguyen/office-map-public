**Tagline:** See every facilities request on a 3D map of your office, inside the Jira Service Management queue you already use

**Office Map is for the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management.** Their JSM admin installs it. Every request shows up on a 3D map of the office in the queue page, employees report by clicking the spot in the help center, and the Office Map agent in Rovo answers "what keeps breaking?" by room.

The problem: requests that say what broke but not where, follow-ups and walks to find the spot, the same problem reported twice, and the same room breaking again with nobody seeing it.

**[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** (any Jira Service Management site; setup in the [judges' guide](https://officemap-1pt.pages.dev/judges/)) · DRAFT: video link

![queue page](../img/queue.png)

**Business Teams: the facilities team's queue, by place.** The map is the queue page. The report form is the help center. The fix lives on as a room note. Rovo does the looking up. Every feature below was run on an Atlassian demo site with JSM and Rovo, with screenshots.

## How to test it

You need a Jira Service Management site where you're an admin. It takes about 15 minutes.

1. **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)**, pick your site, tick Confluence too if you want the office guide macro, and click **Install**.
2. No service space yet? In Jira, **Spaces › +**, pick the **Facilities** template, and create it. Any service space works.
3. Open the space, **Queues › Office Map**, and click **Use this space for Office Map**.
4. Click **Load sample office**. It adds 25 made-up requests, each starting "Sample:", on a two-floor sample office.
5. Then click these five things:
   - **Both floors**: Level 2 lifts off Level 1.
   - **3 repeat problems**, then the Level 2 Bathrooms line: a pipe joins them to the bathrooms below, and the hint says they "may be one problem".
   - **Harbour**: its room panel and room note.
   - **Place on map** on a request with no location, then click the floor.
   - Your help center's report form: click the Kitchen, pick **Plumbing**, and see **Add me to** the open request.
6. Ask "What keeps breaking in the office?" in Rovo (**Ask Rovo › Change agent › Office Map agent**) or, where Rovo isn't on, in the **Ask Office Map** panel on the queue page.
7. **Remove sample requests** at the bottom of the list takes the sample out again.

The full guide, with screenshots and what each permission is for: https://officemap-1pt.pages.dev/judges/

## Inspiration

Facilities teams get requests that don't say where, and they can't see when the same room keeps breaking. Office Map puts every request on a 3D map of the office, inside the Jira Service Management queue they already use.

**Requests say what broke, not where.** "The tap is broken." Someone writes back to ask which tap, or walks the floor. University facilities pages tell people to give the building, floor and room ([Georgetown](https://facilities.georgetown.edu/request/), [Bates](https://www.bates.edu/facility/customer-services/work-orders/)), which I read as a sign people often leave them out. A facilities software vendor says a request that doesn't say where "will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges); a vendor, not a study). I looked for an independent study that measures the time this costs and didn't find one.

**Repeat problems hide in a list.** Maintenance teams already go through their work-order history for the "bad actor" that keeps failing ([Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis)). One technician at a large tech office spotted about ten broken-toilet-seat work orders over six years, all in the women's restrooms, from memory ([r/maintenance](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in)). In the sample office, six plumbing requests in the Level 2 bathrooms and two in the Level 1 bathrooms directly below look like eight separate jobs. On a map they sit on top of each other.

**Nothing on the Atlassian Marketplace does it.** On 2026-12-03 I searched the Marketplace for "floor plan", "office map", "indoor map", "facilities", "3D" and more. I found street maps and desk booking, but no app that puts JSM requests on an indoor floor plan. And people have asked: a JSM user on the Atlassian Community wanted "a map view of each floor and able to drop a little pin of where the issue is", and the reply was "I don't know any solutions on the Atlassian Marketplace" ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)).

So the problem is real and common, and today only separate, expensive platforms solve it (below). Office Map does it inside the JSM a team already has.

## What it does

On day one, a facilities team gets:

- **Every request on a 3D map of the office**, in the JSM queue page they already work in, with each request's real status: Waiting for support, In progress, Resolved.
- **Reporting by clicking the spot.** On the help center, employees click the room and pick the kind of problem. If it's already reported and they can open that request, they click **Add me** and become a request participant instead of raising a duplicate.
- **Repeat problems by room**, including rooms stacked on two floors. The hint says what's worth checking, never the cause.
- **A room note**, so the next person who reports a problem in a room sees what fixed it last time.
- **Rovo answering "what keeps breaking?"**, from the same queue.
- **A Confluence page for the whole office**, with the live map and what's not working right now.

**Not yet: your own floor plan.** Today the app draws one sample office, two floors, defined in the code. Loading a real plan is the next thing to build.

### Why not a separate facilities platform

Putting requests on a floor plan isn't new. The tools that do it are separate platforms. ServiceNow Workplace Service Delivery lets employees "report a workplace issue using the floor map" ([ServiceNow Store](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb12)), and a ServiceNow partner says it needs fulfiller licences, "the priciest seats ServiceNow sells", plus a floor plan exported from AutoCAD, one file per floor ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)). ServiceChannel puts work orders on a map of each location and charges per location ([ServiceChannel](https://servicechannel.com/blog/see-your-facilities-in-a-whole-new-way-with-servicechannel-spaces), [Facilio](https://facilio.com/blog/servicechannel-pricing)). Planon and Archibus are enterprise workplace systems priced by quote. Maintenance tools like UpKeep, MaintainX and Limble charge about $20 to $75 per technician seat a month ([UpKeep](https://www.upkeep.com/), [rfp.wiki](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble)).

Office Map asks for none of that. No new system: employees use the help center, facilities use the queue. No CAD export. No per-seat platform licence. Nothing to migrate: the requests, statuses and request participants are the ones already in JSM, and a request's spot is saved on the Jira issue itself.

**Pricing is planned, not live:** per JSM agent, not per Jira user, which Atlassian allows for apps that only use JSM ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). A company with 500 Jira users and 3 JSM agents would pay for 3. The price isn't set.

### The queue as an office

![both floors](../img/both-floors.png)

- **Pins are real requests.** The JSM queue page shows the office in 3D, with a pin for each open request and the list beside it. Each pin shows the request's own status: Waiting for support, In progress, Resolved.
- **Place on map.** A request with no location gets a button. Click the floor and the spot is saved on the issue as a property, so it survives a reload and JQL finds it: `officeMapRoom = "l1-harbour"`.
- **Repeat problems by place.** Three or more requests of one kind in one room in 90 days. Rooms colour by how many problems they have. The hint says what is worth checking, never the cause.
- **Both floors.** Level 2 lifts off Level 1. When bathrooms stacked on two floors both have plumbing requests, the hint says they "may be one problem". Click it and the rest of the office turns to glass, and a pipe joins the two rooms.
- **120 fps.** That's what the in-app counter read inside Jira on a MacBook Pro.

### A sample office for an empty site

A judge's site has no facilities requests, so the map would be empty. **Load sample office** creates 25 made-up requests in your project, every one starting "Sample:" and labelled `office-map-sample`, and moves 11 of them to a Done status through your own workflow. **Remove sample requests** asks first. It deletes a request only if the app made it, it still has the label and its summary still starts with "Sample:".

On the demo site, the Facilities project held 266 requests before and after, with 0 missing and 0 extra by key.

### Report by clicking the map

![help center](../img/help-center.png)

- **Where is it?** On the Facilities help center's form, the person reporting clicks the room and picks the kind of problem.
- **Already reported?** If an open request of that kind is in that room, and they can already open it in the help center, they see it with **Add me**. That makes them a request participant, so they get the updates without a second request.
- **If they can't open it,** they only see "An open request about this in this room may already cover it." No key, no summary, nobody's name.
- **The room's note.** If facilities wrote down what fixed this room last time, it shows here.

### Room notes

Resolve a request from the room panel. The request moves to Done through its own workflow, what fixed it goes on as a comment, and the app drafts a note for the room. A person approves it before anyone else sees it. Then it shows on the room, on the help center when someone picks that room, and in Rovo.

### The Office Map agent

![rovo](../img/rovo.png)

One Rovo agent with ten actions. Every one runs as the person asking. It reads with six (repeat problems, open requests, a matching request, room notes, and two drafts) and writes with four (raise a request, add me as a request participant, save a room note as a draft, save a Confluence page).

With the sample office loaded on the demo site, I asked Rovo:

> **What keeps breaking in the office?**
> There are 3 repeat problems in the office from the last 90 days. Level 2 Bathrooms (Plumbing): 8 requests (6 on Level 2 and 2 directly below on Level 1). Bathrooms are usually stacked on the same pipes, so it is worth a plumber checking the drain stack. Level 1 Harbour (Heating & cooling): 4 requests... Level 1 Kitchen (Plumbing): 3 requests...

> **The aircon in Harbour is freezing**
> That looks already reported: FAC-521 "Sample: Harbour is freezing again" (Waiting for support, raised today). I can add you as a request participant so you get the same updates, instead of a second request.

Those are sample requests. Without the sample office, the demo site's requests have no repeat problems, and Rovo said so.

The same ten actions also run in a chat panel on the queue page, **Ask Office Map**, for sites without Rovo. There, a write shows a confirm card first. I clicked Add me and raised one "Sample:" request, then deleted it.

**Rovo in Automation.** A flow on the demo site, "Office Map agent: note on new requests", asks the agent about each new Facilities request and leaves an internal note for the team, using only the agent's read actions. I tested it once: about 10 seconds after a test request about Harbour came in, the note said "Nothing like this is open in Harbour. No room notes on Level 1 Harbour yet."

![The agent's internal note on a new request](../img/automation-note.png)

### Office guide in Confluence

The **Office Map guide** macro puts the live map on a Confluence page, with Known issues by room, "Not working right now", "Where things are" and "New here?".

## How we built it

- **One Forge app:** a JSM queue page, a help center request-create panel, a Confluence macro, a Rovo agent with ten actions, a trigger, and an indexed entity property for JQL.
- **The office:** React, three.js and React Three Fiber in Custom UI, ported from the prototype.
- **Data stays in Atlassian.** A request's spot is an issue property. Room notes are in Forge storage. The app makes no outside calls.
- **An overnight factory.** The work is split into one-page briefs, each with "Done when" lines a check or a screenshot can settle. An agent builds each brief in its own git worktree. Two reviewers, Claude and an OpenAI model, review it separately, and a third model breaks a tie. A brief is done when every line has its proof: a test, a passing check or a screenshot.
- **Tests:** 81, run by `npm test`. For the sample office and the help center check, I broke each safety rule on purpose, 15 rules in all, and a test caught every one.

## Challenges we ran into

- **The first real run of Load sample office failed.** A wrong import broke every storage call. It stopped before creating anything, and a count of the site afterwards showed nothing changed. The fix came with a test that loads the file the way Node does.
- **Add me returned a 404.** Sample requests are made through the Jira API, so they have no request type, and JSM's participant API can't see them. Add me now falls back to the Request participants field.
- **The help center panel never loaded** when the script went straight to the form. Going through the help center tile and scrolling down works. It took a run that waited 90 seconds for nothing to find that.
- **Who can see what.** The help center check runs as the app, because customers can't search issues. Then it asks Jira, as the customer, whether they can open the match. Anything but a clean yes gets the hedged line.

## Accomplishments that we're proud of

- **Real data stayed as it was.** 266 Facilities requests before and after the runs that wrote to the demo site.
- **Rovo found the stacked bathrooms.** Eight requests across two floors, answered as one place worth a plumber's look.
- **The whole loop runs inside Atlassian:** report on the help center, see it on the map, resolve it, leave a note, see the note next time.

## What we learned

- **The model drops hedges.** My action said the stacked bathrooms "may be one problem". Rovo's answer left that phrase out. It still named no cause, but the wording I wrote isn't always the wording people get.
- **Proven as an admin isn't proven as a customer.** An admin can open every request, so the real site only showed the allowed path. The refused path is proven by unit tests and a labelled local preview, not by a real customer.

## What's next for Office Map

**Demand is the open question.** Every map or booking app for JSM I found has a small install count, 5 to 227 on 2026-12-03. That could mean the gap is real, or that few teams want a map, and a one-floor office may be fine with a room dropdown. So the first step is talking to facilities managers who run their requests in JSM.

- **Run it as a real help center customer,** with two customer accounts and an organization.
- **Show the approver's name** on a room note. It shows "Facilities" today.
- **Your own office.** Today the office is one plan in the code. DRAFT: next step for loading a real floor plan.
