# For reviewers

Office Map is an Atlassian Forge app for facilities teams that run their requests in Jira Service Management. It puts
each request on a 3D model of the office in the JSM queue page, flags rooms where the same kind of problem keeps
coming back, and keeps what fixed a room as a room note. Employees report on a map in the help center, a Rovo agent
answers "what keeps breaking?", and a Confluence macro shows the live office. Built for Codegeist 2026, Business Teams.

Every claim below has a file to open or a command to run. All requests you see in screenshots are sample data, made
by the app's **Load sample office** button and labelled "Sample:".

## The strongest facts

- **Every shipped feature ran on a real JSM site.** An Atlassian demo site with JSM and Rovo: the queue page, Place on
  map, the help center panel, room notes, the Rovo agent and the Confluence macro, each with screenshots in
  [`app/proof/`](app/proof) and a report per brief.
- **Real requests are left as they were.** The demo site's Facilities project has 266 real requests. After the sample
  office, help center, feature-map and Add me runs, a read-only count found the same 266 by key, 0 missing, 0 extra
  ([`05-census.log`](app/proof/05-census.log), [`06-REPORT.md`](app/proof/06-REPORT.md),
  [`14-census.log`](app/proof/14-census.log), [`21-REPORT.md`](app/proof/21-REPORT.md)).
- **Safety rules are tested by breaking them.** 15 rules (7 for the sample office's undo, 8 for the help center's
  "already reported" check) were each broken on purpose, and a test failed every time
  ([`05-REPORT.md`](app/proof/05-REPORT.md), [`06-REPORT.md`](app/proof/06-REPORT.md)).
- **Already reported, then Add me, on the real site.** With the sample office loaded, the help center (Level 1 Kitchen,
  Plumbing) offered "Add me to FAC-1125", and clicking it made the admin a request participant, checked over the JSM
  REST API ([`21-REPORT.md`](app/proof/21-REPORT.md), [`21-portal-addme.png`](app/proof/21-portal-addme.png)). A
  request is shown only if the person can already open it; otherwise the panel says "An open request about this in this
  room may already cover it." No key, no summary ([`06-REPORT.md`](app/proof/06-REPORT.md)).
- **Rovo answers from the same queue.** Asked "What keeps breaking in the office?" on the demo site, it named the
  three repeat problems in the sample office ([`08-REPORT.md`](app/proof/08-REPORT.md),
  [`08-rovo-what-keeps-breaking.png`](app/proof/08-rovo-what-keeps-breaking.png)).
- **90 unit tests, and a 10-check gate on every lane.** Install, typecheck, build, `forge lint`, tests, deploy, the
  real-site judge path and the help center panel ([`factory/checks.json`](factory/checks.json)).

## Five minutes in the repo

**Minute 1: the app's shape.** Open [`app/manifest.yml`](app/manifest.yml). One Forge app: a JSM queue page, a help
center request-create panel, a Confluence macro, a Rovo agent with ten actions, a trigger, and an indexed entity
property so JQL can find a request's room. The manifest allows no outside calls.

**Minute 2: where a request's spot lives.** It's an issue property, `officeMap.location`, on the Jira issue itself.
[`app/src/`](app/src) holds the resolvers. The office plan is in
[`app/static/office-map/src/data/office.ts`](app/static/office-map/src/data/office.ts), and repeat problems are worked
out in `app/static/office-map/src/insights.ts`: three or more of one kind in one room in 90 days, plus rooms stacked on
two floors.

**Minute 3: the sample office and its undo.** [`app/test/sample.test.mjs`](app/test/sample.test.mjs). Remove deletes a
request only if the app made it, it still has the `office-map-sample` label and its summary still starts with
"Sample:". Then [`05-REPORT.md`](app/proof/05-REPORT.md) for the rules broken on purpose and the before-and-after count.

**Minute 4: the real-site proof.** [`app/e2e/judge-path.mjs`](app/e2e/judge-path.mjs) clicks through the queue page
with screenshots; the gate runs it on every lane. [`docs/feature-map.md`](docs/feature-map.md) has a
[`drive.mjs`](app/e2e/drive.mjs) command for every shipped feature. Then pick any `app/proof/NN-REPORT.md` and its
screenshots.

