# 45-agent-wiring: new agent pins land live, and the chat drives the camera

Demo site (one-atlas-mxlo, FAC), development environment, Dec 5, 2026. Two runs, each under the env lock, census before and after.

## Done when

| Line | Proof |
|---|---|
| A plain-text help center request lands on an already-open queue page, no reload | `45-live/live-*.png` (named by seconds since the raise), `45-live/live.json`: FAC-1681 pinned by the agent 7.8 s after the raise, landed on the open page at 10.4 s. Second run (FAC-1682; its `45-judge-path/45-live/` copy was dropped in lane 46 as a duplicate, `45-judge-path/summary.json` keeps the numbers):, 7.5 s / 9.9 s. Same page from start to end; the frames before 10 s show the queue without it, `live-11.5s.png` the plumb line and ring in Level 2 Bathrooms |
| The request's panel shows the agent's note, typing in once, "Office Map agent" | `45-live/note-typing.png`, `45-live/note.png` (`om-agent-note`): "7th plumbing request in Level 2 Bathrooms in 90 days. 2 more in Level 1 Bathrooms directly below. The bathrooms below may share this pipe, so they may be one problem." |
| "What's going on upstairs?" tours the rooms | `45-tour-1..4.png` (and `45-judge-path/45-tour-*.png`): L2 Bathrooms (glass view, the pair with L1), L1 Bathrooms, L2 Breakout lounge, L2 Open office; the answer shows "On the map: ..." (`om-chat-tour`). Stand-in check: `45-local/tour-*.png` |
| Late help center spot replaces only an agent spot | `test/agent-wiring.test.mjs` (3 tests on `copySpot`, plus `spotOf` on the page side) |
| Judge path | `node app/e2e/judge-path.mjs --site demo --agent-live --out app/proof/45-judge-path`: PASS, 0 failed steps, 0 console errors |

## Real data

- Census: `45-census-before.json` / `45-census-after.json` and `-2` for the second run. Same 291 keys before and after, 0 missing, 0 extra. The script prints DIFFERENT only because the 25 intended Sample requests FAC-1654..1678 are there (they were before too); left alone as the brief says.
- FAC-1681 and FAC-1682 were this run's own Sample-labelled requests, deleted by key (`deleted: true` in each `live.json`).

## Checks

`forge lint`: no issues. `npm run typecheck`, `npm run build`: clean. `npm test`: 206 pass, 0 fail.

## Notes

- One file outside the brief's list: `ui/RoomNotes.tsx` gets one line to mount `<AgentNote>` in the selected request's card (the request's panel lives there). `e2e/drive.mjs` (`agent:live:<dir>`), `e2e/agent-places-path.mjs` (two callbacks) and `e2e/judge-path.mjs` (`--agent-live`) for the proof.
- The live check is one search of requests created in the last 30 minutes (max 20) every 3 s, only while the tab is visible and the page isn't placing a pin or loading the sample office.
- A request the agent pins without a repeat problem gets no comment; its card then says it was placed from the words, with the agent's reading.
- The late-spot watch keeps the create trigger running ~8 s longer (4 × 2 s) after an agent placement, only when there was no panel property at all.

Nothing needs a human.
