# Brief 05 proof: "Load sample office" and its undo

## What's built
- **Load sample office.** A panel at the foot of the queue (at the top when the project is empty) creates the prototype's 25 sample requests (`data/tickets.ts`, same rows as `office-map-poc/src/data/tickets.ts`) in the queue page's project, as the signed-in user, with `requestJira`:
  1. `GET /rest/api/3/issue/createmeta/<KEY>/issuetypes`, then that type's fields. It picks "Service request" (never a sub-task), and refuses before creating anything if the screen has a required field it can't fill, naming the field.
  2. One `POST /rest/api/3/issue/bulk`. Each request goes in with the summary "Sample: <prototype summary>", the label `office-map-sample`, a description saying it's made up, its map spot (`officeMap.location`) and a sample mark (`officeMap.sample` = `{ v: 1, category, channel }`). Only Office Map writes that property.
  3. The created ids and keys go into app storage right away (Forge KVS, key `sample-office:<KEY>`, through a resolver in `src/index.js`). If that write fails, the requests it just created are deleted again.
  4. The 11 resolved ones and the 2 in-progress ones are moved through the project's own workflow (see "Resolved" below).
- **Remove sample requests.** It asks first in the panel: "Delete 25 sample requests from FAC? Only requests Office Map created and labelled `office-map-sample` are deleted." Then for each issue **in the stored record** it reads the issue back by id and deletes it only if it has the same id, is still in the same project, still has the label and still has the sample mark. Otherwise it leaves it alone and says why. An issue that's already gone (404) is skipped. A refused delete stays in the record for the next try. Code: `static/office-map/src/data/sample.ts`.
- **Labelled as sample wherever they show.** Rows from `officeMap.sample` get a "Sample" tag and their summary starts "Sample:". The data tag reads "FAC requests from Jira · 25 sample". A real request is never tagged, even one someone labelled `office-map-sample` by hand: the tag comes from the property, which only the app writes. The 21 real FAC requests show exactly as before.
- **Empty project.** The local sample office no longer shows under a "Sample data" tag inside Jira. An empty project shows the empty map, "FAC has no requests yet" and a blue **Load sample office** button (`05-judge-path-selftest/sample-office-empty-standin/01-queue-page-office-map.png`). Outside Jira (vite dev, the plain self-test) the browser-only sample office is unchanged.
- **Kind and channel survive.** Sample requests keep the prototype's category (pin colour) and "Email" channel from the mark rather than the word guess.
- **Manifest.** One new scope, `storage:app`. Create, transition and delete all fall under the existing `write:jira-work`, and createmeta falls under `read:jira-work`. New `function` module `resolver` (handler `index.handler`), wired to the queue page as its resolver. Dependencies added: `@forge/resolver`, `@forge/kvs`.

## Proven
- `npm test`: **28 of 28** pass (`05-npm-test.log`). New `test/sample.test.mjs` (15 tests) runs `sample.ts` against a fake Jira (`data/fakeJira.ts`) and an in-memory store. It covers:
  - **Load:** 25 created in one bulk call; every one has the prefix, label and mark; the record equals what was created. Read back through `fetchRequests`, the rooms, spots, kinds, statuses and channels match the prototype.
  - **Undo, with 4 real requests on the site:** one is labelled `office-map-sample` by hand, and one is in project HR with both marks. Exactly the 25 created get DELETEd, all 4 real ones survive, and the hand-labelled one is never even read. A second undo makes no calls.
  - **Stale key:** an issue deleted by hand is skipped with no DELETE, and the other 24 go.
  - **Record alone isn't enough:** a recorded issue that lost its label, lost its mark, or moved project is kept.
  - **Tampered record:** a record listing the 4 real requests deletes nothing.
  - **Other cases:** malformed or other-project records are ignored. A 403 on one delete keeps that one in the record, and the next undo deletes it. Loading twice is refused. A required screen field refuses with no POST. A partly failed bulk create maps the right requests. A failed record write deletes what was just created.
  - **Mutation check:** I disabled the label and mark checks, and 2 tests failed. I removed the 404-skip, and 1 failed.
