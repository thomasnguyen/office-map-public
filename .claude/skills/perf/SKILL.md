---
name: perf
description: Frame rate and load performance for Office Map's 3D office (React Three Fiber in a Forge iframe). Read before any scene work (meshes, lights, shadows, post effects, labels, pins, animation), before reporting any fps or ms figure, and whenever something stutters or feels slow to switch floors. Has the budget, the measuring steps with app/e2e/perf.mjs, the bottleneck tree, and the rules that keep the map idle when nothing moves.
---

# Perf

**Speed of building comes first.** Don't measure before there's something to look at. Land the slice, look at it,
then measure once. Optimize only a number that is over budget.

## What the scene does now (brief 24, `app/proof/24-REPORT.md`)

- **Draws on demand.** At rest it draws 0 frames a second (renderer CPU 1.2%). Anything that redraws forever breaks
  this and counts as a regression.
- **Endless motion runs at a low rate:** the repeat-problem pulse at 15 fps, the draft pin at 30, both resting 20 s
  after the last input. Off screen and hidden tabs stop the loop.
- **Shadow map** redraws only when something that casts a shadow moved.
- **Shaders compile ahead**, and post-processing (N8AO, SMAA) is its own chunk.

## Budget

Reference: real Chrome, 1440x900 at DPR 2, Apple Silicon, ANGLE Metal, the stand-in with the sample office loaded.

| Measure | Now | Budget |
|---|---|---|
| Frames drawn at rest, 28 s after last input | 0 | 0 |
| Draw calls / triangles while orbiting | 354 / 223k | under 450 / 300k |
| Orbit, vsync off, p50 frame | 6.3 ms | under 8.3 ms |
| Longest main-thread task on a floor switch | under 10 ms local, 43 ms on the site's first switch | under 50 ms |
| Click to first changed frame | 14 to 16 ms | the next frame |
| First map drawn, local | about 393 ms | under 500 ms |

## Measure

```bash
cd app && npm run build
node e2e/perf.mjs --dist <built dir> --out /tmp/after.json --label after [--shots /tmp/perf] [--uncapped]
node e2e/drive.mjs --chrome --dpr 2 --site demo queue sample:load perf:/tmp/site.json sample:remove   # real site, under the env lock
```

`perf.mjs` serves a production build itself, loads the sample office in the stand-in and counts only frames the
app really drew. `--only load,idle,rested,switch,room,insight,hover,settle,orbit,hidden` runs part of it.
Headless Chrome is capped at 60 Hz, so `--uncapped` is the only real headroom figure. Before and after are built
the same way and run back to back on a quiet machine. Run three times and report the median and the range. Other
factory lanes using the GPU skew the numbers, so check `node factory/envlock.mjs status` and `uptime` first.

Before you run, write the sentence you expect to ship and the result that would change your next step. If the spread
between runs is bigger than the effect, there is no effect.

## Bottleneck tree

| Symptom | Likely cause | Fix, cheapest first |
|---|---|---|
| Frames at rest above 0 | something invalidates every frame | find the `useFrame` or effect that calls `invalidate()` without a change; give endless motion a low rate and a rest timer |
| Many draw calls | many small meshes | merge static geometry, `InstancedMesh` for repeats (desks, chairs, pins), share materials |
| High frame ms, low script time | GPU: pixels, overdraw, shadows, post | cap DPR, shrink the shadow map, drop a post effect, remove transparent overlap |
| Main thread busy per frame | React work per frame | no `setState` in `useFrame`; move it to a ref; check drei `<Html>` labels for layout reads |
| One-off stalls on first use | shader compile, canvas resize | compile ahead; avoid resizing the canvas when a panel opens |
| Fine locally, slow in Jira | iframe size, Forge bridge calls | measure on the site with `perf:`; batch resolver calls |

## Rules for scene work

- Keep the draw-on-demand model. A new animation needs a stop condition.
- One shadow-casting light. No lights for each room or each pin.
- Shared materials. A new material per object breaks batching.
- Animate CSS transforms and opacity only.
- No new post effect, shadow or transparent layer lands without a before and after from `perf.mjs`.
- Keep the test ids `perf.mjs` and `drive.mjs` use (`om-floor-tabs`, `om-queue-stage`, …).
- Never report a number you didn't measure in this session. "Emulated" for any phone figure from emulation.

**Reply:** the verdict (faster, slower, no measurable difference), the number with unit, run count, range, machine,
and what limits it.
