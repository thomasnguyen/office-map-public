# Brief 38: no service space? Office Map makes one

Dec 4, 2026. Designer lane. Built, unit-tested, and the list view proven on the demo site (development, FAC).
**The create has not run on a real Jira yet.** That is the fresh-site step, after the production deploy.

## What a judge sees now

**Apps › Office Map** in Jira's sidebar. Same shell as the queue page: a white column, and the model on its mat
beside it, both floors, empty.

- **No service space on the site:** one filled button, **Create a Facilities space for me**, and under it "A Jira
  Service Management space called Facilities, from Atlassian's Facilities template. You can rename or delete it
  later." While it works: "Jira is building the space from its Facilities template." Then "Facilities (FAC) is
  ready", and the page goes to the new space's **Queues › Office Map**, where **Try it with sample data** is the next
  click. I kept it two clicks: a button that says it creates a space shouldn't also load 25 requests.
- **Service spaces exist:** the list, the space Office Map uses first and marked, each with **Open Office Map**.
  The create is a quiet link under the list.
- **Not a Jira admin:** "A Jira admin sets Office Map up. Once they have, it's in your service space under
  Queues › Office Map." Nothing else.

## The new scope (the install consent changes)

**`manage:jira-configuration`.** Atlassian's scope table describes it as "Take Jira administration actions (for
example, create projects and custom fields…)". `manage:jira-project` covers project settings, versions and
components, not creating a project. It is a broad scope for one button; the manifest and the guide's permission
table both say the create is the only thing that uses it. I read the scope table, not the endpoint's own page (it
wouldn't load), so the first real create is also the check that this scope is enough.

- Adding it made a major version: development is now 15.1.0. The demo site's development install was upgraded with
  `forge install --upgrade --non-interactive` (Jira, then Confluence). **No consent click was asked.**
- **Production:** an existing install stays on the old version until it is upgraded. The fresh site will need
  `forge install --upgrade` for production (or Update in Manage apps) before Apps › Office Map shows there.

## Done when

| Line | Result | Proof |
|---|---|---|
| Unit tests for the create resolver | **PASS**, 6 tests on a fake Jira: the list and the chosen space; a non-admin gets nothing and the create is refused before anything is sent; FAC, the Facilities template key, service_desk, the caller as lead, nothing taken from the payload; the key falls to FACS, FAC2… and the name to what Jira offers; a refusal carries Jira's words and the by-hand way; no account id, no create | `test/home.test.mjs`, `38-checks.log` (160 tests) |
| The Apps page on the demo site, list view | **PASS.** "11 service spaces on this site", Facilities first and marked "Office Map uses this space", the one filled button on it. **Open Office Map** lands on FAC's queue page. Nothing was created | `38-site/01-apps-page-list.png`, `38-site/02-opened-fac-queue-page.png`, `38-site/01-list.log`, `38-judge-path-home/` |
| Demo site untouched | **SAME**: 266 FAC requests, 0 sample. Setting still FAC, request type 44 | `38-census.log`, last line of `38-site/01-list.log` |
| A space created on the fresh site, landing on its queue page | **NOT DONE**: waits for the production deploy | |
| Docs updated | **DONE.** Step 2 is "Open Apps › Office Map" in `docs/devpost/story.md` (still three lines), `README.md`, `FOR-REVIEWERS.md`, `docs/pitch/one-pager.md` and `docs/judges.md`; the guide's permission table has the new scope. Guide rebuilt | `38-checks.log` |
| The gate passes | Local parts pass: typecheck, build, `forge lint` (no issues), 160 unit tests, copy lint. I didn't run the gate's own site checks | `38-checks.log` |

Off the site, `38-local/` (17 checks, `38-local.mjs`): no space and the create, the landing with Try it ready, the
list, a failed create, someone who isn't an admin, and the start on a new empty space. Not proof of a real site.

## Decisions worth a second look

- **The start now also shows on an empty space while Office Map is set to another one.** Without it, a space made
  on a site that already uses Workplace would land on a page with no "Try it". Its line says "Moves Office Map from
  Workplace to Facilities and adds 25 made-up requests…", and "Choose a request type instead" opens the switch
  prompt with Cancel. A space with requests of its own is unchanged.
- **Key and name are chosen on the server**: FAC, else FACS, FAC2 to FAC9; "Facilities", else what Jira offers
  (probably "Facilities 2"). The page sends nothing.
- **The space is labelled by its description**: "Created by Office Map from Atlassian's Facilities template."
- **`drive.mjs home:create`** refuses on the demo and dev sites before it opens a page. It needs `--url`.

## Changed

- `app/manifest.yml`: `jira:globalPage` `office-map-home`, scope `manage:jira-configuration`.
- `app/src/home.js`, `app/src/index.js`: `officeMapHome`, `createFacilitiesSpace`.
- `static/office-map/src/ui/Home.tsx`, `home.css`, `data/home.ts`, `forge.ts`, `main.tsx`.
- `ui/SpacePicker.tsx`, `ui/Tour.tsx`: the start on a new empty space.
- `e2e/drive.mjs` (`home`, `home:open:<KEY>`, `home:create`), `e2e/judge-path.mjs --home`.
- Tests: `test/home.test.mjs`, and additions to `manifest`, `drive-actions` and `tour` tests.
- Docs: the five above, `docs/feature-map.md`, the rebuilt guide page.

## Still unknown

- **Whether Jira accepts the create**: the template key `com.atlassian.servicedesk:simplified-facilities-service-desk`
  is from Atlassian's Create project table; whether a Forge app acting as the admin may use it, and how long it
  takes, I haven't seen.
- **Whether the new space's queue page is there the moment the create returns.** If Jira needs a moment, the page
  may land on the queues list first.
- **The fresh site already has Workplace**, so the create there is the quiet link, and the landing is the "Moves
  Office Map from Workplace…" case. The no-space state has only been seen on the local preview.
- **The docs now say "Office Map makes one."** True only once the fresh-site create passes; don't publish the guide
  page before then.
- **`docs/img/judges-consent.png`** shows the install page without the new permission. It needs a re-shoot after
  the production deploy.
- Lane 37b's `tour.css` line and screenshots aren't in this lane yet.

## What a human must still do

1. Deploy production, then upgrade the fresh site's install so Apps › Office Map shows there.
2. Tell me, and I'll create the space on the fresh site and add the shots.
