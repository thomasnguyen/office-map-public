# 13 Video script: report

A writing brief: no deploy, no app code changed, nothing done on any site. I took no new shots, so I didn't take the env lock.

## What changed
- `docs/video/script.md`: the three-minute script, 11 beats in the PartySim script-v4 table (time, on screen, voice, OK / CHECK / NOT YET). Rovo and Jira Service Management do a named job in the first two lines. Each status names its proof file. Also in the file: the runtime table, the cut order if it runs long, footage the factory can't shoot, a ledger of every spoken number with its source, and the shoot checklist.
- `docs/video/count.mjs`: counts each beat's voice line at 150 wpm (266, 120 and "3D" are counted as spoken) and exits 1 at 3:00 or over.

## Proof
- `13-count.log`: 372 words, **2:29 spoken at 150 wpm**. With the holds the cut ends at **2:53**. Every beat's line fits its slot (smallest spare 0.8s, beat 5).
- `13-copy-lint.log`: `node factory/copy-lint.mjs docs/video/script.md` → `copy-lint: clean`.

## Status count
OK: 3, 5, 6, 7, 10. CHECK: 1, 2, 4, 8, 11. NOT YET: 9 (Automation needs the owner's Connect click; a true fallback line is in the script).

## What a human must still do
- Screen-record Rovo chat (beats 1, 8). The factory only has stills.
- Film after briefs 11 and 15 merge. Beat 4's Both-floors pipe (`XrayPipe`) has no real-site shot yet. Re-read the fps counter (beat 11).
- Connect the Automation flow, or say beat 9's fallback line.
- Rewrite the lines in your own words, then run `node docs/video/count.mjs`.

## Noticed
`05-judge-path-demo/05` to `07` placed a pin on FAC-268, a real "Routine maintenance" request, not a sample. Brief 05 already says so (`05-REPORT.md` line 69): the judge path's place-a-pin step writes a spot on the first real request with none, and the spot stays. For the video, the script says to place pins on Sample: rows only.
