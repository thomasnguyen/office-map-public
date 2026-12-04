# Office Map

**See every facilities request on a 3D map of your office, inside the Jira Service Management queue you already use.**

## Who it's for

The office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management. Your JSM admin installs it. Employees don't install anything.

## The problem

- **"The tap is broken."** Which tap? Someone writes back to ask, or walks the floor to find it.
- **The same problem gets reported twice.** Each copy is one more request to read and close.
- **The same room breaks again, and nobody sees it.** In a list, six plumbing requests in one set of bathrooms look like six separate jobs.

## What you get on day one

- Every open request as a pin on a 3D map of your office, in your JSM queue page, with its real status.
- Employees click the spot on the help center form. If it's already reported, and they can open that request, they click **Add me** and become a request participant instead of raising a duplicate.
- Repeat problems flagged by room, including rooms stacked on two floors. The hint says what's worth checking, never the cause.
- A room note on what fixed it last time, approved by a person, shown to the next person who reports there.
- A Rovo agent that answers "what keeps breaking?" from the same queue. Sites without Rovo get the same answers in a panel on the map.
- A Confluence page for the whole office: the live map and what's not working right now.

**Not yet: your own floor plan.** Today the app draws one sample office, two floors, defined in the code. Loading your own plan is next.

## Why not a separate facilities platform

| The alternative | What it asks of you |
|---|---|
| ServiceNow Workplace Service Delivery | Fulfiller licences, "the priciest seats ServiceNow sells", and a floor plan exported from AutoCAD, one file per floor ([Elia](https://www.elia.io/blog/servicenow-workplace-service-delivery-overview)) |
| ServiceChannel | A separate platform, priced per location ([Facilio](https://facilio.com/blog/servicechannel-pricing)) |
| Planon, Archibus | Enterprise workplace systems, priced by quote |
| UpKeep, MaintainX, Limble | About $20 to $75 per technician seat a month, and a second system ([UpKeep](https://www.upkeep.com/), [rfp.wiki](https://rfp.wiki/specialty-industries/facility-management-software/maintainx/limble)) |
| **Office Map** | No new system, no CAD export, no per-seat platform licence, nothing to migrate. It works on the requests, statuses and request participants already in JSM |

## Proof

Only measured facts. There are no customers yet, so there are no time-saved figures and no quotes.

- Run on a real JSM site with Rovo (an Atlassian demo site), every feature with screenshots.
- 120 frames a second inside the Jira queue page, on a MacBook Pro.
- **Try it with sample data** adds 25 labelled "Sample:" requests and one sample room note. **Remove sample requests** deletes exactly those. The site's 266 real requests were the same before and after.

## Try it

Install it, open **Apps › Office Map**, pick a service space (or let it create a Facilities one), and click **Try it with sample data**. Then click the five steps of **Take the tour**: it ends by asking "What keeps breaking in the office?"

## Pricing

**Planned, not live.** Per JSM agent, not per Jira user, which Atlassian allows for apps that only use JSM ([Atlassian Developer docs](https://developer.atlassian.com/platform/marketplace/setting-the-price-for-jsm-only-apps)). A company with 500 Jira users and 3 JSM agents, all in facilities, would pay for 3 seats. The price isn't set.

## The open question

Demand. The map and booking apps for JSM I found have 5 to 227 installs, and a one-floor office may be fine with a room dropdown. The next step is talking to facilities teams who run their requests in JSM.