- Typecheck, build and `forge lint` pass (`05-checks.log`). Lint shows only the expected major-version approval for the new scope.
- `forge deploy -e development --approve MAJOR_VERSION_RULE` deployed **app version 4.0.0** (`05-deploy.log`). `forge install --upgrade --non-interactive … -e development` printed "Upgrade complete!" on the demo site (one-atlas-mxlo) and the dev site (thomassworkspace-38857794). Both show version 4, Up-to-date (`05-install-upgrade.log`). No consent prompt in the CLI.
- **Judge-path self-test: SELFTEST PASS, 9 of 9** (`05-judge-path-selftest/selftest.log`). `judge-path.mjs --sample-office` is new and opt-in. After the usual steps it clicks Load sample office and checks the sample count equals the stored count and every sample row's summary starts "Sample: ". It then clicks Remove, waits for the dialog, clicks "Delete 25 sample requests", and fails unless the record is empty and the real requests (count and open keys) are the same as before. It runs against the self-test's **local stand-in** (`?standin`: the built app with the fake Jira in the tab; the data tag says "local stand-in, not a site"):
  - `sample-office-standin`: FAC with 3 requests, FAC-2 labelled `office-map-sample` by hand. Before: FAC-1, FAC-2, FAC-3. Loaded: 28 total, 25 sample, 14 open sample rows. After the undo: FAC-1, FAC-2, FAC-3. 11 shots, from `08-sample-loaded.png` to `11-sample-removed.png`.
  - `sample-office-empty-standin`: an empty FAC, like a judge's new site. It goes 0 → 25 → 0 in 8 shots.

## Resolved sample requests on other workflows
The app never assumes transition ids. For each request it reads `GET …/transitions?expand=transitions.fields` and takes a transition into the Done status category, preferring names like "Resolve". If the screen asks for a resolution, it picks "Done" (or Fixed/Resolved, else the first). If there's no Done transition from the first status, it takes one In-progress step and looks again, up to 3 hops. Unit tests cover a direct resolve, a resolution screen and a two-step workflow.
**A workflow with no Done-category status:** the 25 requests are still created and can still be removed. The 11 that should be resolved stay in their first status, and the panel says "11 requests stayed in FAC's first status: the workflow has no transition to a Done status from here." Those 11 then show as open pins, not in history, so the map shows more open requests than the prototype. A transition screen with any other required field is treated the same way.

## Not proven yet: the real site
There is still no `factory/state/auth.json`. I didn't log in, take browser cookies, or create or delete anything on a site. So "one click makes the map look like the prototype, and undo removes only those" **has no real-site screenshots**. Owner, from the repo root, once this lane is merged:

```
cd .
(cd app && npm install && npm run e2e:browsers)        # once
node app/e2e/save-session.mjs --site demo               # log in, open Office Map, click "Allow access" if Forge asks (new scope), close the window
node app/e2e/judge-path.mjs --site demo --sample-office --out app/proof/05-judge-path-demo
```
Expect PASS. In `summary.json`, `sampleOffice.before.real` and `sampleOffice.after.real` should both be 21, `loaded.sample` 25, and `after.recorded` 0. Shots `08-sample-loaded.png` to `11-sample-removed.png`. The run creates 25 issues on the demo site and deletes them again. The place-a-pin step still writes a spot on one real unplaced FAC request, as in brief 04. If a run stops between load and undo, open Office Map and click "Remove sample requests" by hand.

## Unknowns and honest gaps
- **Delete permission.** The undo runs as the user, so they need "Delete issues" in the project. JSM's default scheme may give that only to admins. If Jira refuses, the panel says "Jira says you lack the Delete issues permission" and the record is kept for a retry. The owner is a site admin, so the demo should be fine.
- **Labels on the create screen.** If the project's create screen has no Labels field, the requests are created without the label, the panel says so, and the undo relies on the record and the `officeMap.sample` mark instead of the label. Tested with the fake. I don't know which case the demo FAC is.
- **Consent.** `storage:app` is a new scope, so Forge may show "Allow access" again the first time someone opens the page.
- **Ages and people differ from the prototype.** Jira sets `created` itself, so every sample request says "today", not "8w ago". The reporter is whoever clicked. The prototype's reporter goes into the description. Request participants are 0.
- **FAC-137 ("Kitchen tap drips all night")** is room-only in the prototype. A spot needs x and z, so it arrives with no spot and shows "Place on map", like FAC-138.
- **Room notes** (the green outlines on Kitchen and Harbour) are not loaded: notes aren't stored in Jira yet.
- **Project key renamed** after loading: the record is keyed by project key, so the button would no longer find it. The requests still carry the label and "Sample:" for a JQL clean-up (`labels = office-map-sample`).
- The bulk create and the KVS resolver have only run against the fake and in lint and deploy, not on a site yet.
