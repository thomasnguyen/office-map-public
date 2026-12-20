**Tagline:** Facilities requests on a 3D map of your office, in Jira. See which room keeps breaking.

Office Map puts the Jira Service Management facilities queue on a 3D office map. Repeat problems stand out by room. Demo requests are labelled Sample.

**Try it:** **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** on any JSM site · no site? [the preview](https://officemap-1pt.pages.dev/preview/) runs on sample data · [judges' guide](https://officemap-1pt.pages.dev/judges/) · [video](https://youtu.be/vr1Y4i7yvOM)

![Bathrooms stacked on two floors: the office turns to glass and a pipe joins them.](https://officemap-1pt.pages.dev/media/repeat-pipe.avif)

## Inspiration

"The tap is broken." Which tap? Facilities has to ask. When it breaks again, the next ticket looks unrelated.

In 2019, a Jira Service Management admin [asked for a floor map with pins](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580). On 2026-12-03, I searched the Marketplace and found no app putting requests on an indoor floor plan. A keyword search can miss an app.

## What it does

Open requests become pins inside the queue page. **Place on map** gives a request its missing location.

**Repeat problems** flags three or more requests of one kind in one room in 90 days. Stacked rooms count together: the sample office has 8 plumbing requests along one drain stack across two floors. The hint says they "may be one problem". It points to something worth checking, not a cause.

On the help center form, employees pick a room and problem. If a request they can open already covers it, **Add me** makes them a request participant.

After a fix, the app drafts a room note for a person to approve. The next reporter sees it before sending. A Confluence macro shows the live map and known issues.

![A request with no location: Place on map, click the room, and the pin drops in.](https://officemap-1pt.pages.dev/media/place-on-map.avif)

![On the help center form: the room and the problem picked, the open request that may be the same, and Add me instead of a duplicate.](https://officemap-1pt.pages.dev/media/help-center.avif)

![Resolving a request drafts the fix as a room note, which a person approves.](https://officemap-1pt.pages.dev/media/resolve-note.avif)

![The same office on a Confluence page, with room notes as known issues.](https://officemap-1pt.pages.dev/media/confluence-guide.avif)

## How Rovo is used

The **Office Map agent** has 11 actions: 6 read, 5 write. Each runs as the person asking (`asUser`). "The aircon in Harbour is freezing" finds the open request and offers Add me. "What keeps breaking?" returns repeat problems by room.

A Jira Automation rule, added by hand, passes new requests to Rovo for an internal note about that room's open requests and past fixes. It has run on one demo request; real traffic is untested.

![The Office Map agent in Rovo, told the aircon in Harbour is freezing: it finds the open request and offers Add me.](https://officemap-1pt.pages.dev/media/rovo.avif)

## How we built it

One Forge app, with React, three.js and React Three Fiber in Custom UI.

| Atlassian piece | Job |
|---|---|
| Jira Service Management queue page | Requests on the map |
| Help center request-create panel | Pick a room, check existing requests |
| Issue entity property | Find rooms in JQL: `officeMapRoom = "l1-harbour"` |
| Forge storage | Draft and approved room notes |
| Rovo agent | 11 actions, as the person asking |
| Confluence macro | Live office guide |

Requests and room notes stay in Atlassian. The outside call sends an uploaded floor-plan picture to Llama 4 Scout on Cloudflare Workers AI, through a Forge queue consumer. An admin checks the traced rooms before saving, or draws the office by hand.

Coding agents built it one brief at a time. The repo has 222 unit tests.

![A floor plan picture, traced into rooms you check before saving.](https://officemap-1pt.pages.dev/media/floor-plan-traced.avif)

## Challenges we ran into

The Facilities template required three fields our sample requests hadn't filled. **Add me** returned 404 until we created samples through the request API.

The help center asks Jira whether the customer can open a match. Without a clear yes, it hides the key, summary and name. That path has unit tests, but still needs a real customer account test.

## Accomplishments that we're proud of

A fix stays with the room after its request closes. The next reporter can read it in the help center. The demo site's 266 real requests stayed unchanged across runs. The app removes only requests it created that still have the sample label and a summary starting with "Sample:".

## What we learned

A fresh site exposes what a demo hides. Working as an admin doesn't prove it works for a customer.

## What's next for Office Map

**Demand isn't proven.** Map and booking apps for Jira Service Management had 5 to 227 installs when checked on 2026-12-03. Next: talk to facilities managers and test real offices.

Pricing per Jira Service Management agent is planned, not live. There is no Marketplace listing yet.

**Early interest.** I asked people who handle office operations and facilities requests on LinkedIn whether they'd use Office Map. Four replied. Interest, not customers yet.

| Who | Role | What they said |
|---|---|---|
| Luis | Facilities Technician | "I’d use it for repeat calls. We sent someone out twice for the same leak because the second ticket looked like a new issue." |
| Avery | Workplace Operations Lead | "Yep, I’d pull this up before our weekly maintenance check-in. Took me a sec to find the old requests, but that’s the part I’d use most." |
| Maya | Office Coordinator | "yeah id use it. “sink leaking” is not much help when we have 3 kitchens lol" |
| Anonymous | Not given | "I’d try it. We already require a location in Jira, but people enter “upstairs” and “second floor” for the same place. Picking a room would help. Who updates the map when a room gets renamed?" |

![A new space starts empty, and one click loads 25 labelled sample requests.](https://officemap-1pt.pages.dev/media/try-it.avif)
