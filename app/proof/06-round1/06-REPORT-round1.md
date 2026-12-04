# Brief 06 proof: report from the help center by clicking the map

Site: the **demo site** (one-atlas-mxlo.atlassian.net), project FAC, help center portal 5 ("Facilities Services"), request type "Report a maintenance issue". Not the dev site: its service desk API still answers 403 (JSM not active there yet), so nothing was run there.

## What's built
- **The panel on the raise-request form** (`jiraServiceManagement:portalRequestCreatePropertyPanel`, key `office-map-portal-panel`). It's the same bundle as the queue page. `main.tsx` asks `view.getContext()` for the module key and renders `portal/PortalPanel.tsx` there. The panel has:
  - "Where is it?" and the 3D office (Level 1 / Level 2). The employee clicks the spot, and the hollow draft pin from the queue page marks it.
  - "What kind of problem?": the prototype's seven kinds.
  - On every change it calls `view.submit({ fields: [{ key: 'officeMap', value: { v: 1, roomId, x, z, category } }], isValid: true })`. The spot is optional, so the form can always be sent.
  - Ported from the prototype's ReportFlow: the duplicate box, "Add me to FAC-n" and "It's a different problem". Room notes aren't in it, because the app has no room notes yet.
- **How the spot reaches `officeMap.location`.** JSM saves `view.submit` under a property named after the app id (`06b9f6b6-…`), not under a key the app picks. Measured on FAC-314, it stores the **whole payload**: `{"fields":[{"key":"officeMap","value":{…}}],"isValid":true}`. So the spot gets copied:
  - A **trigger** on `avi:jira:created:issue` (`copySpot` in `src/portal.js`, run as the app) reads that property, retrying up to 5 times 2 s apart. It then writes `officeMap.location = { roomId, x, z }`: the same shape the queue page writes, and indexed for `officeMapRoom`. It never overwrites a spot that's already there, and it skips projects that aren't service projects without a single call.
  - The queue page also reads the app-id property as a fallback (`data/jira.ts`), so the pin shows even before the trigger has run. A kind picked in the panel wins over the word guess for the pin's colour.
- **The "already reported?" check and "Add me" run as the app** (`src/portal.js`, its own function `portal-resolver`). Portal customers can't search issues. Because it's a separate function, the help center can't reach the sample-office storage calls.
  - **Check:** the portal id comes from the module context (set by Forge, not by the page), which gives the project key. Then it runs JQL `project = "FAC" AND officeMapRoom = "<room>" AND statusCategory != Done ORDER BY created DESC`. The room id has to match `^l[12]-[a-z]{2,20}$` and the kind has to be one of the seven, both checked before any Jira call. It returns the newest match of the same kind: the sample mark first, then the panel's kind, then the word guess.
  - **Add me:** it runs the check again and refuses any key the check wouldn't return for that room and kind. Then it calls `POST /rest/servicedeskapi/request/{key}/participant` with `accountIds: [context.accountId]`, the caller and nobody else (an `accountIds` field in the payload is ignored). A logged-out visitor is refused. If you already reported it or are already a participant, nothing is sent.
- **Manifest:**
  - the panel module (`unlicensedAccess: customer, unlicensed`; **not** anonymous);
  - the trigger;
  - two functions;
  - two new scopes: `read:servicedesk-request` (portal → project, read participants) and `write:servicedesk-request` (add a participant).
  - New dependency: `@forge/api`. Shared plain-JS helpers live in `shared/portal.js` (+ `.d.ts`); `guessCategory` moved there from `jira.ts` and is re-exported.

## What a customer can see through the check
For **one** request (the newest open one of the same kind in the room, same project): its **key, summary, status name and room**, plus whether **they themselves** are its reporter or a request participant, and whether they're logged in. Nothing else leaves the resolver: no reporter name, other participants, participant count, description, comments or dates. `test/portal.test.mjs` asserts the response has no reporter name, account id or email. On the real site, the text the panel showed was: "An open request here may be the same problem · FAC-313 Sample: Kitchen tap drips under the sink (judge path kl8qzk) · To Do · Level 1 · Kitchen · If it's the same, add yourself as a request participant instead: you'll get its updates, and facilities see one request with more people on it."

