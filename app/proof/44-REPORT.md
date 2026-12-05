# 44: the map shows what the agent did

Dec 4, 2026, Designer lane (Fable 5.2). Proven on the local preview with the dev hook. Nothing was deployed and no
site was touched, so the env lock was never taken. Round 2: the Fable review's two failures are fixed and its polish
notes are in (see "Round 2" below); every proof file was re-shot from the fixed tree.

## What a viewer sees now

**Land.** The map goes to the room's floor and the camera flies in 900 ms to a few metres round the spot itself. A
blue plumb line comes down on the spot and stands there for a moment, with a survey mark (a ring and four ticks)
closing in on the floor. The pin falls along the line, one fine ring spreads, and a white label says "FAC-135 ·
Placed by Office Map agent" with the agent's violet mark; the pin stands a size up while the label is over it. The
line is on screen for about 1.3 s. With `repeat`, 1.65 s later the office turns to glass: both floors, the teal
pipe with a bead of light running up it, and the count ("8 plumbing requests, one spot, two floors"). It holds 3 s
and settles back to the room in 680 ms, where the label shows for one more second. About 4.4 s without the glass
view, 8.3 s with it. The first 3 s are the landing alone.

**Tour.** The camera visits each stop for 1.5 s, close in, with a violet frame round the room. A stop that is half of a
stacked repeat problem gets the glass view for 2.6 s instead. A line along the top of the map says "Office Map agent
is showing Level 1 Harbour · 1 of 3". Then the floor, the panel and the camera go back to exactly where they were.

**Taking over.** A drag or the wheel on the map, a floor tab, a room or a repeat problem stops the cue where it is.

**Reduced motion.** No flight and no fall. The camera cuts to the room with the pin and the label already there; the
glass view and the tour's stops are cuts.

## The contract, as shipped (`store.ts`)

```ts
export type AgentCue =
  | { kind: 'land'; key: string; roomId: string; floor: FloorId; repeat: boolean }
  | { kind: 'tour'; stops: string[] }
agentCue: AgentCue | null
playAgentCue(cue: AgentCue): void   // the scene clears it when done
```

For lanes 43 and 45: put the request in the store first, then call `playAgentCue`, and change nothing after it.
Selecting the request or a room afterwards counts as somebody taking over and stops the cue. A request that reaches
the store up to about a second after the cue is still picked up.

## Proof

All in `app/proof/`, shot from `http://localhost:5191/` (the invented sample office) with `drive.mjs --gpu`, frame
by frame on a stepped clock.

| File | What it shows |
|---|---|
| `44-land-3s.gif` | The 3 s loop of land (3.0 s by ffprobe): flight, plumb line, pin, ring, label |
| `44-land.mp4` | The whole land with repeat, 8.5 s: the glass view, the pipe, back to the room |
| `44-tour-3s.gif` | The 3 s loop of the tour (3.0 s by ffprobe): Harbour, then into the stacked bathrooms |
| `44-land-glass-turn-first-16-frames.jpg`, `44-tour-glass-turn-first-16-frames.jpg` | Every frame round each glass turn, from just before it to at least 350 ms after, for the review's check |
| `44-land-back-to-room-frames.jpg` | The way back from glass to the room, every 90 ms |
| `44-tour.mp4` | The whole tour, 7 s: three stops and home |
| `44-land-1-plumb-line.jpg` to `44-land-5-settled-back.jpg` | Stills of each beat of land with repeat |
| `44-tour-0-before.jpg` to `44-tour-4-back-where-it-was.jpg` | Stills of the tour; 0 and 4 are the same view |
| `44-land-sheet.jpg`, `44-tour-sheet.jpg`, `44-land-close-up-frames.jpg` | Contact sheets, every 0.3 s (the landing close up: every 0.09 s) |
| `44-reduced-motion-1-land-at-0.3s.png`, `-2-glass.png`, `-3-back.png` | Reduced motion: 0.3 s after the cue the camera is already on the room with the pin and the label; the glass is a cut |
| `44-drag-cancels-tour.jpg` | The tour at 0.9 s, straight after a drag, and 4 s later: the line is gone and the camera never went on to the bathrooms |
| `44-taste-sheet.png` | The three looks the critic chose from |

