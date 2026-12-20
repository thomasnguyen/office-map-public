# For reviewers

Office Map is an Atlassian Forge app for facilities teams that run their requests in Jira Service Management. It puts
each request on a 3D model of the office inside the JSM queue page, flags rooms where the same kind of problem keeps
coming back, and keeps what fixed a room as a room note. Employees report by clicking the map on the help center form,
the **Office Map agent** in Rovo answers by room, and a Confluence macro shows the live office. Codegeist 2026, Apps
for Business Teams.

Every request in the screenshots and the preview is sample data, made by the app's sample button and labelled
"Sample:".

## Start here (5 minutes)

1. **Watch the video (3:35):** https://youtu.be/vr1Y4i7yvOM
2. **Try the preview, nothing to install:** https://officemap-1pt.pages.dev/preview/ (sample data; the floor-plan
   tracing there replays a recorded result, no model runs).
3. **Install it on your own site:** the [install link][install] on a Jira Service Management site where you're an
   admin (Confluence and Rovo optional). Then **Apps › Office Map**, **Open Office Map** (or **Create a Facilities
   space for me**), **Try it with sample data**, and the five steps of **Take the tour**. **Remove sample requests**
   takes the sample out. Step by step: the [judges' guide](https://officemap-1pt.pages.dev/judges/) (same text in
   [docs/judges.md](docs/judges.md)).
4. **Open these to check the strongest claims:**

| Claim | Open |
|---|---|
| One Forge app: queue page, Apps page, help center panel, Confluence macro, Rovo agent with 11 actions, a create trigger, a queue consumer, an indexed issue property | [`app/manifest.yml`](app/manifest.yml) |
| A request's room is saved on the Jira issue, so JQL finds it: `officeMapRoom = "l1-harbour"` | `jira:entityProperty` in [`app/manifest.yml`](app/manifest.yml) |
| Every agent action calls Jira and Confluence as the person asking (`asUser`) | `agentFor` in [`app/src/index.js`](app/src/index.js), [`app/src/rovo.js`](app/src/rovo.js) |
| The help center shows a matching request only if the person can already open it; otherwise a line with no key or summary | [`app/src/portal.js`](app/src/portal.js), [`06-REPORT.md`](app/proof/06-REPORT.md) |
| Real requests are left as they were: the demo site's 266 real requests, same keys before and after each run | [`05-census.log`](app/proof/05-census.log), [`38-census.log`](app/proof/38-census.log), [`21-REPORT.md`](app/proof/21-REPORT.md) |
| Remove deletes only requests the app made, still labelled `office-map-sample`, summary still "Sample:" | [`app/test/sample.test.mjs`](app/test/sample.test.mjs), [`05-REPORT.md`](app/proof/05-REPORT.md) |
| Safety rules tested by breaking them: 7 for the sample undo, 8 for the help center check, each caught by a failing test | [`05-REPORT.md`](app/proof/05-REPORT.md), [`06-REPORT.md`](app/proof/06-REPORT.md) |

## By judging criterion

