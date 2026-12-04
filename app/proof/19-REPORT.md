# 19 Room builder: your own office, drawn in two minutes

A facilities admin opens **Set up your office** on the queue page, names the building and its floors, sets the footprint, drags out rooms on a half-metre grid, names each one, picks its kind and clicks walls for doors. A 3D preview beside the grid is the app's own scene. **Save office** writes `office:plan` to Forge KVS, and from then on the queue page, the help center panel, the Confluence guide and the Rovo agent all use that office. With nothing saved, everyone still sees the sample office, so the demo is unchanged.

## Done when, line by line

| Line | Proof |
|---|---|
| On the demo site an admin draws a one-floor office (at least four rooms, one door) and saves | `drive.mjs office:setup` drew 5 rooms and 4 doors through the builder's own grid (mouse drags and clicks, not an API) and saved: `19-site/drive.log`. Shots `19-site/2-builder-empty.png`, `19-site/4-builder-saved-plan.png` (the saved plan reopened) |
| The queue page shows it in 3D | `19-site/3-queue-test-office.png`: Kitchen, Open office, Meeting room, Bathrooms, Reception, "Ground floor", no floor tabs (one floor) |
| The help center map shows it | `19-site/5-portal.png`, `19-site/6-portal-meeting-room.png` (clicked the new Meeting room: "Ground floor · Meeting room") |
| The Confluence guide shows it | `19-site/7-guide.png`: the macro's map, "Where things are" lists the five new rooms, the lede names the building |
| Placing a sample request in one of the new rooms works | `sample:load` then `place:sample@l1-meeting-room`: `WROTE FAC-1177 officeMap.location: "No location yet" -> "Ground floor · Meeting room"`. Shot `19-site/8-sample-placed-meeting-room.png` |
| "Reset to sample" brings the sample office back | `office:reset` through the builder's button and its confirm: `19-site/9-reset-to-sample.png` (Level 1, Level 2, Both floors, Harbour, Summit) |
| The demo is left on the sample office | The last action of the run was `office:reset`. The census before and after: 266 FAC requests, `SAME`, none labelled `office-map-sample` (`19-site/census.log`) |

Ran twice on the demo site (Dec 4, 06:09 and 06:14 PST), the second time on the final code (redeployed to development first). Both runs passed end to end; the files are from the second. Each lock hold was under 4 minutes.

Local (vite dev, the stand-in): `node app/e2e/builder-local.mjs <dir>` clicks through 30 checks: draw, the focus lands on the new room's name, ids follow names, snapping, an overlap refused with the room it would hit, resize by an edge handle, move, add and remove a door, a click on open floor adds none, Delete, two floors with the floor below shown faintly, one floor refused while the upper floor has rooms, Cancel, "Start from the sample office", renaming a saved room keeps its id, save, the help center panel and the guide on the saved plan, Reset to sample, no page errors. `19-local/builder-local.log`, shots `19-local/*.png`. Unit tests: 109 pass (`19-local/unit-tests.log`), 17 of them new (`test/plan.test.mjs`, `test/builder-model.test.mjs`, two in `test/drive-actions.test.mjs`). `forge lint`: no issues. Typecheck and build clean.

## How it works

