# 15 scene polish: report

Deployed to development as **12.15.0** and shot on the demo site (FAC). Typecheck, build, `forge lint` and `npm test`
(86 pass) are clean.

## Done when

| Line | State |
|---|---|
| Before shots of Level 1, both floors, a selected request | **Done.** `15-before-level1.png`, `15-before-both.png`, `15-before-level2.png`, `15-before-selected.png` (log `15-before-run.log`) |
| After shots of the same views | **Done.** `15-after-level1.png`, `15-after-both.png`, `15-after-level2.png`, `15-after-selected.png` (log `15-after-run-gpu.log`) |
| Astra critique of the after shots, 8 or more | **Not met: 7/10.** Three rounds on the four views, 7 each time. Seven rounds on the judge-path set, 7 to 7.5 |
| The fps reading | **Done.** 60 fps on the demo site in all three views, which is headless Chromium's limit. About 220 to 280 fps with the limit lifted (local) |

The before shots are from the software renderer the e2e scripts use (1x, 21 to 27 fps). The after shots are from
headless Chromium on the Mac's GPU, which is what a person's browser does. So the pairs show the scene change and the
renderer change together. I couldn't take a GPU before shot: my first try failed and by the next the old build was gone.

## Astra's scores

`critique.mjs --critic astra`, always on demo-site screenshots except round 0.

| Round | Build | Shots | Score | File |
|---|---|---|---|---|
| 0 | local preview, old panels | 5 scene views | 7 | `15-critique-round0-local-astra.txt` |
| 1 | 12.8.0 | judge-path set | 7 | `15-critique-round1-astra.txt` |
| 2 | 12.9.0 | judge-path set, Jira sidebar folded | 7.5 | `15-critique-round2-astra.txt` |
| 3 | frames 1 to 4 still 12.9.0 (shot too soon after the deploy) | judge-path set | 7.5 | `15-critique-round3-astra.txt` |
| 4 | 12.12.0 | judge-path set | 7.5 | `15-critique-round4-astra.txt` |
| 5 | 12.13.0 | judge-path set | 7.5 | `15-critique-round5-astra.txt` |
| 6 | 12.14.0 | judge-path set | 7 | `15-critique-round6-astra.txt` |
| 7 | **12.15.0** | judge-path set in `15-shots/`, Jira's full chrome | **7** | `15-critique-round7-astra.txt` |
| | 12.13.0, 12.14.0, **12.15.0** | the four after views | 7, 7, **7** | `15-critique-after-views*-astra.txt` |

Why I stopped: the score moved inside half a point for seven rounds while the fault list kept changing, and twice
reversed itself (wall-top outlines at 20%, then 25 to 30%; the count card 24 px clear, then 100 px closer). What it
still ranks highest in round 7 is mostly outside the scene: Jira's own chrome taking the frame, the weight of the rows
in the repeat list, how dense the room note card is, the Confluence layout. Inside the scene it still wants the room
note's green line to read more strongly and the both-floors count laid out as one block.

## What changed (`app/static/office-map/src/scene/`)

**Jaggies.** The scene draws at 1.5x to 2x the CSS size (never above 2x) with 4x multisampling and an SMAA pass.
Shadows use three's soft filter. Labels land on whole pixels. Pins and soft furniture have more segments and rounded
corners; chunky furniture has a 2 cm bevel.

**Light and material.** Clear daylight from the upper left, a cool sky in the shadows, soft all-round light from a
studio room built in code, and contact shading (N8AO, tinted blue, half resolution). No tone mapping, so palette
colours stay true. Seven textures **generated with OpenAI image generation through the Codex CLI** (`codex exec -m
gpt-6-astra`, its built-in image tool, no API key), made tileable and brought to palette colours by
`15-textures.mjs`: carpet, whitewashed oak, porcelain tile, terrazzo, birch, woven fabric, wall paint. 512 px WebP,
**158 KB in total**, in `src/scene/textures/`. They repeat in metres, so a desk and a floor show the same grain.

