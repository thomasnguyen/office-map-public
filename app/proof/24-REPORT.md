# 24-perf: quiet when idle, instant when switching floors

The owner: "When you click from level to the next level or both floors, sometimes there's a slight lag. My computer slows down and the fan heats up when I load this app. Is performance that bad?"

Short answer: the map drew every frame for ever, 60 times a second in my test browser and 120 on the owner's screen, with 410 draw calls and 265,000 triangles each time, whether or not anything moved. That is the fan. Now it draws only when something moves, and nothing at rest. The "sometimes" lag was real too: a shader link and a canvas resize that stalled when the GPU was backed up by all that drawing. Both are gone.

## How I measured

`app/e2e/perf.mjs` (new). Real Chrome 158, headless, on the Mac's GPU (ANGLE Metal, Apple M5 Pro), 1440x900 at 2x, the local stand-in with the sample office loaded, production builds of both versions served side by side. The script wraps the WebGL draw calls and `requestAnimationFrame` before the page loads, so a "frame" is a frame the app really drew, counted the same way on both builds. Main-thread tasks come from a CPU profile at 0.2 ms sampling (the long-task API only reports over 50 ms). "Settled" is the last frame whose picture differs from the one before.

On the demo site: the same script through `drive.mjs --chrome --dpr 2 queue sample:load perf:<file> sample:remove`, under the lock, one hold of 6.5 minutes (08:34 to 08:40). "Before" there is the build that was deployed (main with lanes 25 and 26), "after" is this lane. The sample office was removed in the same hold; the list went back to 21 real requests.

## 1. Idle

