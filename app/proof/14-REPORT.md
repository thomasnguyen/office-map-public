# 14-feature-map: report

Two new files: `docs/feature-map.md` and `app/e2e/drive.mjs`. No app source, judge-path or manifest changes. Nothing was deployed.

All runs were on the demo site (one-atlas-mxlo, FAC) on Dec 3, 2026, with the saved login.

| Command | Result | Shot |
|---|---|---|
| `drive.mjs --site demo queue floor:both shot: floor:2 shot:` | ok, "FAC requests from Jira" | `14-drive/queue-both.png`, `14-drive/queue-level-2.png` |
| `drive.mjs --site demo portal shot: room:l1-kitchen kind:plumbing shot:` | ok, form on help center 5, Level 1 · Kitchen, Plumbing, no duplicate shown | `14-drive/portal.png`, `14-drive/portal-kitchen-plumbing.png` |
| `drive.mjs --site demo queue sample:load list shot:` | WROTE: added 25 sample requests (11 moved to Done) | `14-drive/sample-loaded.png` |
| `drive.mjs --site demo place:FAC-399@l1-kitchen wait:1200 shot:` | WROTE: FAC-399 (a sample request) "No location yet" -> "Level 1 · Kitchen" | `14-drive/placed-FAC-399.png` |
| `drive.mjs --site demo sample:remove shot:` | WROTE: deleted 25 sample requests | `14-drive/sample-removed.png` |
| `census.mjs --site demo --compare 06-census-after.json` | SAME: 266 FAC requests, 0 missing, 0 extra, 0 labelled office-map-sample | `14-census.log`, `14-census-after.json` |
| Parse check (inline node, `14-parse-check.log`) | 4 passed | |

Every action in the feature map has a command that ran: queue, list, floor, place, sample:load, sample:remove, portal, room, kind, shot, wait.

Not covered by drive.mjs on purpose: "Add me" and sending the form, because both write to real requests. The doc points to `judge-path.mjs --portal`, which proved them in 06.

Found on the way: the portal panel's iframe didn't appear within 90 s when the script went straight to `/create/44` without scrolling. Going through the help center tile and scrolling down works. This is in the doc's gotchas.

To run it in a lane, `app/node_modules` needs playwright. I linked the main repo's `node_modules` for these runs and removed the link afterwards.