**Colour (the owner's question mid-run).** I changed all three things asked about. Background: a deeper blue mat with
a pool of light under the model, and the mat now runs to the horizon. Shading: cooler fill, a stronger key, deeper
contact shadows, floors moved to cool near-whites so a warm floor only ever means open requests. Pins: map markers
with a centre dot, matte, replacing the ball on a stick. That departs from the prototype's DESIGN.md pin.

**Animation**, all eased out, all skipped under `prefers-reduced-motion`: camera moves settle in about 400 ms; on a
floor switch the old walls sink into the plan (130 ms) and the new ones rise (280 ms); the both-floors lift takes
400 ms (was 900); pins drop in one after another (320 ms fall, 130 ms squash); a hovered room rises 5 cm and leans
blue; a hovered or selected pin lifts; repeat-problem rooms breathe once every 3.2 s. DESIGN.md bans idle loops; the
brief asked for this one, so it is the only one.

**Lane 11's hand-off (Astra's four scene faults).** Camera: every overview and every room close-up is fitted to the
rectangle the panels and floor tabs leave free, with a 32 px inset, and a close-up is clipped to the building so a
corner room sits beside its panel. Pins are smaller outside the both-floors view. Both floors: furniture and pins
outside the pair are gone, wall-top outlines at 30%, the grid at half strength, no shadows from glass, the count set
straight on the mat with "last 90 days" under it, and counted pins step apart so they can be counted. The green
room-note line is about 2 px and the label's note icon is 18 px. Lane 11's own three scene edits are folded in.

## Performance
- Demo site, headless Chromium on the GPU (Apple M5 Pro, Metal), 1440x900 at 1x: **60 fps** on Level 1, both floors
  and a close-up. That is the browser's limit, so it shows "at least 60", not headroom.
- Local preview, same machine, limit lifted, 1440x900 at 2x: **217 to 281 fps** on the final build. Main before this
  brief: 291 to 397. So the extras cost about a third and leave room above a 120 Hz screen. Not measured on a real
  120 Hz browser tab: the lead's 120 fps reading on main was, and I couldn't repeat that from here.
- A software renderer (the e2e default) is detected up front and gets the scene without the extras: 21 to 22 fps
  locally, against 29 to 30 on main. A slow GPU that can't hold 30 fps drops them after three seconds.

## Files touched outside `src/scene/`
- `app/package.json`, `package-lock.json`: `@react-three/postprocessing`.
- `src/data/office.ts`: `FLOOR_GAP` 4.4 to 5.2, so the lower floor shows in the both-floors view.
- `src/App.tsx`: "Room shading" in front of the floor key. `src/styles.css`: room panel 320 to 360 px.
  `src/ui/repeatList.ts`: the two lists take turns up to 1500 px (was 1280), so the model doesn't shrink.
- `app/e2e/drive.mjs`: `--gpu`, and two actions for composing shots, `nav` and `top`. `docs/feature-map.md` says how.

## What went wrong, and what a human should know
- **Jira's sidebar.** `nav` presses `[`, and Jira remembers it. One chain's presses got out of step and left the
  owner's sidebar folded for about five minutes. I unfolded it and checked on a fresh load that it stayed.
- **Sample data.** Every load was removed in the same hold except one: my first before run's clean-up click failed,
  and its 25 sample requests stayed about two minutes until I removed them with `drive.mjs sample:remove`.
  `15-census-after.json` against lane 11's census: `SAME: exactly the earlier requests, none labelled office-map-sample`.
- One deploy failed with `fetch failed` and my script went on to shoot the old build. I threw those shots away.
- A deploy takes about two minutes to reach the site. Round 3 was shot too early, as the table says.
- `6-help-center.png` is cropped from `6-help-center-full.png` (the page can't scroll further up).
- The motion is checked by eye from a local frame strip, not filmed on the demo site. Astra can't score it from stills.
- The generated source PNGs (1254 px, 2 to 4 MB each) are not in the repo, only the processed WebP files.
