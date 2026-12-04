# 15 scene polish: report

Status: **DRAFT, not proven on the demo site yet.** The scene work is done and checked in a local preview. The after
shots, the Astra score on them and the demo-site fps are still to come: the coordinator asked me to wait for lane 11's
panels to reach this lane before any deploy, so the after shots show the real merged look.

## Done when

| Line | State |
|---|---|
| Before shots of Level 1, both floors, a selected request on the demo site | Done: `15-before-level1.png`, `15-before-both.png`, `15-before-level2.png`, `15-before-selected.png` (log: `15-before-run.log`) |
| After shots of the same views on the demo site | **Not yet** (waiting for the sync, then one deploy) |
| Astra critique of the after shots, 8 or more | **Not yet** |
| The fps reading | Local only so far, see below. Demo-site reading **not yet** |

## What changed (all in `app/static/office-map/src/scene/`)

**Jaggies**
- The scene is drawn at 1.5x to 2x the CSS size (never more than 2x), with 4x multisampling and an SMAA pass on top
  (`Scene.tsx`, `EffectComposer`). Before, a 1x screen got 1x with multisampling only.
- Shadows use three's soft filter at a 7-texel radius with a normal bias, so wall and desk shadows have no stair-steps.
- Labels land on whole pixels (`labels.ts`, `crisp`), so their text isn't set on half a pixel.
- Pin heads, rings and sticks have more segments. Sofas, plants, pots, cabinets, toilets and chair seats have soft
  corners (`build.ts`, the new `r` on a box).

**Light and material**
- Warm key light from the upper left, a cool sky fill, and soft all-round daylight from a studio room built in code
  (three's `RoomEnvironment`, no file fetched). Still no tone mapping, so palette colours stay what DESIGN.md says.
- Contact shading where furniture meets the floor and walls meet each other (N8AO at half resolution, tinted
  blue-grey, not black).
- Seven textures, **generated with OpenAI image generation through the Codex CLI** (`codex exec -m gpt-6-astra`, its
  built-in image tool, on the ChatGPT subscription, no API key). `app/proof/15-textures.mjs` scales each to 512 px,
  blends the edges so it repeats without a seam, and brings its average colour to the palette value. 199 KB in total,
  WebP, in `src/scene/textures/`:
  carpet (open office, meeting rooms, booths, library, wellness), whitewashed oak planks (kitchen, reception,
  lounge), porcelain tile (bathrooms, copy rooms), terrazzo (stairs), birch (desk and table tops), woven fabric
  (chairs, sofas), matte wall paint.
- Textures repeat in metres, not per box (`materials.ts`), so a desk top and a 9 m floor show the same grain.

**Animation** (all on the glide curve, all skipped under `prefers-reduced-motion`)
- Camera moves settle in about 400 ms (was over a second).
- Floor switch: the old floor's walls and furniture sink into the plan (130 ms), the new floor's rise out of it
  (280 ms). The both-floors lift takes 400 ms (was 900).
- Pins drop in one after another when their floor appears: a 320 ms fall that speeds up, then a 130 ms, 5% squash.
- Hover: the room under the pointer rises 5 cm with its walls, furniture and pins, and its floor leans to Jira's soft
  blue. A hovered or selected pin lifts 16 cm and grows 22%.
- Repeat-problem rooms (3 or more of one kind in 90 days) breathe: one slow swell of the floor wash every 3.2 s.
  DESIGN.md bans idle loops; the brief asked for this one, so it is the only one and it is slow.

**Hand-off from lane 11 (Astra's four scene faults)**
1. Camera: every overview is now fitted to the rectangle the panels and the floor tabs leave free, with a 32 px inset
   all round (`fitBox` and `overview` in `Scene.tsx`). A room or a request close-up is fitted the same way, around the
   room plus a strip of its neighbours, so it is centred in the free space.
2. Pins are 20% smaller outside the both-floors view.
3. Both floors: furniture outside the pair at 6%, wall-top outlines at 20%, the mat's grid at half strength; the count
   card hangs off the pair's right-hand corner, 24 px clear, with "last 90 days" under the number.
4. The green room-note line is 5 cm wide (about 2 px on screen), and the label's note icon is 16 px.

Lane 11's own scene edits are folded into these files (the chat panel counts as a panel, the lighter wash in rooms
over 45 m², a selected pin's label hides while its room panel is open).

## Performance

- Local preview, headless Chromium on the Mac's GPU (Apple M5 Pro, Metal), 1440x900 at 2x, frame limit lifted
  (`node app/proof/15-local.mjs <dir> --uncapped`): **about 200 to 250 fps after**, about 290 to 400 fps on main
  before. With the normal 60 fps limit it reads 57 to 60.
- A slow machine is covered: if the scene can't hold 30 fps for three seconds it drops the extras (1x to 1.25x, no
  contact shading, no SMAA) and keeps the lights, textures and motion (`Governor` in `Scene.tsx`). The headless
  software renderer the e2e scripts use lands there.

## Shared files touched
- `app/package.json`, `app/package-lock.json`: added `@react-three/postprocessing` (brings `postprocessing`, `n8ao`).
- Nothing else outside `src/scene/` and `app/proof/15-*`.

## Honest notes
- The before shots are from the software renderer at 1x (the e2e default). The after shots will be taken on the GPU,
  which is what a judge's browser uses. I'll say which is which next to each file.
- My first before run on the GPU failed (at 2x, headless Chromium painted the Forge frame at half size). The second
  run's own clean-up click failed, so the 25 sample requests it had loaded stayed for about two minutes until I removed
  them with `drive.mjs sample:remove` ("Deleted 25 sample requests. Other FAC requests weren't touched.").
- The generated source PNGs (1254 px, 2 to 4 MB each) are not in the repo, only the processed WebP files.
