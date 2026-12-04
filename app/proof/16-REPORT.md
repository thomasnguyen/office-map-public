# 16: the judge path leaves real requests as it found them

## What changed
- `app/e2e/lib.mjs`: `readLocation` / `restoreLocation` for the `officeMap.location` issue property over REST with the saved login. Restore puts the old value back, or deletes the property if there wasn't one, then reads it again to check.
- `app/e2e/judge-path.mjs`: a new `placeAndRestore()` wraps the unchanged `placeAndReload()`. On Jira it reads `officeMap.location` for every request listed (any `[data-key]`, so it doesn't depend on the queue row markup), runs the place step, and in a `finally` puts back any value that changed. The place step's selectors are untouched (the coordinator asked for this because lane 11 is changing them). `summary.json` records `placed.restored`.
- `app/e2e/drive.mjs`: `place:` on a request that isn't sample (no sample tag and no "Sample:" summary) now refuses. `--restore` saves the old value and puts it back when the run ends, pass or fail. `--force` leaves the new spot and prints a warning.
- `app/e2e/location-census.mjs` (new, GET only): JQL `officeMapRoom IS NOT EMPTY`, each request's property value, and `--compare` against an earlier census.
- `app/test/drive-automation.test.mjs`: a unit check for the new flags. `npm test` passes.

## Not done: preferring a sample request in judge-path
The brief asked judge-path to pick an open sample request before a real one. Choosing a row means changing the place step's row selector, which lane 11 is rewriting, so I left it out. Leaving the real request as it was found is still covered by the restore. It's a small change once 11 merges: filter the free rows on the sample tag first.

## Cleanup (demo site, FAC)
At the start, 13 requests had a spot: `16/census-start.json`. All were real and all were in Level 1 · Open office at the robot's coordinates (x 9.6, z 6.61 or 6.96).

I deleted the property on all 13 (`16/cleanup.log`). For each, a judge-path `summary.json` records the robot placing that key with "Place on map", and that button only shows on rows with no spot:

| Key | Run that placed it |
|---|---|
| FAC-272 | factory/state/runs/2026-12-04T04-31-real-site-judge-path |
| FAC-271 | app/proof/05-judge-path-demo-run1-resolver-bug |
| FAC-268 | app/proof/05-judge-path-demo (also 05-REPORT.md line 69, 13-REPORT.md line 23) |
| FAC-267 | runs/2026-12-04T04-53-31-05-sample-office |
| FAC-266 | runs/2026-12-04T05-02-36-05-sample-office |
| FAC-265 | runs/2026-12-04T05-03-28-05-sample-office |
| FAC-247 | runs/2026-12-04T05-41-50-06-help-center-report |
| FAC-242 | runs/2026-12-04T06-01-43-06-help-center-report |
| FAC-188 | runs/2026-12-04T06-15-15-10-confluence-guide |
| FAC-187 | runs/2026-12-04T06-40-20-08-rovo-agent |
| FAC-186 | runs/2026-12-04T06-42-57-08-rovo-agent |
| FAC-185 | runs/2026-12-04T06-59-32-09-automation-note |
| FAC-183 | runs/2026-12-04T07-06-54-11-design-pass: checks.json, shot 05 "Place on map" on FAC-183 (the run failed before summary.json recorded a key; the coordinator confirmed it). Deleted after the gate runs below. |

After FAC-183 was deleted, `16/census-final.json` shows no FAC request with `officeMap.location`.

## Done when: two gate-style runs leave the census identical
`node e2e/judge-path.mjs --site demo --out ...` twice, with a census before and after each:
- `16/census-before.json`: 1 value (FAC-183).
- `16/census-after-run1.json`: `SAME: 1 officeMap.location values identical`.
- `16/census-after-run2.json`: `SAME`.
- Logs: `16/gate-run1.log`, `16/gate-run2.log`. Each says `removed FAC-272 officeMap.location (it had none)`.

**Both runs fail at place-a-pin.** The pin does land on FAC-272 (`16/gate-run1/fail-place-a-pin.png`). Then the step times out reading the row's `.where`, because the deployed UI is lane 11's and its queue panel collapses. That's the selector fix lane 11 is making. The restore ran from the `finally` on that failure, which is the case the brief asked for. A passing run, with the place step finishing, still needs a rerun after 11 merges.
