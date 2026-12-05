**Tagline:** See every facilities request on a 3D map of your office, inside the Jira Service Management queue you already use

![Both floors: Level 2 lifts off Level 1.](../img/devpost/15-both-floors-lift.gif)
*Both floors: Level 2 lifts off Level 1.*

**Office Map is for the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management.** Their JSM admin installs it. Every request shows up on a 3D map of the office in the queue page, employees report by clicking the spot in the help center, and the Office Map agent in Rovo answers "what keeps breaking?" by room.

The problem: requests that say what broke but not where, follow-ups and walks to find the spot, the same problem reported twice, and the same room breaking again with nobody seeing it.

**[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** (any Jira Service Management site; setup in the [judges' guide](https://officemap-1pt.pages.dev/judges/)) · DRAFT: video link

![The Facilities queue in Jira, every open request pinned where it happened.](../img/devpost/01-queue-in-jira.png)
*The Facilities queue in Jira, every open request pinned where it happened.*

**Business Teams: the facilities team's queue, by place.** The map is the queue page. The report form is the help center. The fix lives on as a room note. Rovo does the looking up. Every feature below was run on an Atlassian demo site with JSM and Rovo, with screenshots. I also ran the first minute on a fresh site, with Office Map installed from the link above.

## How to test it

You need a Jira Service Management site where you're an admin. A service space isn't needed: Office Map makes one.

1. **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** on your site.
2. Open **Apps › Office Map**. Click **Open Office Map** on a service space, or **Create a Facilities space for me** if you have none.

![No service space yet? One click makes a Facilities space.](../img/devpost/14-create-space.png)
*No service space yet? One click makes a Facilities space.*

3. Click **Try it with sample data**: 25 made-up requests, each labelled Sample. **Remove sample requests** at the bottom of the list takes them out again.

![A new space starts empty. One click loads 25 labelled sample requests.](../img/devpost/02-try-it.png)
*A new space starts empty. One click loads 25 labelled sample requests.*

4. Click the five steps of **Take the tour**. Each one opens the thing it names.

![The sample office, pinned, with a five-step tour that ticks itself off.](../img/devpost/03-tour.png)
*The sample office, pinned, with a five-step tour that ticks itself off.*

No site handy? The preview runs the 3D office on sample data, nothing to install: https://officemap-1pt.pages.dev/preview/

![The public preview: sample data, no install, and a bar that says so.](../img/devpost/17-preview.png)
*The public preview: sample data, no install, and a bar that says so.*

The full guide, with what each permission is for: https://officemap-1pt.pages.dev/judges/

## Inspiration

**Requests say what broke, not where.** "The tap is broken." Someone writes back to ask which tap, or walks the floor. University facilities pages ask people to give the building, floor and room ([Georgetown](https://facilities.georgetown.edu/request/), [Bates](https://www.bates.edu/facility/customer-services/work-orders/)). A facilities software vendor says a request that doesn't say where "will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges); a vendor, not a study).

**Repeat problems hide in a list.** Maintenance teams already go through their work-order history for the "bad actor" that keeps failing ([Allied Reliability](https://www.alliedreliability.com/services/reliability-consulting/root-cause-analysis)). One technician spotted about ten broken-toilet-seat work orders over six years, all in the women's restrooms, from memory ([r/maintenance](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in)). On a map they sit on top of each other.

**Nothing on the Atlassian Marketplace does it.** On 2026-12-03 I searched it for "floor plan", "office map", "indoor map", "facilities" and "3D". I found street maps and desk booking, nothing that puts JSM requests on a floor plan. A JSM user asked the Community for "a map view of each floor and able to drop a little pin of where the issue is", and the reply was "I don't know any solutions on the Atlassian Marketplace" ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)).

## What it does

- **Every request on a 3D map of the office**, in the JSM queue page, with its real status: Waiting for support, In progress, Resolved.
- **Reporting by clicking the spot** on the help center, with **Add me** instead of a duplicate.
- **Repeat problems by room**, including rooms stacked on two floors. The hint says what's worth checking, never the cause.
- **A room note**, so the next person who reports a problem in a room sees what fixed it last time.
- **Rovo answering "what keeps breaking?"**, from the same queue.
- **A Confluence page for the whole office**, and **your own office**, drawn or traced from a floor plan picture.

### Why not a separate facilities platform

Putting requests on a floor plan isn't new. The tools that do it are separate platforms. ServiceNow Workplace Service Delivery lets employees "report a workplace issue using the floor map" ([ServiceNow Store](https://store.servicenow.com/store/app/e1e8e72e1be06a50a85b16db234bcb12)), and a ServiceNow partner says it needs fulfiller licences, "the priciest seats ServiceNow sells", plus a floor plan exported from AutoCAD, one file per floor ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)). ServiceChannel puts work orders on a map of each location and charges per location ([ServiceChannel](https://servicechannel.com/blog/see-your-facilities-in-a-whole-new-way-with-servicechannel-spaces), [Facilio](https://facilio.com/blog/servicechannel-pricing)). Planon and Archibus are enterprise workplace systems priced by quote. Maintenance tools like UpKeep, MaintainX and Limble charge about $20 to $75 per technician seat a month ([UpKeep](https://www.upkeep.com/), [rfp.wiki](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble)).

Office Map asks for none of that. No new system: employees use the help center, facilities use the queue. No CAD export. No per-seat platform licence. Nothing to migrate: the requests, statuses and request participants are the ones already in JSM, and a request's spot is saved on the Jira issue itself.

**Pricing is planned, not live:** per JSM agent, not per Jira user, which Atlassian allows for apps that only use JSM ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). A company with 500 Jira users and 3 JSM agents would pay for 3. The price isn't set.

### The queue as an office

- **Pins are real requests**, one per open request, with the list beside the map.
- **Place on map.** A request with no location gets a button. The spot is saved on the issue as a property, so JQL finds it: `officeMapRoom = "l1-harbour"`.
- **Repeat problems.** Three or more requests of one kind in one room in 90 days. When bathrooms stacked on two floors both have plumbing requests, the hint says they "may be one problem", the rest of the office turns to glass, and a pipe joins the two rooms.
- **120 fps.** That's what the in-app counter read inside Jira on a MacBook Pro.

![No location yet? Place on map, then click the room.](../img/devpost/07-place-on-map.png)
*No location yet? Place on map, then click the room.*

![The stacked bathrooms: the office turns to glass and a pipe joins them.](../img/devpost/16-pipe-view.gif)
*The stacked bathrooms: the office turns to glass and a pipe joins them.*

### A sample office for an empty site

A judge's site has no facilities requests. **Load sample office** (or **Try it with sample data**) creates 25 made-up requests, each starting "Sample:" and labelled `office-map-sample`, and moves 11 to Done through your own workflow. **Remove sample requests** asks first, and deletes a request only if the app made it and it still has the label and the "Sample:" summary. On the demo site, the Facilities project held 266 requests before and after, 0 missing, 0 extra.

### Report by clicking the map

![The help center form: pick the room. Already reported? Add yourself instead.](../img/devpost/08-help-center.png)
*The help center form: pick the room. Already reported? Add yourself instead.*

On the help center form, the person reporting clicks the room and picks the kind of problem. If an open request of that kind is in that room and they can open it, they see it with **Add me**, which makes them a request participant. If they can't open it, they only see "An open request about this in this room may already cover it": no key, no summary, nobody's name. The room's note shows here too.

### Room notes

Resolve a request from the room panel. The request moves to Done through its own workflow, what fixed it goes on as a comment, and the app drafts a note for the room. A person approves it before anyone else sees it. Then it shows on the room, on the help center when someone picks that room, and in Rovo. In the sample office, Harbour's note says it shares an air zone with Summit, so resetting the thermostat doesn't stick. The next person who reports Harbour as freezing reads that before they send a fourth request.

![A room's requests, and the note that says what fixed it last time.](../img/devpost/06-room-note.png)
*A room's requests, and the note that says what fixed it last time.*

### The Office Map agent

One Rovo agent with ten actions, each run as the person asking: six read, four write (raise a request, add me, draft a room note, save a Confluence page).

With the sample office loaded on the demo site, I told Rovo "The aircon in Harbour is freezing". It found FAC-521, "Sample: Harbour is freezing again", and offered to add me as a request participant instead of raising a second one. Asked what keeps breaking, it named the stacked bathrooms: 8 plumbing requests on two floors, worth a plumber checking the drain stack.

![The Rovo agent, asked about the aircon in Harbour.](../img/devpost/12-rovo.png)
*The Rovo agent, asked about the aircon in Harbour.*

The same actions run in **Ask Office Map**, a chat panel on the queue page, for sites without Rovo. A write shows a confirm card first.

![Ask Office Map what keeps breaking. It answers from the requests.](../img/devpost/09-ask-office-map.png)
*Ask Office Map what keeps breaking. It answers from the requests.*

**Rovo in Automation** asks the agent about each new request and leaves an internal note. I tested it once: about 10 seconds after a request about Harbour, the note said "Nothing like this is open in Harbour."

### Office guide in Confluence

The **Office Map guide** macro puts the live map on a Confluence page, with Known issues by room, "Not working right now", "Where things are" and "New here?".

![The same office on a Confluence page, with room notes as known issues.](../img/devpost/11-confluence-guide.png)
*The same office on a Confluence page, with room notes as known issues.*

### Your own office

Out of the box the map is a two-floor sample office. **Set up your office** draws yours: rooms and doors on a grid, or a picture or PDF of the floor plan that the app traces into a draft. Nothing is saved until you check it and click **Save office**. The shot is the public preview, which replays a recorded tracing.

![A floor plan picture, traced into rooms you check before saving.](../img/devpost/10-floor-plan-traced.png)
*A floor plan picture, traced into rooms you check before saving.*

## How we built it

- **One Forge app:** a JSM queue page, a help center request-create panel, a Confluence macro, an Apps page, a Rovo agent with ten actions, a trigger, and an indexed entity property for JQL.
- **The office:** React, three.js and React Three Fiber in Custom UI, ported from the prototype.
- **Data stays in Atlassian.** A request's spot is an issue property. Room notes are in Forge storage.
- **An overnight factory.** One-page briefs, each with "Done when" lines a check or a screenshot can settle. An agent builds each in its own git worktree, and two reviewers, Claude and an OpenAI model, check it separately. These screenshots come from one command.
- **Tests:** 168, run by `npm test`. For the sample office and the help center check, I broke each safety rule on purpose, 15 rules in all, and a test caught every one.

## Challenges we ran into

- **The first real run of Load sample office failed.** A wrong import broke every storage call. It stopped before creating anything, and a count of the site afterwards showed nothing changed. The fix came with a test that loads the file the way Node does.
- **Add me returned a 404.** The first sample requests were made through the Jira API, with no request type, and JSM's participant API couldn't see them. They're now raised through JSM's own request API.
- **Who can see what.** The help center check runs as the app, because customers can't search issues. Then it asks Jira, as the customer, whether they can open the match. Anything but a clean yes gets the hedged line.

## Accomplishments that we're proud of

- **Real data stayed as it was.** 266 Facilities requests before and after the runs that wrote to the demo site.
- **The whole loop runs inside Atlassian:** report on the help center, see it on the map, resolve it, leave a note, see the note next time.

## What we learned

- **The model drops hedges.** My action said the stacked bathrooms "may be one problem". Rovo's answer left that phrase out. It still named no cause, but the wording I wrote isn't always the wording people get.
- **Proven as an admin isn't proven as a customer.** An admin can open every request, so the real site only showed the allowed path. The refused path is proven by unit tests and a labelled local preview, not by a real customer.

## What's next for Office Map

**Demand is the open question.** Every map or booking app for JSM I found has a small install count, 5 to 227 on 2026-12-03. The gap could be real, or few teams want a map; a one-floor office may be fine with a room dropdown. So first I'll talk to facilities managers who run their requests in JSM.

- **Run it as a real help center customer,** with two customer accounts and an organization.
- **Show the approver's name** on a room note. It shows "Facilities" today.
- **Trace more real floor plans.** The tracer was checked on three test plans. Next is plans from real offices, fixed by the people who run them.