| | Local before | Local after | Demo site before | Demo site after |
|---|---|---|---|---|
| Frames drawn per second, 10 s at rest, pointer just left | 60 | 12 (the repeat rooms' slow pulse) | 60 | 12.1 |
| Frames drawn per second, 28 s after the last input | 60.1 | **0** | 60 | **0** |
| Draw calls / triangles in a rest frame | 410 / 265,045 | 268 / 145,861 | 405 / 257,309 | 264 / 140,677 |
| Chrome renderer CPU at rest | 20.8% | 1.2% | 15.8% | 1.5% |
| Tab hidden, then a floor click: frames in 4 s | 240 | **0** | 240 | **0** |

Headless Chrome ticks at 60 Hz. The owner's screen is 120 Hz, so the real "before" was about 120 frames a second.

The 12 frames a second is the one thing that never stopped moving: rooms with a repeat problem breathe. It now runs at 15 fps (one swell takes 3.2 s; under one step of colour per frame, so it looks the same as at 120), skips the shadow pass, and rests 20 s after the last pointer or key event in the app. Move the pointer and it breathes again.

Off screen (the Confluence guide scrolled away) and hidden tabs stop the loop itself, not only the drawing.

## 2. Cost of a frame when something moves

| | Before | After |
|---|---|---|
| Orbit, vsync on | 60 fps, 444 draw calls, 297,749 triangles | 60 fps, 354 draw calls, 222,883 triangles |
| Orbit, vsync off, three runs back to back | 91, 146, 149 fps (p50 6.8 ms a frame) | 162.5, 162.9, 162.9 fps (p50 6.3 ms) |
| Hover sweep across the map | 59.7 frames/s drawn | 49.8 (it draws only the frames that change) |
| Script time per frame | 3.2 ms | 3.2 ms |

One later run of the final build read 126 fps; other lanes were using the GPU. Read the three paired runs.

What changed: the shadow map is redrawn only on frames where something that casts a shadow moved. Turning the camera reuses it.

Checked and left alone:
- **Label layer.** drei's `<Html>` writes a `transform` only when a label's screen position moved, and reads no layout. At rest it now costs nothing because no frame runs. The two timers that did read layout (label tidy every 160 ms, panel check) now go quiet with the map.
- **The useFrame hooks.** They run only when a frame is drawn. I taught each one to say when it has landed instead of merging them.

## 3. Interaction

Longest main-thread task, ms (target under 50):

| Click | Local before | Local after | Site before | Site after |
|---|---|---|---|---|
| Level 1 to Level 2, first time | 10.7 | 9.7 | 14.3 | 43.1 |
| Level 2 to Both floors, first time | 9.3 (82 in one run) | 5.1 | 6.4 | 5.0 |
| Other six floor switches, worst | 10.8 | 8.1 | 8.0 | 7.4 |
| Click a room | 20.2 (363 in one run) | 15.7 | 21.8 | 21.0 |
| Open a repeat problem, first time | 70.5 | 13.3 | 31.8 | 12.0 |
| Worst of all clicks, three more runs each | 31.4, 51.6, 31.6 | 19.4, 18.4, 18.0 | | |

The "sometimes": my first baseline run had an 82 ms stall on the first Both floors (72 ms inside `getProgramInfoLog`, a shader linking on first use) and a 363 ms stall on a room click (342 ms inside the renderer's `setSize`: the canvas grows when the room panel opens, and the resize waited for the GPU to drain its queue). With vsync off the same two showed as 220 and 248 ms long tasks. They came in 1 of 5 normal baseline runs and in none of 6 runs after. I overwrote that first run's JSON with the next one; the numbers above are from its log.

Fixes: every material is compiled 1.4 s after load, shown or not, with a see-through twin of each kind for the two-floor x-ray. And the GPU has no queue to drain when it only draws on demand.

Click to response:

| | Before | After |
|---|---|---|
| Click to first changed frame | 14 to 16 ms (the next frame) | 14 to 16 ms |
| Level 1 to Level 2: share of the picture that moved on that first frame | 14% | 36% |
| Level 2 to Level 1: same | 1% | 27% |
| Click to settled: L1 to L2 / L2 to Both / Both to L1 | 784 / 1119 / 1117 ms | 770 / 1096 / 1096 ms |

Nothing waited on a round trip or a late effect: the first frame after the click already moved. What read as lag was the curve. The old floor sank on an ease-in, so 16 ms after the click its walls had dropped 1.5% and the new floor did not start for 130 ms. Now the sink eases out (a third down at 16 ms) and the next floor starts at 80 ms. Settled time is the same because the pins dropping in one by one are the tail.

React: floor switches cost 4 to 10 ms of main thread, so I did not touch selectors or add memo.

## 4. Load

| | Before | After |
|---|---|---|
| First map drawn, local, median of five, two paired runs | 435, 436 ms | 392, 394 ms |
| JS the page must fetch before the map | 1,744 KB (589 KB gzip) | 1,406 KB (411 KB gzip) |
| JS in total | 2,269 KB | 2,275 KB |
| Textures | 154.5 KB, seven 512 px webp | same |

Contact shading and edge smoothing (postprocessing, N8AO, SMAA) are a fifth of the bundle. They are now a chunk of their own (353 KB, 179 KB gzip), asked for at once and fetched beside the main bundle. Locally it arrived 57 ms into the load, before the first frame.

Checked and left alone: the queue page already reads requests in one search with their map spots, in parallel with the sample list; the office plan is read before the first render on purpose. Importing drei by deep path changed nothing (tree-shaking already works).

Not mine to change, worth doing: the room builder and plan tracing are about 180 KB of the entry bundle and only open from "Set up your office". `App.tsx` imports `./builder/Builder` statically; `lazy(() => import('./builder/Builder'))` with a `Suspense` round `<Builder />` would take them out of the first load. `AgentChat` is the same, smaller.

## Options tried

| Option | Numbers | Kept? |
|---|---|---|
| Draw on demand | idle 60 to 0 fps, renderer CPU 20.8% to 1.2% | Kept |
| Shadows only when a caster moves | rest frame 410 to 268 draw calls; orbit about 10% faster | Kept |
| Compile shaders ahead | first repeat problem 70.5 to 13.3 ms; the 82 ms stall gone | Kept |
| Low rate for endless motion | pulse at 15 fps, draft pin at 30 fps, both rest after 20 s | Kept |
| Split the post-processing chunk | first map 435 to 393 ms, 178 KB gzip less up front | Kept |
| 60 fps cap while moving | a frame is 6.3 ms, p95 7.7: it fits 120 Hz. Motion lasts about a second a click | Dropped |
| Simpler or instanced models | taking the whole shadow pass out (35% of draw calls, 45% of triangles) moved a frame from 6.8 to 6.3 ms. Geometry is not the cost | Dropped |
| Pixel ratio 1.5 instead of 2 | 6.3 to 3.8 ms a frame (256 fps). The frame is fill-bound. Softer on a Retina screen | Not forced. Added as an automatic step when the map can't hold 50 fps while moving |
| AO and SMAA only at rest | not tried: rest already costs nothing, and it would change the moving picture | Dropped |
| drei deep imports | bundle size unchanged | Dropped |

## The look

Same five views, before and after, motion reduced so nothing is mid-animation: **0 pixels differ** in all five (`24-shots/24-diff.json`, max difference 0/255). With motion on, the mean difference is 0.05/255 or less (the pulse caught at another moment).

Side by side, before left, after right (half size; the raw 2880x1800 PNGs are 49 MB and not committed):
- `factory/state/lanes/24-perf/app/proof/24-shots/side-still-1-level1.jpg`
- `factory/state/lanes/24-perf/app/proof/24-shots/side-still-2-level2.jpg`
- `factory/state/lanes/24-perf/app/proof/24-shots/side-still-3-both.jpg`
- `factory/state/lanes/24-perf/app/proof/24-shots/side-still-4-pipe.jpg`
- `factory/state/lanes/24-perf/app/proof/24-shots/side-still-5-room.jpg`
- the `side-live-*.jpg` beside them: the same with motion on
- `factory/state/lanes/24-perf/app/proof/24-shots/mid-vs-full/side-still-1-level1.jpg`: full against the automatic mid step (2.9% of pixels differ, along edges)
- Demo site: `factory/state/lanes/24-perf/app/proof/24-site-before.png` and `24-site-after.png`

These pairs were shot before lanes 25 and 26 merged, so both sides have the old panels. The scene is what they compare.

## Four things that behave differently, for the owner to judge

1. The repeat rooms' pulse rests 20 s after the last pointer or key event in the app, and wakes when you move. `REST_AFTER_MS` in `scene/motion.ts`; set it very high to pulse for ever, at the cost of 15 frames a second.
2. A floor switch answers at once: the old floor eases out, the new one starts 50 ms sooner. To put the old curve back, `t * t` in `stepPresence` and `WAIT_MS = 130`.
3. The draft pin's pulse rests the same way.
4. While the camera turns, a wall that opens up drops its shadow up to 6 frames late, and a room rising under the pointer gets its shadow when it lands. I could not see either.

## What I don't know

- No reading from the owner's 120 Hz screen, and none of temperature or the fan. Frames drawn and renderer CPU are the stand-ins. Chrome reports the GPU process at 0% CPU in both builds, so that column says nothing.
- On the demo site the 2x scale did not reach the Forge iframe, so the map there was 1080x960 device pixels. A Retina screen draws more.
- Site, after: the first Level 1 to Level 2 took 43 ms once, against 14 before. It is native time, not script, and under 50. One run, so I can't say if it repeats. Drawing the hidden floor once at warm-up would upload its buffers ahead; not done.
- The site's "after" is the build from before two last tweaks (the sink curve, pins riding a lifted room). The gate deploys the final one.
- The "before" build was cut before lanes 25 and 26 merged. Their work is in "after": CSS went from 52 to 70 KB. The scene files are the same.
- The mid step has not run on a slow machine. I forced it to check that it draws (262 fps with vsync off).
- A 404 in the console on the local stand-in is in both builds. I did not chase it.
- With the post-processing chunk on a slow line, the first frames would draw without contact shading and it would appear when the chunk lands. I did not see it locally.

## Changed

- `static/office-map/src/scene/motion.ts`: `stir`, `wake`, `cast`, `castSoon`, `ambient`, the rest timer, the sink curve.
- `scene/Scene.tsx`: `frameloop="demand"`, `Pacer`, the governor's timing and mid step, the panel check on a timer, lazy `Effects`.
- `scene/Effects.tsx` (new), `scene/FloorModel.tsx`, `scene/Pins.tsx`, `scene/Ground.tsx`, `scene/Notes.tsx`, `scene/materials.ts`.
- `e2e/perf.mjs` (new), `e2e/drive.mjs` (`perf:<file>`, `--chrome`, `--dpr`), `proof/24-diff.mjs`, `docs/feature-map.md`.

Checks on the final build: typecheck, build, `forge lint` (no issues), 118 unit tests pass, `e2e/selftest.mjs` passes on the software renderer.

Raw numbers: `24-local-before.json`, `24-local-after.json`, `24-local-*-response.json`, `24-site-before.json`, `24-site-after.json`, `24-stalls/`, `24-uncapped/`, `24-deploy.log`.