- **The plan model** is `app/shared/plan.js` (types in `plan.d.ts`), shared by the page and the backend: `{ building, planW, planD, floors: [{id, name}], rooms: Room[], openings: Opening[] }`, the same `Room` and `Opening` as before. `checkPlan(raw)` returns `{ plan }` or `{ error }` in words ("Desks overlaps Kitchen."); the resolver runs it again on save, and a broken stored plan falls back to the sample. The sample office moved there too, so the page and the backend can't drift apart.
- **Live exports.** `data/office.ts` keeps every export, now `let`: `ROOMS`, `OPENINGS`, `PLAN_W`, `PLAN_D`, `BUILDING`, `FLOOR_NAMES`, plus `FLOORS`, `OFFICE_SOURCE` and `setOffice(plan)`. `main.tsx` reads the saved plan (8 s cap, then the sample) and calls `setOffice` before the first render, in all three places. `shared/office.js` does the same for the Rovo actions and the chat panel, before every call.
- **Storage and who may save** (`src/officePlan.js`): `getOfficePlan` for all three resolvers; `officePlanAccess`, `saveOfficePlan` and `resetOfficePlan` on the queue page's resolver only. Save and reset check the caller with `GET /rest/api/3/mypermissions` (as the user) for `ADMINISTER`, `ADMINISTER_PROJECTS` or `SERVICEDESK_AGENT` in the page's project. The **Set up your office** button shows for the admin ones only. No new scopes: it worked on the demo with the existing `read:jira-work`.
- **Room ids** follow the name while a room has never been saved ("Meeting room" on the ground floor is `l1-meeting-room`) and never change after that, so renaming a room keeps its requests and notes. `ROOM_ID` in `shared/portal.js` now allows digits and hyphens (`l1-meeting-room-2`); it is still checked before a room id goes into JQL.
- **Existing data is never rewritten.** Before saving, the builder lists requests placed in rooms the new plan doesn't have ("1 request is placed in Open office (Level 2); they'll show as "No location yet"", with the keys) and asks. On screen, such a request shows "No location yet"; one whose spot is outside its (moved) room keeps the room and goes to its middle. Jira's `officeMap.location` is untouched in both cases. Notes on a deleted room stay in KVS and are hidden (queue page, guide, Rovo).
- **For brief 20:** `loadDraftPlan(plan)` in `builder/state.ts` runs `checkPlan` and opens the builder on the plan, unsaved, every room's id still following its name. The edits are pure functions in `builder/model.ts`.

## Files

New: `app/shared/plan.js`, `plan.d.ts`, `app/src/officePlan.js`, `app/static/office-map/src/builder/` (`Builder.tsx`, `Preview.tsx`, `model.ts`, `state.ts`, `builder.css`), `app/e2e/builder-local.mjs`, two test files.
Changed: `data/office.ts` (live), `shared/office.js` (live), `shared/portal.js` (room id, footprint bound), `data/jira.ts` (live room check), `data/sample.ts` (sample spots always use the sample rooms), `store.ts` (`officeChanged`, `placedInPlan`), `App.tsx` (button, builder, floor tabs from the plan), `ui/Guide.tsx` and `portal/PortalPanel.tsx` (floor tabs and room list from the plan), `forge.ts` (`planApi`), `main.tsx`, `src/index.js`, `src/guide.js`, `src/rovo.js` (hide deleted rooms' notes), `e2e/drive.mjs`, `docs/feature-map.md`.
**Scene files: none changed.** The preview mounts `scene/Scene.tsx` as it is, remounted 350 ms after the last edit.

## What's not done, or worth knowing

- **Camera framing for big footprints.** The scene's camera is tuned for the 20 m x 12 m sample. A 16 m x 10 m office frames well (shots). Something like 40 m x 25 m will need the camera to back off. `planScale()` in `data/office.ts` returns how much bigger the footprint is; lane 22 (scene) can multiply its framing distance by it. I didn't touch `src/scene/`.
- The preview is small (about 230 x 165 px inside Jira) and uses the scene's queue-page framing, so the model sits a little off-centre in it.
- Rooms are rectangles only, one or two floors, and doors have fixed widths (0.9, 1.2, 1.8 m).
- "Load sample office" under a company's own plan: sample requests in rooms that plan doesn't have (by id) show as "No location yet". Correct, but the sample is less useful there.
- The demo's real requests had no spots in rooms the test office removed, so the "placed in rooms this plan doesn't have" warning didn't show on the site. It showed on the stand-in (`19-local/builder-local.log` doesn't cover it; the `drive.mjs` stand-in run printed it: `1 request is placed in Open office (Level 2)`), and `test/builder-model.test.mjs` checks the list.

Nothing needs a human: no new scopes, no consent click, and the demo site is on the sample office.