Test id on the label: `om-agent-placed`. The tour's line: `om-agent-tour`.

Checks (round 2, after main with brief 43 was merged in): typecheck clean, `npm run build` clean, `npm test` 199 pass
and 0 fail (5 in `test/agent-cue.test.mjs`, 1 in `test/drive-actions.test.mjs` are this lane's), `forge lint` no issues.

## The design decision

Tier 0, so three real variants, filmed and put on one taste sheet (`.design/decisions.md`, 2026-12-05, agent-land):

- A: the agent's violet, a soft column of light narrowing to the spot, two fine rings.
- B: the request's own colour, a slim straight beam, a wash on the floor.
- C: a draughtsman's plumb line in the app's blue, and a survey mark on the floor.

Ruling: **C**, single critic (Fable; expected here). "The only landing that looks like it was drawn for a floor plan
rather than borrowed from a generic AI glow, and it is also the one you can actually see." I read the sheet and
agree. Its four fixes are all in: the line is thicker and ends in a bob, the mark is half as big again so the ticks
clear the pin, it draws over walls, and the room's own label steps aside while the agent's label is up.
`.design/vetoes.md` overrides this if the owner disagrees.

## Round 2: what the review failed, and what changed

| Review item | What I did | Where to see it |
|---|---|---|
| **Label flash** at the glass turn ("0 plumbing requests", then "8", over the opaque office) | The count and both stack tags now start at opacity 0 (`XrayPipe`, `Scene.tsx`). The frame loop brings them in when the pipe is six tenths drawn, as before | `44-land-glass-turn-first-16-frames.jpg`, `44-tour-glass-turn-first-16-frames.jpg`: no count and no tag in any of the 16 frames |
| **Blank slab** when a tour goes from one floor to a stacked pair | A floor that joins a pair turning to glass waits 320 ms before it stands up (`GLASS_WAIT_MS`), by when the x-ray is five sixths in. Its plate fades in with it and its pins wait with it | The tour strip: Level 1 turns to glass first, Level 2 comes in as glass |
| Land closer, line a little longer | The camera frames 3.1 m round the spot, not the room. The mark is drawn half as big again, the landed pin 40% bigger while its label is up, and the line is on screen 1.3 s (it was 0.9 s), with 440 ms between it starting down and the pin following | `44-land-close-up-frames.jpg` |
| A shorter, calmer turn back from glass | The agent's views now look in from the same side as the two-floor view (11 degrees apart; it was 52), and the way back takes 680 ms, not 900 | `44-land-back-to-room-frames.jpg` |
| Single-room tour stops closer | 2.3 m round the room, not 4.4 | `44-tour-1-harbour.jpg`, `44-tour-3-kitchen.jpg` |
| Force the pair only when it is real | `pairFor(..., force)` gives no pair unless the room above or below has at least one request of that kind in 90 days. No pair: no glass, no pipe, no "one spot, two floors" | `scene/cueRooms.ts` |
| Loops ran 5 s | Both gifs are 3.0 s (ffprobe), cut from the takes with a frame filter. My first cut limited output frames, not input frames | `44-land-3s.gif`, `44-tour-3s.gif` |

The late floor and the hidden labels are in the shared two-floor view, so "Repeat problems" gets them too. I shot
that view after the change (`+repeat+insight`): the count and both tags show as before. The Devpost loops of that
view were not re-made.

One thing the frames still show: on the way back from glass, the single floor's room labels appear at once, a few
frames before the camera has closed in. That is how "Both floors" to a floor tab has always behaved; I left it.

## Perf (perf skill)

Real Chrome headless, ANGLE Metal, Apple M5 Pro, canvas 2240x1058 at DPR 2, the stand-in with the sample office.
"Before" is the lane's tree as I found it, built the same way.

| Measure | Before | After | Budget |
|---|---|---|---|
| Frames drawn at rest, 28 s after last input | 0, 0, 0 | 0, 0, 0 (round 1), 0 (round 2) | 0 |
| The same, after a land cue with repeat played | n/a | 0, 0 (round 1), 0, 0, 0 (round 2) | 0 |
| The same, after a three-stop tour played | n/a | 0 (round 1), 0 (round 2) | 0 |
| Orbit, vsync off, p50 frame (3 runs each, alternating) | 3.1, 3.1, 3.1 ms (316 to 318 fps) | 3.1, 3.1, 3.1 ms (314 to 319 fps) | under 8.3 ms |
| Draw calls / triangles while orbiting, vsync off | 260 to 261 / 141k | 259 to 260 / 141k | under 450 / 300k |
| Longest main-thread task on any floor switch (3 runs each, alternating) | 12.6, 11.1, 13.2 ms | 11.8, 9, 12.2 ms (round 1); 11.4, 8.7, 7.3 ms (round 2) | under 50 ms |

Round 2 was measured on the fixed build, alone (no "before" beside it). In the three cue runs the idle window drew
23, 23 and 17.5 frames a second with other draw counts than the plain run's 270, which is the cue playing; 28 s
later each drew 0. Two earlier round-2 runs are not counted: my shell passed `--query` and its value as one word, so no
cue played in them.

**Verdict: no measurable difference at rest or while orbiting.** Nothing of the cue is mounted between cues, and
the map draws 0 frames a second once a cue has ended. A landing adds 8 small draw calls for about a second.

Three things I can't close:

- **Capped orbit read 60 fps before and 30 fps after, and it isn't the change.** The first three "before" runs
  (23:07) gave 60.1, 60 and 55.6 fps. The three "after" runs ten minutes later gave 30, 30, 30. I then ran before,
  after, before, after back to back: all four gave 30 fps with 329 to 331 draw calls. The machine changed between
  the two sessions, not the build. That is why the table uses the uncapped figure.
- **One floor switch took 85 ms, once.** In the third of the first "after" runs (the 30 fps session), "Level 1 to
  Both floors" had an 85 ms task, over the 50 ms budget. That run's orbit drew 222 calls where the others drew 308,
  which is what the map does when it drops its extras on a slow machine, so my guess is the governor reacting to
  the 30 fps cap. It is a guess: I didn't trace it. Three more runs of each build, alternating, gave the row in
  the table and nothing over 13.2 ms.
- **First map drawn may be one frame step later. Not established.** Alternating runs, median of five loads each:
  before 430, 428, 486 ms; after 488, 488, 496 ms. The spread of "before" alone (58 ms) is as big as the gap
  between the medians (58 ms), so by the skill's rule there is no effect to report, but 13 of 15 "after" loads fell
  in the later step against 5 of 15 "before". Both are under the 500 ms budget, the later one barely. I found no
  cause in the code (the bundle grew 12 KB). Worth one clean re-measure on a quiet machine.

## What isn't done

- **Not on the real site.** The brief asked for the preview's dev hook only. Nothing calls `playAgentCue` in Jira
  until lane 45 wires the chat to it. `drive.mjs ... cue:land:<roomId>` will play it on a deployed site.
- **No judge-path flag** for this brief, for the same reason.
- **The public preview isn't rebuilt.** `?cue=` works on vite and on any build of this tree;
  https://officemap-1pt.pages.dev/preview/?cue=land:l2-bath needs `npm run build:preview` after the merge.
- **No Devpost loop entry** in `shots.json`. The proof loops here were made with `drive.mjs loop:` and gifski.
- A second map on the page (the room builder's preview) would play the same cue. Not handled.

## Something I broke outside the lane

The lane had no `node_modules`, so I linked `app/node_modules` to the main checkout's. At 23:50:40 on Dec 4 an
install ran in this lane's `app/` (not mine: I ran no `npm ci` or `npm install`). It emptied the main checkout's
`app/node_modules` through my link and left a real install here. The main checkout needs `npm ci` in `app/`; the two
lockfiles are identical. I did not touch the main checkout to put it back, because I was told to stay in the lane.
The lane's own install is whole: typecheck and all 199 tests pass on it.

## Tools I extended

- `drive.mjs`: the `cue:` action, and `--reduced-motion`.
- `perf.mjs`: `--query <a=b>` adds to the address after `?standin`, so a cue can play before the rest measure.