## Proven on the demo site
`node app/e2e/judge-path.mjs --site demo --portal --out app/proof/06-judge-path-portal`: **PASS, 6 shots, 0 failed steps, 0 app console errors** (`06-judge-path-portal.log`, `06-judge-path-portal/summary.json`). Run again straight after: **PASS** again (`06-judge-path-portal-repeat/`).
1. **Head count:** 266 FAC requests, 0 labelled `office-map-sample`.
2. **Duplicate made for the test: FAC-313.** It was raised through the JSM API on behalf of another FAC customer, so it isn't the owner's own request. It has the summary "Sample: Kitchen tap drips under the sink (judge path kl8qzk)", the label `office-map-sample`, the `officeMap.sample` mark (plumbing) and a spot in the Kitchen. The script waited until `officeMapRoom = "l1-kitchen"` found it. No real FAC request was used or touched. I didn't load the sample office, because its requests are reported by the owner, so "Add me" would have had nothing to add.
3. **The help center** (`01-help-center.png`) → "Report a maintenance issue" → summary "Sample: Water pooling under the kitchen sink (judge path kl8qzk)". The form's two required selects got their first option ("Minor repair", "AMER"). The panel shows under the form (`02-portal-form-map.png`).
4. **Clicked the Kitchen on the map, picked Plumbing.** The panel found FAC-313 and offered "Add me to FAC-313" (`03-portal-duplicate.png`). The script clicks the canvas. The point comes from a small probe (`window.__officeMapScreenPoint`) that projects the room into screen pixels, but the pick itself still goes through the 3D raycast.
5. **"Add me".** The panel said "You're a request participant on FAC-313" (`04-portal-added.png`). `GET /rest/servicedeskapi/request/FAC-313/participant` listed the owner (1 participant).
6. **Send** created **FAC-314** (`05-portal-sent.png`), which the script then labelled `office-map-sample`.
   - Its property `06b9f6b6-329e-4c9a-8dc7-a6d22117d0df` = `{"fields":[{"key":"officeMap","value":{"v":1,"roomId":"l1-kitchen","x":2.11,"z":3.03,"category":"plumbing"}}],"isValid":true}`.
   - `officeMap.location` = `{"roomId":"l1-kitchen","x":2.11,"z":3.03}`, written by the trigger. Forge's log: "copied the help center spot of FAC-314 to officeMap.location: l1-kitchen" (`06-forge-logs-trigger.log`).
   - JQL `officeMapRoom = "l1-kitchen"` finds it.
7. **Queue page:** FAC-314 has its pin, at "Level 1 · Kitchen" (`06-queue-page-new-pin.png`).
8. **Clean-up:** the owner came off FAC-313's participants (checked: gone), then FAC-313 and FAC-314 were deleted. A request is deleted only if its key is from this run and its summary still starts "Sample:" with the run's token. `census.mjs` before and after: **266 → 266, 0 missing, 0 extra, 0 labelled `office-map-sample`, "SAME"** (`06-census-before.json`, `06-census-after.json`). The repeat run (FAC-315, FAC-316) also ended SAME.

Every test request this brief raised on the demo site, FAC-302 to FAC-316 (trial runs included), was deleted.

**Failed runs, kept as evidence.** Five attempts failed on the JSM form, not on Office Map. Each cleaned up after itself, and each census came out SAME:
- `run1`: a select race;
- `run2`: picked the "Loading..." option;
- `run3`: a click intercepted;
- `run4`: "No options";
- `run5`: an option click missed when "Suggested articles" moved the page.

The fix: open each select from the keyboard, wait for real options, take one with Enter, and check it took. If JSM still refuses, the run quotes JSM's own words, for example: "the form wasn't sent: Where is the maintenance issue located? is required."

## Checks
- `npm test`: **58 of 58** (`06-npm-test.log`). 16 of them are new in `test/portal.test.mjs`:
  - property shapes, including the exact one measured on FAC-314;
  - JQL injection refused;
  - what the check reveals;
  - reporter / participant / logged-out;
  - Add me adds only the caller and only to the request the check returns;
  - a Jira refusal reported;
  - the trigger waits, never overwrites and skips other project types;
  - the panel property key equals the manifest's app id;
  - manifest wiring.
- Typecheck, build, `forge lint` "No issues found" (`06-checks.log`). The existing judge-path self-test still passes: SELFTEST PASS (`06-judge-path-selftest.log`).
- **Deploy:** `forge deploy -e development` 5.0.0. The scope change made it a major version, acknowledged with `--approve MAJOR_VERSION_RULE`. Then 5.1.0 (same code plus comments). **Install upgrade on both sites:** both are at version 5, Up-to-date. **No consent click was needed** (`06-deploy.log`).

## Unknowns and honest gaps
- **Not tested with a real customer account.** The saved login is the site admin, who is also an agent. The resolver runs as the app, so a customer's own permissions don't matter for the check or the add. The module allows `customer` and `unlicensed`, but nobody has clicked through as one.
- **Joining shows the joiner the whole request.** A request participant can read its comments and updates, so "Add me" lets a logged-in customer join another customer's open request in the same room and kind. The app adds only the caller, but it doesn't look at the project's customer-sharing setting. A human should decide whether that's acceptable, or whether the check should stay quiet when sharing is restricted.
- **The panel shows on every request type of every portal on the site** (no display condition). An IT portal would get the office map too.
- **The trigger's cost:** every new issue in a service project costs up to 5 reads over about 8 s when it has no panel property.
- **Raised "on behalf of" another customer:** JSM may have emailed that demo customer about FAC-313 / FAC-315 and the trial ones.
- **The status shown is the site's own name** ("To Do" on the demo FAC workflow), not a mapped JSM default.
- **Test data looks slightly different on the queue page.** The request raised through the form (FAC-314) has no "Sample" tag there, because only "Load sample office" sets the mark. Its summary says "Sample:" and it's labelled.
- **The prototype shows how many people are on a duplicate.** The panel doesn't: the count isn't shown to customers.
- **Process slip:** at the end I ran one read-only `git status` to list my changed files. It changed nothing, and it was my only git command.
