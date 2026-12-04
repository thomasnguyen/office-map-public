# Brief 10 proof: the Confluence office guide macro

## What's built
- `manifest.yml`: `app.compatibility` with Jira required and Confluence optional. A `macro` module `office-map-guide` ("Office Map guide") uses the same `main` resource as the queue page. It also has its own read-only function, `guide-resolver`.
- `static/office-map/src/ui/Guide.tsx` is a port of the prototype's GuideBody: lede, the live map, Known issues, "Not working right now", "Where things are", and "New here?". `main.tsx` picks the guide when the module is the macro; `?guide` previews it outside Forge. The scene is reused as-is. There's no queue and no place mode, so clicking a room only selects it and filters Known issues to that room.
- Requests: `loadRequests` → `requestJira`. A macro page has no project, so it reads the default project, FAC.
- `src/guide.js` → `guideNotes` reads KVS `notes:*` and returns only `approved: true` notes, in brief 07's shape. With no notes, Known issues lists open requests by room. Rooms with 2+ open requests get "May be one problem, worth checking." It never names a cause.

## Proof
- Deployed to development (`10-deploy.log`). Installed in Confluence on the demo site with `forge install --product confluence -e development` (`10-install.log`). No consent click was needed: one installation now covers Jira (required) plus Confluence.
- Page created through the v2 REST API with an ADF extension node: **https://one-atlas-mxlo.atlassian.net/wiki/spaces/EO/pages/4227073** ("Sample: Office guide (Office Map test)", space EO). I left it there for the demo.
- `10-confluence-macro.png`, `10-confluence-macro-only.png`: the macro on the published page. The data tag reads "FAC requests from Jira", and Known issues shows the hedged open-by-room fallback (`10-confluence-run.log`).
- Rerun: `node e2e/confluence-guide.mjs`. It reuses the page by exact title and never touches other pages.
- Checks: typecheck, build and `forge lint` are clean (`10-checks.log`). `npm test` passes 68/68, including a new filter test (`10-npm-test.log`).

## Not proven / still open
- No approved notes exist on the site yet (brief 07 isn't merged), so the notes branch of Known issues hasn't been seen live. It's only unit-tested.
- The demo site's FAC requests are mostly routine-maintenance rows, and all 8 open ones sit in "Open office". I didn't check whether that's their real stored spot or a fallback. The output is accurate, but it doesn't make a strong demo. Loading the sample office in FAC first would make the guide look like the prototype.
- The macro was inserted through the API, not the editor's macro browser. Someone should check once that "Office Map guide" appears in the editor's insert menu.

## Review fix (regression from the brief 06 merge)
- `main.tsx` is main's version again: portal → `<PortalPanel/>` with `in-portal` and `portal.css`, plus the boot-error fallback. The guide check sits beside it: guide → `<Guide/>`, otherwise `<App/>`.
- The guide calls `loadRequests(false)`, which skips `sampleStatus`. The macro's resolver doesn't define it, and that call caused the console error. The reshot run log has no sample-list error (`10-confluence-run.log`).
- Redeployed and reshot `10-confluence-macro*.png`. Site sample requests now show in the map pins and in the hedged by-room Known issues.
- Help center still renders: `judge-path.mjs --site demo --portal` passed with 7 shots, 0 failed steps and 0 failing console errors (`10-portal-check/`). It cleaned up FAC-400 and FAC-401.
- Checks clean; tests 68/68.