**Minute 5: the factory.** [`factory/FACTORY.md`](factory/FACTORY.md) has the rules and the honesty rules (JSM's real
status names, "request participants", hedged hints). [`factory/briefs/`](factory/briefs) has the 24 briefs; the first
ones carry their review rounds at the bottom, for example
[`01-forge-hello-3d.md`](factory/briefs/01-forge-hello-3d.md) with three. [`factory/review.mjs`](factory/review.mjs) is
the two-model review, and [`factory/playbooks/overnight.md`](factory/playbooks/overnight.md) is the coordinator's loop,
including the speed mode it switched to.

## Thirty seconds in the app

1. Install it from the [install link][install] on a Jira Service Management site where you're an admin (Confluence optional).
2. Open **Apps › Office Map**. Click **Open Office Map** on a service space, or **Create a Facilities space for me** if
   the site has none. Then click **Try it with sample data**: 25 made-up requests, each labelled Sample, and one
   sample room note.
3. Click the five steps of **Take the tour**. Each opens the thing it names: both floors, the repeat problem (a pipe
   joins the Level 2 Bathrooms to the ones below, and the hint says they "may be one problem"), Harbour's room note,
   the help center's report form, and the agent's chat with "What keeps breaking in the office?" asked for you.
4. When you're done, **Remove sample requests**.

On a site that already has the sample office, the tour is there when you open the page. The long way, screen by
screen: [docs/judges.md](docs/judges.md).

## What's sample, what's real

| | |
|---|---|
| **Real** | The app, its Forge modules, the JSM statuses and workflow, request participants, the issue property, Rovo, Confluence, the demo site's 266 real Facilities requests |
| **Sample** | The office plan (one invented office, two floors, in the code), the 25 "Sample:" requests, the "Sample note:" on Harbour that loads with them, and the room notes in the screenshots |
| **Planned, not live** | Pricing per JSM agent. The app isn't on the Marketplace |

## Check the numbers

Run each from the repo root.

| Count | Command | Prints |
|---|---|---|
| Briefs | `ls factory/briefs/*.md \| wc -l` | 24 |
| Roadmap rows done | `grep -c '\| done \|' factory/roadmap.md` | 20 |
| Gate checks | `node -p "require('./factory/checks.json').checks.length"` | 10 |
| Two-family review rounds | `grep -h -E '^(### )?Review round' factory/briefs/*.md \| wc -l` | 8 |
| Speed-mode merges | `grep -l 'Merged in speed mode' factory/briefs/*.md \| wc -l` | 8 |
| Astra critiques of the 3D scene | `ls app/proof/*critique* \| wc -l` | 15 |
| Proof reports | `ls app/proof \| grep -c REPORT` | 19 |
| Proof screenshots | `find app/proof -name '*.png' \| wc -l` | 217 |
| Browser scripts | `ls app/e2e \| wc -l` | 13 |
| Unit tests | `cd app && npm test` on Node 24, the `ℹ tests` line | 90 |

## Limits

- **One office, in the code.** Every customer would see the same sample office today. The room builder
  ([brief 19](factory/briefs/19-room-builder.md)) is being built and isn't merged.
  <!-- Brief 19: when it merges, replace this line with what shipped and where its proof is. -->
- **The help center check was proven as an admin**, who can open every request. The "can't see it" path is proven by
  unit tests and a labelled local preview, not a real customer account.
- **Saving a room note or a Confluence page from Rovo** is covered by unit tests only. The Automation note has run once, on a test request (docs/img/automation-note.png)
  that needs the site owner's **Connect** click.
- **Rovo dropped a hedge once.** The action said "may be one problem"; Rovo's answer left that out. It still named no
  cause.
- **The review got lighter overnight.** Opus and Astra each reviewed briefs 01, 03, 04, 05 and 06 without seeing the
  other's verdict; from speed mode on, one Opus reviewer did. Five merged briefs (13, 14, 16, 17, 18) have no review recorded.
- **No customers yet**, so there are no time-saved figures and no quotes. Demand is the open question (README,
  What's next).
- **The 3D scene scored 7 out of 10** from Astra after two design passes.
  <!-- Brief 22 (scene to a 9): when it merges, update this score from app/proof/22-REPORT.md. -->

[install]: https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence
