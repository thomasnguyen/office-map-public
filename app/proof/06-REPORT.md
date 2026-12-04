# Brief 06 proof: report from the help center by clicking the map (review round 2)

Site: the **demo site** (one-atlas-mxlo.atlassian.net), project FAC, help center portal 5 ("Facilities Services"), request type "Report a maintenance issue". Not the dev site: its service desk API still answers 403 (JSM not active there yet). Round 1's proof and report are kept in `06-round1/`.

## What the review asked for, and what changed
1. **Privacy: a customer only sees a request they can already open.**
   - The lookup still runs as the app (`src/portal.js`), because customers can't search issues. It finds the newest open request in the same project, room and kind. The project, the open status, the room and the kind are each checked again on what the search returns, so a stale index can't slip another project or a closed request through.
   - **Then the caller's own view decides** what they're shown: `asUser()` `GET /rest/servicedeskapi/request/{key}`. Forge documents `asUser()` as allowed for JSM `customer` users, from the backend too ("Access to Forge apps for unlicensed users": "Only JSM customer users can make asUser() API calls"). The answer counts as a yes only if it's a 200 for the same key, in the same service desk, and not `DONE`. In JSM that means the caller reported it, is a request participant, or it's shared with an organization they belong to.
     - **Yes:** key, summary, status name, room, whether they're already on it, and "Add me".
     - **Anything else** (404/403, another service desk, closed, an error, bad JSON, logged out, a user type that can't make asUser calls): only `{ duplicate: null, nearby: true }`. The panel says: "An open request about this in this room may already cover it. If it's something new, send yours anyway." No key, no summary, no join.
     - **Refused by default.** The one exception is Forge's own "allow access" error (`NEEDS_AUTHENTICATION_ERR`), which is passed on so Forge can ask the user. It's never read as a no.
   - **`portalJoin` applies the same rule again.** It also requires the key to be the one the check returns for that room and kind, and it adds only `context.accountId`.
2. **Honest success.**
   - The resolver now returns `ok: true` only after Jira **lists** the caller as a participant, or when they already were reporter or participant. A POST that Jira accepts but doesn't reflect is `ok: false`: "Jira answered, but doesn't list you as a request participant on FAC-n."
   - The panel (`PortalPanel.tsx`) shows success only for `added` or `already`. The copy says which: "You're now a request participant on …", "You were already a request participant on …", "You raised …".
3. **Labels.** Phone booths / Bathrooms on Level 1, and Print & storage / Bathrooms on Level 2, are staggered front to back (`LABEL_DEPTH` in `scene/FloorModel.tsx`). Labels are a little smaller in the portal. The real-site shots (`06-judge-path-portal/02…04`) and `06-local-preview-level-2-labels.png` show them apart.
4. **Same pass:**
   - **Screen probe.** `window.__officeMapScreenPoint` exists only when `window.__officeMapE2E` was set before load. `judge-path.mjs --portal` sets it with Playwright's `addInitScript`. Checked: without the flag it's `undefined`.
   - **Startup error.** `main.tsx` catches a rejected `view.getContext()` and shows "Office Map couldn't start here. Reload the page; if it keeps happening, tell your Jira admin." instead of a blank frame.
   - **Only on the Facilities help center, done in the app, not with a display condition.** The documented conditions for portal modules are `hasServiceDeskAccess`, `canUseServiceManagementAgentFeatures` and `jiraExpression`; the docs don't list which context variables `jiraExpression` gets in a portal module. `projectKey` would mean a fixed key in the manifest, which breaks on a judge's site where the Facilities project has another key. So the panel asks `portalSetup`, which shows the map when the project's key or name says Facilities (or the key is FAC), or when the project already has requests on the map. Everywhere else the panel stays empty (height 0). Proven: IT Operations' form has no map (`07-other-help-center-no-map.png`). Cost: Jira still loads the frame there, empty.

## What a customer can see, exactly
- **A request they can already open in the help center:** its key, summary, status name and room, plus their own relation to it (reporter / participant / neither).
- **Any other open request of that kind in that room:** only that one exists, worded "may already cover it". No key, summary, status or join.
- **Never:** the reporter, other participants, counts, descriptions, comments, attachments or dates.

## Unit tests and mutation check
`npm test`: **67 of 67** (`06-npm-test.log`). `test/portal.test.mjs` has 25. The new refused cases are:
- not visible to the caller → hedged line only, and the response contains no key, summary, reporter or email;
- visible but in another service desk;
- a request of another project handed back by the search;
- closed (search says done, or the caller's own view says DONE);
- the permission lookup throws, returns 500, or returns bad JSON;
- logged out (and no asUser call is made);
- `NEEDS_AUTHENTICATION_ERR` passed on;
- Add me refused in each of those cases, with no POST;
- Add me where Jira accepts but doesn't list the caller → not a success;
- the map gate (Facilities yes, IT no, IT with requests on the map yes).

I broke each rule in `src/portal.js` in turn, and a test caught each one:

| Broken rule | Failing tests |
|---|---|
| Caller can always see it | 7 |
| No service-desk check | 2 |
| No DONE check on the caller's view | 2 |
| Lookup error read as yes | 2 |
| Join skips the visibility check | 1 |
| Join trusts the POST without the listing | 1 |
| Consent error swallowed | 1 |
| Search result's project not re-checked | 1 |

Typecheck, build, `forge lint` "No issues found" (`06-checks.log`). The existing judge-path self-test still passes: SELFTEST PASS (`06-judge-path-selftest.log`).

## Proven on the demo site (admin login)
`node app/e2e/judge-path.mjs --site demo --portal --out app/proof/06-judge-path-portal`: **PASS, 7 shots, 0 failed steps, 0 app console errors** (`06-judge-path-portal.log`, `06-judge-path-portal/summary.json`). Deployed as development **5.3.0**; 5.2.0 wasn't mine. No scope change since 5.0.0, so no install upgrade: both sites are at version 5, Up-to-date (`06-deploy.log`).
1. **Census before:** 266 FAC requests, 0 labelled `office-map-sample`.
2. **Duplicate made for the test: FAC-323**, raised on behalf of another FAC customer. It has the summary "Sample: … (judge path ycgcne)", the label, the `officeMap.sample` mark and a Kitchen spot.
3. **The help center form with the panel.** Clicked the Kitchen, picked Plumbing. The as-user check said the owner (an agent) can open FAC-323, so the panel showed it with "Add me" (`03-portal-duplicate.png`). No consent prompt appeared, and no errors are in Forge's log.
4. **"Add me":** "You're now a request participant on FAC-323" (`04-portal-added.png`). The REST API lists the owner as a participant.
5. **Sent as FAC-324**, then labelled `office-map-sample`.
   - The app-id property is `{"fields":[{"key":"officeMap","value":{"v":1,"roomId":"l1-kitchen","x":2.11,"z":3.03,"category":"plumbing"}}],"isValid":true}`.
   - The trigger copied `officeMap.location` = `{"roomId":"l1-kitchen","x":2.11,"z":3.03}` (`06-forge-logs.log`), and `officeMapRoom` JQL finds it.
   - The queue page shows its pin in Level 1 · Kitchen (`06-queue-page-new-pin.png`).
6. **IT Operations' raise-request form:** the panel stays empty (`07-other-help-center-no-map.png`).
7. **Clean-up:** the owner came off FAC-323's participants (checked), then FAC-323 and FAC-324 were deleted. **Census after: 266, 0 missing, 0 extra, 0 labelled, "SAME"** (`06-census-before.json`, `06-census-after.json`).

**Other runs:**
- **Repeat:** PASS on FAC-319/320 (`06-judge-path-portal-repeat/`). That run used the script from before the last two script-only changes: the shot-07 scroll and the queue reload.
- **One failed run, kept:** `06-judge-path-portal-run1-search-lag/`. FAC-322 wasn't listed on the queue page yet: Jira's search hadn't caught up seconds after the send, and the page showed 22 open, the duplicate included. The script now reloads the queue page up to 4 times and records how many reloads it took (0 in the final run). It cleaned up, and the census stayed SAME.

Every test request this round raised (FAC-317 to FAC-324) was deleted.

**The refused path is not shown on the real site.** The admin can open every request, so the real site can only show the allowed path. The refused path is proven by the unit tests above and by a labelled local preview: `06-local-preview-refused-hedged-line.png` (Bathrooms + Plumbing → the hedged line, no key).

## What a human must set up to prove both paths as a real customer
I didn't create accounts, invitations or emails. To run it:
1. On the demo site, two **portal-only customers** of the FAC help center, A and B, each able to log in (that needs an invite email to an inbox someone controls).
2. A JSM **organization** on the FAC service desk with A in it, and B not in it.
3. As A, raise a Kitchen plumbing request with the map, and share it with the organization.
4. Log in as B and save the session: `node app/e2e/save-session.mjs --site demo --auth <file>`, then `judge-path.mjs --portal --auth <file>`. Expected: the hedged line only.
5. Add B to the organization and run again. Expected: the key and "Add me".

`--portal` today makes its duplicate on behalf of another customer, with the admin's REST session. A customer-only run would need the duplicate made beforehand.

## Unknowns and honest gaps
- **Not run as a real customer** (see above). In particular, whether a first-time customer sees a Forge "allow access" prompt for the asUser check is unknown. The admin didn't.
- **"Add me" itself still runs as the app**, after the as-user check. It doesn't consult the project's customer-sharing setting beyond "can the caller already open it".
- **An open request of that kind exists in that room:** a customer learns this even when they can't see which. That's the hedged line the review suggested.
- **The trigger's cost:** up to 5 property reads over about 8 s for every new service-project issue without a panel property.
- **Raised on behalf of another customer:** JSM may have emailed that demo customer about the test duplicates.
- **The status shown is the site's own name** ("To Do" on the demo FAC workflow).
- **The request raised through the form has no "Sample" tag on the queue page.** Only "Load sample office" sets the mark. Its summary says "Sample:" and it's labelled.
- **Process slip (round 1):** one read-only `git status`. No git this round.
