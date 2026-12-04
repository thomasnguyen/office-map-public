# 31-space-picker: works on any service space, picked by an admin

Deployed to development as 14.19.0 on Dec 4, 2026 (env lock held 11:07 to 11:12 PST). **No new scopes**: the
servicedesk calls use `read:servicedesk-request` / `write:servicedesk-request`, which the app already had, so the
install consent doesn't change and no `forge install --upgrade` was needed.

## What it does
- Forge KVS `settings:space` = `{ v, projectKey, projectName, serviceDeskId, requestTypeId, requestTypeName, setAt, setBy }`, written only by `chooseSpace` / `clearSpace` in `src/space.js`: Jira admin or the space's admin (`mypermissions`, as the caller, via `accessOf` from `officePlan.js`), on a queue page, for the page's own project (from Forge's context), with one of that space's request types (`/rest/servicedeskapi/servicedesk/{id}/requesttype`).
- Read by: Rovo actions and chat (`agentFor` in `src/index.js`: page project, else chosen space, else FAC), `create-request` (the chosen request type through `/rest/servicedeskapi/request`, then the room pin and the sample label), the Confluence guide (`projectKey()` in `forge.ts` and `getSpace` on `guide-resolver`), the help-center panel (`portalSetup`: chosen space first, then the old rules), the sample office (`deskPlan` tries the chosen request type first).
- FAC stays only as the fallback when nothing is chosen (`DEFAULT_PROJECT` in `rovo.js`, `DEFAULT_PROJECT_KEY` in `jira.ts`, the old portal rule). The guide's "FAC queue" text now says the project key or "facilities".

## Final labels (for lane 32)
- Prompt, with nothing chosen, under the app's bar: "Office Map isn't set to a service space yet." · "New requests" [request type select, labelled "Request type for new requests"] · button **Use this space for Office Map**
- Once chosen, in the app's bar left of "Set up your office": **Office Map uses Facilities · Change**
- After Change: "Office Map uses Facilities." (or, on another space's page, "Office Map uses Facilities. Switch it to <Space>?") with the same select, **Use this space for Office Map** and **Cancel**
- Non-admins see none of it.

## Proof
| Done when | Proof |
|---|---|
| Admin picks space and request type on the queue page (demo) | `31-site/judge-space/01-space-prompt.png` (nothing chosen), `02-space-chosen.png`, `03-space-change.png`; `summary.json` PASS |
| Help-center panel follows the setting | `31-site/judge-space/04-space-help-center.png` (panel frame says `chosen`); `31-site/portal.png` via `drive.mjs portal` "(the space Office Map uses)" |
| Rovo `get-repeat-problems` follows it | `31-site/rovo/` (Rovo chat answer, read-only), `31-site/forge-logs-agent.txt`: `agent on FAC (the space Office Map uses, request type 44)` |
| Guide | `31-site/guide.png`: "FAC requests from Jira" |
| Another space (WRK) on every surface, non-admin refused | `test/space.test.mjs`, 9 tests (incl. the HTTP 400 fallback to a plain issue and the guide reading the chosen space), `31-unit.log`: pick and read, non-admin gets no prompt and `chooseSpace`/`clearSpace` throw, request type must be the space's, project from context not payload, portal shows on WRK only once chosen, create-request uses the chosen type, get-repeat-problems searches WRK, sample office uses the chosen type |
| FAC still works, gate passes | `31-site/judge-gate/` PASS (7 shots, pin placed and restored on FAC-272) |
| Local look | `31-local/1-prompt.png`, `2-chosen.png`, `3-change.png` (1040x684 at 2x, the sample office, not the site) |

`npm test` 128/128, `npm run typecheck`, `npm run build` and `forge lint` clean.

## State left on the demo site
`settings:space` = FAC, "Report a maintenance issue" (44), set by the owner's login. No Jira data was created; the gate's pin on FAC-272 was removed again (it had none).

## Not done / for a human
- The optional `jira:adminPage` listing every space wasn't built.
- The "another space" path is proven by unit tests on a fake Jira, not on a second real service space.
- In a 1040px frame with a space chosen, the kinds key in the bar drops its names (icons, names on hover) so the link fits.
