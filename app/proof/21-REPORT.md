# 21: Sample requests are real help-center requests

Run on the demo site (one-atlas-mxlo), Dec 4 2026, 05:59–06:02, environment lock held about 3 minutes. Deployed to development (app 12.17.0).

## What changed
- `static/office-map/src/data/sample.ts`: in a service desk project, `loadSampleOffice` looks up the project's desk and request types (no hard-coded ids), picks the best one whose required fields it can fill (maintenance first: "Report a maintenance issue", id 44 on the demo site), and raises each sample request with `POST /rest/servicedeskapi/request`, 3 at a time, as the signed-in admin. Each id goes into the batch the moment Jira returns it (storage writes queued so the last one holds the full list). Then the `officeMap.sample` mark, the spot and the `office-map-sample` label are set. If any of those fails, the whole load is rolled back, as before. Then two best-effort edits with `notifyUsers=false`: the made-up description (that form has no description field) and **no reporter**.
- Why no reporter: if the loading admin stays reporter, the help center rightly says "You raised FAC-n" and offers no Add me. That contradicts the brief's "Done when". With the reporter cleared, the admin (an agent, who can see every request in the desk) gets "Add me to FAC-n", just as a colleague would. Nobody else is named or emailed. The queue still shows the prototype's made-up reporter, carried in the sample mark (`jira.ts` reads `reporter` from it). If clearing is refused, the load still succeeds and `reporterKept` lists those keys.
- A project with no service desk falls back to the old bulk create, unchanged. Resolved ones still go through the workflow. The undo is unchanged (record AND label AND mark AND prefix).
- `fakeJira.ts`: an opt-in fake service desk. `e2e/drive.mjs`: new `addme` action (joins sample requests only and checks the participant with the REST API).

## Checks
- `npm test`: 90 pass, 0 fail, including 3 new: a service desk load (25 POSTs to the request API, the maintenance type, marks, labels, spots, reporter cleared, queue shows made-up reporters, undo removes only them), a refused label that rolls everything back, and `pickRequestType`. Plus a parse test for `addme`.
- `npm run typecheck`, `npm run build`, `forge lint`: clean.

## Real-site proof
```
queue sample:load shot portal room:l1-kitchen kind:plumbing shot addme shot queue sample:remove shot
```
- `sample:load`: "Added 25 sample requests to FAC. 11 moved to a Done status through FAC's workflow." (`21-queue-loaded.png`)
- Help center, Level 1 · Kitchen, Plumbing: "An open request here may be the same problem · FAC-1125 Sample: Kitchen tap drips all night · **Add me to FAC-1125**" (`21-portal-addme.png`)
- `addme`: "You're now a request participant on FAC-1125", checked with `GET /rest/servicedeskapi/request/FAC-1125/participant` (`21-portal-added.png`)
- `sample:remove`: "Deleted 25 sample requests. Other FAC requests weren't touched." (`21-queue-removed.png`)
- Census: 266 FAC requests and 0 labelled before (`21-census-before.json`) and after (`21-census-after.json`): "SAME: exactly the earlier requests, none labelled office-map-sample".

## Open points
- The clearing-the-reporter call is a judgement call against the brief's "raised by the current user". Ask the lead if they'd rather keep the admin as reporter (then the help center shows "You raised FAC-n" and no Add me).
- I didn't add a judge-path flag for this. The drive chain above is the repeatable proof.
