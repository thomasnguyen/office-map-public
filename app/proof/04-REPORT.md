# Brief 04 proof: real JSM requests on the map, pin spots as issue properties

## What's built
- **Requests from Jira.** Inside Jira the app reads the queue page's project with the bridge's `requestJira` (as the signed-in agent): `POST /rest/api/3/search/jql`, JQL `project = "<KEY>" ORDER BY created DESC`, 100 per page, up to 500. The key comes from the page context (`extension.project.key`). `FAC` (`DEFAULT_PROJECT_KEY` in `static/office-map/src/data/jira.ts`) is used only when the page doesn't say. Keys are checked against Jira's key pattern before they go into JQL.
- **Spots as issue properties.** A request's spot is `officeMap.location` = `{ roomId, x, z }` (plan metres, rounded to cm), written with `PUT /rest/api/3/issue/<key>/properties/officeMap.location`. The search asks for the property with each issue (`properties: ["officeMap.location"]`). If Jira ever returns no `properties` at all, the app reads each spot with a GET instead. A stored spot with an unknown room or non-numeric x/z counts as "no spot".
- **JQL.** `jira:entityProperty` module `office-map-location` indexes `roomId` (string, alias `officeMapRoom`), `x` and `z` (number, `officeMapX`/`officeMapZ`). Example: `officeMapRoom = "l1-harbour"`.
- **Queue beside the map**, ported from the prototype: open requests, the ones without a spot first with **Place on map**, then "Click where FAC-n is" over the map. The pin shows at once. The row says "saving…" until Jira accepts the PUT. If Jira refuses, the pin goes back and the queue shows the error in words.
- **Statuses.** The pill shows the request's own Jira status name (e.g. Waiting for support, In progress, Resolved). Colour and pin state come from the status category (To Do / In Progress / Done).
- **Sample data stays.** Outside Jira, or when the project has no requests, the app shows the sample office and the tag says "Sample data" ("Sample data · FAC has no requests yet" in an empty project). Real requests are tagged "FAC requests from Jira" and never "sample". Sample placements stay in the browser, never in Jira.
- **Room notes are sample-only (review fix 1).** The invented room notes (note badges, green outlines on Kitchen and Harbour) load only with sample data. Inside Jira the app starts with no notes. The empty-project branch loads them together with the sample office, so notes show only under the "Sample data" tag.
- **Floor tag hidden in close-ups (review fix 2).** The "Level 1" tag at the floor's front-left corner is hidden while the camera is on a close-up (`focus` set), so it can't show clipped at the map's edge (`scene/FloorModel.tsx`).
- **Scopes:** `read:jira-work`, `write:jira-work`.
- **judge-path** (`e2e/judge-path.mjs`) gained two steps after the floor shots. `place-a-pin` clicks "Place on map" on the first request with no spot, clicks the floor and waits for the save (shots 05 and 06). `pin-survives-reload` reloads the page and fails unless the same request still shows the same room (shot 07). `summary.json` now records `source`, `sourceText` and `placed`. It waits for the data tag (`[data-source]`) instead of the literal "Sample data", so it works on a project with real requests.

## Proven
- **Rerun after the review fixes (2026-12-04):** typecheck, build, `forge lint` clean; `npm test` 13/13; judge-path self-test 7/7; `04-judge-path-selftest/` refreshed, and `06-pin-placed.png` no longer shows the clipped "1". Redeployed to development: **app version 3.2.0**. No new scopes, so the installs needed no upgrade (both still major version 3, Up-to-date).
- `npm test`: 13 of 13 pass (`04-npm-test.log`). Wired as `node --test "test/*.test.mjs"`. The tests run `data/jira.ts` against a fake Jira and cover: the JQL and search body, the property path, status mapping, spot validation, the colour guess, search → tickets with and without spots, paging with `nextPageToken`, the per-issue fallback, PUT then re-read (the reload case), refusing a spot off the plan before any call, and HTTP errors in words. Two manifest tests pin the scope list and the three indexed paths.
- `npm run typecheck`, `npm run build`, `forge lint` ("No issues found"): `04-checks.log`.
- `forge deploy -e development`: deployed **app version 3.0.0**. New scopes made it a major version (`--approve MAJOR_VERSION_RULE`, development only).
- `forge install --upgrade --site <site> --product jira -e development`: "Upgrade complete!" on both the demo site (one-atlas-mxlo.atlassian.net) and the dev site (thomassworkspace-38857794.atlassian.net). `forge install list` shows both at version 3, Up-to-date. The CLI asked for no consent click.
- Judge-path self-test: SELFTEST PASS, 7 of 7 (`04-judge-path-selftest/selftest.log`). The clean case now takes 7 shots. It placed FAC-138 (a sample request) in "Level 1 · Open office", reloaded, and found it still there. Shots: `04-judge-path-selftest/05-placing.png`, `06-pin-placed.png`, `07-after-reload.png`. This runs on **sample data in a local iframe**, not Jira: it proves the click-through and the reload check, not the issue property.

## Not proven yet: real requests on the real site
There is still no saved login (`factory/state/auth.json` doesn't exist). I didn't log in or take cookies from a browser. So "requests on the site appear as pins; placing one writes the property and survives reload" has **no screenshots yet**. Owner, from the repo root:

```
cd .
(cd app && npm install && npm run e2e:browsers)                  # once
node app/e2e/save-session.mjs --site demo                         # log in, open the map, click "Allow access" if asked, close the window
node app/e2e/judge-path.mjs --site demo --out app/proof/judge-path   # expect PASS, 7 shots, "FAC requests from Jira"
```
Expect `summary.json` to show `"source": "jira"` and `placed.afterReload` equal to `placed.where`. To check the property itself, open the placed request in Jira and search `officeMapRoom IS NOT EMPTY`.

## Unknowns and honest gaps
- **Consent screen.** Calls from the page run as the user, so the first time someone opens Office Map after this upgrade, Forge may show "Allow access" in place of the map. The owner clicks it once in the save-session window. Until then judge-path fails at "office-map-renders" (no canvas).
- **Demo site data.** I haven't seen how many FAC requests the demo site has. If it has none, the map shows sample data labelled as such, and judge-path places a sample pin in the browser, not in Jira. If every request already has a spot, the place step is skipped and reported.
- **Pin colours are a guess** from the words in the summary and request type. Anything unmatched is grey "Other", and "Other" never counts toward a repeat-problem insight.
- **Request participants aren't read yet.** JSM keeps them in a site-specific custom field, so real rows show none.
- Dev site: the coordinator said its JSM was still activating; I didn't check it myself, so the commands above use the demo site.
- `jira:entityProperty` indexing was accepted by lint and deploy. A JQL search by `officeMapRoom` hasn't been run on a site yet.
