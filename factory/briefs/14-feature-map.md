# 14-feature-map: Feature map and a drive script, so agents get around the app fast

Modelled on pstack's feature map (https://github.com/cursor/plugins/blob/main/pstack/automations/benny/skills/reproduce-and-fix-issues/references/feature-map.example.md). Two new files, nothing else changed:

- `docs/feature-map.md`: one section per shipped feature (queue page and floor switcher, place on map, load and remove the sample office, the help-center report panel and "Add me"). Each section covers: a one-line purpose; how a user gets there (click path and URL on the demo site); the `drive.mjs` command that does it and what you should see; stable selectors (the app iframe, roles and accessible names, our own data attributes; never hashed classes or DOM position); preconditions (login, data, scopes); evidence (which screenshot proves it); gotchas (cross-origin Forge iframes, the JSM portal form's dropdowns, the cookie banner, demo versus dev site, other lanes deploying to the same development environment). Leave stub sections for room notes (07), the Confluence macro (10) and Rovo (08) for those briefs to fill in.
- `app/e2e/drive.mjs`: a small CLI of named actions on the real site, using the owner's saved login and `app/e2e/lib.mjs`, chained in one browser session, e.g. `node app/e2e/drive.mjs --site demo queue floor:2 shot:/tmp/a.png` or `... portal room:l1-kitchen kind:plumbing shot:/tmp/p.png`. Actions: `queue`, `floor:<1|2|both>`, `place:<KEY>@<roomId>`, `sample:load`, `sample:remove`, `portal` (open the FAC help center's raise-request form with the map), `shot:<file>`, `wait:<ms>`. Read-only actions by default; the ones that write (`place`, `sample:*`) print what they changed.

Done when:
- `drive.mjs` runs `queue floor:both shot:` and `portal shot:` on the demo site, and the shots show the right screens.
- Every action in the feature map has a working command.
