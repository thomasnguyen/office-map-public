**Tagline:** Facilities requests on a 3D map of your office, in Jira. See which room keeps breaking.

Office Map is a Forge app that puts the Jira Service Management facilities queue on a 3D map of your office. Every request is a pin in its room, the room that keeps breaking stands out, and the fix stays on the room. The Office Map agent in Rovo answers by room.

**Try it:** **[Install Office Map](https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence)** on any JSM site · no site? [the preview](https://officemap-1pt.pages.dev/preview/) runs on sample data · [judges' guide](https://officemap-1pt.pages.dev/judges/) · DRAFT: video link

![Bathrooms stacked on two floors: the office turns to glass and a pipe joins them.](https://officemap-1pt.pages.dev/media/repeat-pipe.avif)

## Inspiration

A facilities request says what broke, not where. "The tap is broken." Someone writes back to ask which tap. And the room that keeps breaking looks like a list of unrelated tickets. A JSM admin asked the Atlassian Community for "a map view of each floor" to "drop a little pin of where the issue is" in 2019 ([thread](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)). On 2026-12-03 I searched the Marketplace and found nothing that puts JSM requests on an indoor floor plan.

## What it does

- **The queue as an office.** One pin per open request, on both floors, inside the JSM queue page. A request with no location gets **Place on map**.
- **Repeat problems, by place.** Three or more requests of one kind in one room in 90 days, and rooms stacked on two floors count together: 8 plumbing requests on one drain stack in the sample office. It says they "may be one problem" and never claims a cause.
- **Report by clicking the map.** On the help center form, pick the room and the problem. If it's already reported, **Add me** makes you a request participant instead of a duplicate.
- **The fix stays on the room.** Resolve a request and the app drafts a room note; a person approves it. The next reporter sees it before they send.
- **Everywhere else:** a Confluence page with the live map and known issues, and your own office from a drawn plan or an uploaded floor-plan picture you check before saving.

![A request with no location: Place on map, click the room, and the pin drops in.](https://officemap-1pt.pages.dev/media/place-on-map.avif)

![On the help center form: the room and the problem picked, the open request that may be the same, and Add me instead of a duplicate.](https://officemap-1pt.pages.dev/media/help-center.avif)

![Resolving a request drafts the fix as a room note, which a person approves.](https://officemap-1pt.pages.dev/media/resolve-note.avif)

![The same office on a Confluence page, with room notes as known issues.](https://officemap-1pt.pages.dev/media/confluence-guide.avif)

## How Rovo is used

The **Office Map agent** (`rovo:agent`) has 11 actions: 6 read, 5 write. Every action runs as the person asking (`asUser`), so it can't show a request they couldn't open. Ask "the aircon in Harbour is freezing" and it finds the open request and offers Add me; ask "what keeps breaking?" and it names the repeat problems by room. A Jira Automation rule you add by hand hands each new request to the agent, which leaves an internal note with what's open and what's been fixed in that room.

![The Office Map agent in Rovo, told the aircon in Harbour is freezing: it finds the open request and offers Add me.](https://officemap-1pt.pages.dev/media/rovo.avif)

## How we built it

| Atlassian piece | The job it does |
|---|---|
| JSM queue page | The map, beside the request list |
| Help center request-create panel | Click the room, pick the problem, Add me |
| Issue entity property | A request's room, findable in JQL: `officeMapRoom = "l1-harbour"` |
| Forge storage | Room notes, approved or waiting |
| Rovo agent, 11 actions | Answers by room, as the person asking |
| Confluence macro | The office guide, with known issues |

React, three.js and React Three Fiber in Custom UI. Requests and notes stay in Atlassian; the only outside call is an uploaded floor-plan picture, traced by a vision model (Llama 4 Scout on Cloudflare Workers AI) in a Forge queue consumer. 222 tests, run by `npm test`. Built with an overnight factory of coding agents, one brief at a time.

![A floor plan picture, traced into rooms you check before saving.](https://officemap-1pt.pages.dev/media/floor-plan-traced.avif)

## Challenges we ran into

- **Atlassian's Facilities template broke the sample office** on a fresh site: its request type required three fields the sample didn't fill. The sample now fills them, with tests.
- **Add me returned a 404** until sample requests were raised through JSM's own request API.
- **Who can see what:** the help center check asks Jira, as the customer, whether they can open a match. Anything but a clean yes shows a line with no key, summary or name.

## Accomplishments that we're proud of

- **The whole loop runs inside Atlassian:** report on the help center, see it on the map, resolve it, keep the fix, read it next time.
- **Real data stayed as it was:** on the demo site, 266 requests before and after every run. The app only deletes what it made and labelled.

## What we learned

A fresh site finds what a demo site hides, and proven as an admin isn't proven as a customer.

## What's next for Office Map

**Demand isn't proven yet.** Map and booking apps for JSM have 5 to 227 installs (2026-12-03). Next: talk to facilities managers who run JSM, test as real help center customers, and trace real offices' floor plans.

**Early interest.** I asked on LinkedIn whether people would use it. Four replied. Interest, not customers yet.

| Who | Role | What they said |
|---|---|---|
| Luis | Facilities Technician | "I’d use it for repeat calls. We sent someone out twice for the same leak because the second ticket looked like a new issue." |
| Avery | Workplace Operations Lead | "Yep, I’d pull this up before our weekly maintenance check-in. Took me a sec to find the old requests, but that’s the part I’d use most." |
| Maya | Office Coordinator | "yeah id use it. “sink leaking” is not much help when we have 3 kitchens lol" |
| Anonymous | Not given | "I’d try it. We already require a location in Jira, but people enter “upstairs” and “second floor” for the same place. Picking a room would help. Who updates the map when a room gets renamed?" |

![A new space starts empty, and one click loads 25 labelled sample requests.](https://officemap-1pt.pages.dev/media/try-it.avif)
