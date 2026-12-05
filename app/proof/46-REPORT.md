# 46-agent-shoot: the agent beat from one command

Demo site (one-atlas-mxlo, FAC), development environment (deployed from this lane), Dec 5, 2026. Every real-site run was under the env lock, with a census before and after.

## Done when

| Line | Proof |
|---|---|
| `node app/e2e/agent-beat.mjs --site demo` does the beat (lock, census, queue page, plain-text help center request, land, note, "What's going on upstairs?", 1440x900 shots, delete by key, census, release) | `46-takes/run-1/`, `46-takes/run-2/`: `beat-0-queue.png`, `beat-1-live-*.png`, `beat-2-note.png`, `beat-3-answer.png`, `beat-4-tour-1..4.png`, `beat-5-after.png`, `live.json`, `summary.json` |
| Two clean runs in a row | run-1: FAC-1683, pinned 7.1 s, landed 9.9 s, PASS, lock held 54 s. run-2: FAC-1684, pinned 6.1 s, landed 9.9 s, PASS, lock held 47 s. Both deleted by key |
| Census equal both times | `run-*/census-before.json` / `census-after.json`: 291 FAC keys before and after, 0 missing, 0 extra, both runs. FAC-1654..1678 (the 25 sample requests that were already there) left alone |
| The land and the tour as Devpost loops | `app/e2e/shots.json` n 40 `agent-land`, n 41 `agent-tour` (crop-free, steps are drive actions and test ids). `docs/img/devpost/loops/agent-land.gif`, `agent-tour.gif`; AVIF + GIF in `docs/legal/media/`; contact sheets `41-loops/agent-land.jpg`, `agent-tour.jpg`. Census around the filming: `46-loops/census-*.json`, 291 = 291 |
| Feature-map entry | `docs/feature-map.md`: "The agent beat from one command (lane 46)" and the `agent:beat` / `agent:hold` row |

## The count fix (coordinator note)

Cause: lane 45's run deleted its request before asking, so Jira (the chat) had 6 + 2 = 8 while the page still showed 7 + 2 = 9.
- One rule: `shared/insights.js` `repeatGroups` / `repeatRequests` / `repeatTotal`. The page's `insights.ts`, the scene's pipe count (`Scene.tsx`) and the Rovo actions (`src/rovo.js`, the chat's "Worth a look: N") all use it.
- The live check reloads when a request it saw is gone from Jira (`arrivals` in `agent/rules.ts`, `agent/live.ts`).
- `test/repeat-count.test.mjs` (2 tests). On the site, `agent:beat` reads both numbers and fails if they differ: 9 and 9 in both runs and in the judge path.
- The duplicate `45-judge-path/45-live/` is gone; `45-REPORT.md` says so.

## Judge path

`node app/e2e/judge-path.mjs --site demo --agent-beat --out app/proof/46-judge-path`: PASS, 0 failed steps, 0 console errors (FAC-1686, chat 9 / pipe 9, deleted). `46-judge-path.log`, census 291 = 291 (`46-judge-path-census-*.json`; census.mjs prints DIFFERENT only for the 25 sample requests that were already there).

## Checks

`forge lint`: no issues. `npm run typecheck`, `npm run build`: clean. `npm test`: 208 pass, 0 fail. `forge deploy -e development`: `46-deploy.log`.

## Notes

- `agent-land` is filmed on a real agent placement: `agent:hold` raises the Sample request, waits for the agent's pin to land on the open page, the take replays that landing (`cue:land:l2-bath:held:once`, no glass view, to fit 5 s), and the request is deleted when the chain ends. So "FAC-1685 · Placed by Office Map agent" in the loop is true. `agent-tour` only reads; it shows the true count of 8 because no extra request is there.
- The site loops are filmed with `--site demo` (`loops.mjs` defaults to the fresh site, which has the production install, without this lane's build).
- The two loops aren't in `shots.json`'s `gallery` list yet; the Devpost lane decides where they go.
- Every beat shot passes drive's `snap:` check (no email, no site name).

Nothing needs a human.