- **Impact.** Atlassian ships a Facilities template for JSM with no floor-plan view; a JSM user asked the Community for
  a "map view of each floor", and the reply knew of no Marketplace app for it. Sources are in the [README](README.md#why-office-map-exists).
  There are no customers yet, so no time-saved figures.
- **Innovation.** Repeat problems by place: three or more requests of one kind in one room in 90 days, and rooms
  stacked on two floors counted together as "may be one problem" (`WINDOW_DAYS`, `REPEAT_MIN` in
  [`app/shared/insights.js`](app/shared/insights.js)). It never names a cause.
- **Execution.** Each feature was run on a real JSM site with screenshots and a report in [`app/proof/`](app/proof),
  including the room builder ([19](app/proof/19-REPORT.md)) and floor-plan upload ([20](app/proof/20-REPORT.md)). The
  judge's path was also run on a fresh, empty site ([33](app/proof/33-REPORT.md), [34](app/proof/34-REPORT.md)).
- **Design.** The preview, or `docs/readme/*.avif` loops. Astra scored the 3D scene 7 out of 10 at best
  ([22-REPORT.md](app/proof/22-REPORT.md)).
- **Rovo.** 11 actions: 6 read (GET), 5 write (3 CREATE, 2 UPDATE). Asked "What keeps breaking in the office?" on the
  demo site, it named the sample office's three repeat problems ([08-REPORT.md](app/proof/08-REPORT.md),
  [screenshot](app/proof/08-rovo-what-keeps-breaking.png)). A new request with no spot is pinned from its words by
  the agent's place-on-map code, run by the create trigger, in under 9 seconds on the demo site, with a hedged internal note
  ([43-REPORT.md](app/proof/43-REPORT.md)). A Jira Automation rule, added by hand ([docs/setup.md](docs/setup.md)),
  has the agent note each new request. Sites without Rovo get the same actions in a chat panel on the queue page.

## What's sample, what's real

| | |
|---|---|
| **Real** | The app, its Forge modules, JSM statuses and workflow, request participants, the issue property, Rovo, Confluence, the demo site's 266 real requests |
| **Sample** | The two-floor office (invented, in the code), the 25 "Sample:" requests, the "Sample note:" on Harbour, the room notes in screenshots |
| **Not live** | Marketplace listing and pricing (planned per JSM agent) |

**One outside call.** Requests and room notes stay in Atlassian. An uploaded floor-plan picture is sent from the
backend to a vision model (Llama 4 Scout on Cloudflare Workers AI, through the owner's Worker): see
`external.fetch` in [`app/manifest.yml`](app/manifest.yml) and [`app/src/planTrace.js`](app/src/planTrace.js). That
egress means the app is not eligible for Runs on Atlassian.

## Check the numbers

From the repo root.

| Count | Command | Prints |
|---|---|---|
| Rovo actions | `grep -c 'handler: index.rovo' app/manifest.yml` | 11 |
| Unit tests | `cd app && npm install && npm test`, the `ℹ tests` line | 222 (counted in the source; not re-run for this page) |
| Proof reports | `ls app/proof \| grep -c REPORT` | 42 |
| Proof screenshots | `find app/proof -name '*.png' -o -name '*.jpg' \| wc -l` | 956 |
| Browser scripts | `ls app/e2e/*.mjs \| wc -l` | 26 |
| Briefs | `ls factory/briefs/*.md \| wc -l` | 45 |
| Gate checks per lane | `node -p "require('./factory/checks.json').checks.length"` | 10 (8 blocking) |
| Two-model review rounds | `grep -h -E '^(### )?Review round' factory/briefs/*.md \| wc -l` | 8 |

How it was built (an overnight factory of coding agents, one brief at a time): [`factory/FACTORY.md`](factory/FACTORY.md)
and the README's [How it was built](README.md#how-it-was-built).

## Limits

- **Help center check proven as an admin**, who can open every request. The "can't see it" path is proven by unit
  tests and a labelled local preview, not a real customer account.
- **Saving a room note or a Confluence page from Rovo** is covered by unit tests only. The Automation note ran once on
  the demo site, on a test request ([screenshot](docs/img/automation-note.png)).
- **Rovo dropped a hedge once:** the action said "may be one problem" and the answer left it out, though it named no
  cause ([08-REPORT.md](app/proof/08-REPORT.md)). A later run kept it word for word ([43-REPORT.md](app/proof/43-REPORT.md)).
- **Review got lighter.** Only briefs 01, 03, 04, 05 and 06 had the two-model blind review (Opus and Astra). After the
  switch to speed mode there was one reviewer or none; several briefs record no review.
- **The 3D scene stalled at 7 out of 10.** Brief 22 aimed for 9; seven rounds scored 6.5 to 7.
- **No customers yet.** Demand is the open question (README, What's next).

[install]: https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence
