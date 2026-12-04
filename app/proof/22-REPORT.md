# 22 scene nine: report

**Not met.** Astra scored the six map-frame shots 7, 7, 6.5, 6.5, 6.5, 7 and 7 over seven real-site rounds.
It never reached 9, so there were no two 9s in a row. The same critic, on the same brief and views, gives brief
15's scene a 6. So the scene is better than it was, by about a point on a strict scale, and it stalled there. Why
is below.

The build on the development environment is **14.5.0** (round 7), which is the code in this lane. Typecheck, build,
`forge lint` (in the deploy) and `npm test` (118 pass) are clean.

## Done when

| Line | State |
|---|---|
| Astra scores the map-frame shots 9 or more on two rounds in a row | **Not met: 7, 7, 6.5, 6.5, 6.5, 7, 7** |
| Shots and scores in this report | **Done.** Every round has its folder, `22-round1/` to `22-round7/` |
| Queue page, help center and Confluence guide still render on the demo site | **Done.** `22-round7/full-1-level1.jpg`, `22-round7/full-6-help-center.jpg`, `22-round7/full-7-confluence-guide.jpg` |

## Scores by round

Each round: deploy to development, wait until the demo site serves that build (the scene carries a `data-model`
mark the script checks), shoot the same six views with `22-shots.mjs`, critique with
`critique.mjs --critic astra` and the fixed brief in `22-critique-brief.txt`. The critic is given the shots cropped
to the Office Map frame (`map-*.png`, 1040x684, Jira's chrome cut off; the help-center one is the panel). The
full-page shots are beside them (`full-*.jpg`). The six views: Level 1, Level 2, both floors, the stacked pair,
a selected request, the help-center map.

| Round | Build | Score | Astra's top faults | Critique |
|---|---|---|---|---|
| 0 | brief 15's scene, same brief and views | **6** | repeated furniture blocks, broad grey wall caps, soft rendering | `22-critique-baseline-brief15-astra.txt` |
| 1 | 12.22.0 | **7** | washed-out light; wall caps too heavy; x-ray loses the building; furniture reads as blocks | `22-critique-round1-recrop-astra.txt` |
| 2 | 13.1.0 | **7** | "grey-beige mush" (after I did what round 1 asked); caps still heavy; selected camera; pins too big | `22-critique-round2-astra.txt` |
| 3 | 14.1.0 | **6.5** | "bleached" (after the light it picked on a taste sheet); x-ray background now competes; desks read as white bars | `22-critique-round3-astra.txt` |
| 4 | 14.2.0 | **6.5** | x-ray loses the building again; walls nearest the camera hide the rooms; glazing reads as obstruction | `22-critique-round4-astra.txt` |
| 5 | 14.3.0 | **6.5** | chalky light; glazing "grime" (the faint trace I left of opened walls); framing | `22-critique-round5-astra.txt` |
| 6 | 14.4.0 | **7** | light still washes depth at this size; glazing as grey film; single-floor camera flattens; furniture repetition | `22-critique-round6-astra.txt` |
| 7 | **14.5.0** | **7** | now "grey and dusty" (after I made the contact shading every round asked for wide enough to see); glazing as cloudy plastic; x-ray loses the building; pins | `22-critique-round7-astra.txt` |

Round 1 was critiqued twice. My first crop cut the app's bar off and left a white strip (6.5,
`22-critique-round1-miscropped-astra.txt`). I re-cropped from the full-page shots and ran it again: 7. The script
now crops to the app's own box.

Three other readings, none of them the round score:

- **Old against new, unlabelled** (`22-compare-old-new/`, local shots, asked by the owner mid-run: "is this better
  than the more minimal view?"). The question put to them was which should ship, a looser brief than the round
  one. Astra: new 8, old 6.5. Opus: new 7, old 6, "about 8.5 once fixed". Both said the
  detail hurt the read in four places: heat drawn as outlines, dark furniture, pin icons too fine, rulers. I fixed
  those before round 1 (full-floor washes back, furniture lightened, one quiet ruler).
- **Light taste sheet** (`22-taste-light/`, `22-taste-light-astra.txt`): three set-ups, Astra ranked soft daylight
  first at 8, the flat studio 7.5, the hard warm key 7.
- **Second opinion on round 6**, same strict brief, from Opus: **6** (`22-critique-round6-opus-second-opinion.txt`).
  Its first fault was the one Astra named every round: no contact shading you can see at this size. I had been
  shrinking the radius on a note from the taste sheet ("2 to 5 cm reach"), which at overview size is a pixel.
  Round 7 goes the other way: wide and soft (0.7 m). It also flattens the help-center pin both critics disliked.

## Why it stalled

1. **The critic's notes reverse.** I did what each round asked and the next round asked for the opposite.
   - Light: "washed out, cut the fill 20%" (1), then "grey-beige mush, add fill" (2), then it picked a light itself
     and called the result "bleached" (3), then "cut the fill" again (4, 5, 6). Against brief 15's light, fill went
     from 0.82 to 0.40 and the key from 2.05 to 3.1, and the note did not change. Every round also asked for
     contact shading; round 7 has it wide and soft, and the note became "grey and dusty".
   - The x-ray's ghosted building: "keep outlines at 25 to 30%" (1, 2), "they compete, 15 to 20%" (3), "you lost
     the building, 25%" (4), "15 to 20%" (6).
   - Pins: "24 to 28 px" (1), "20 to 25% smaller" (2), "26 to 30 px tall" (3), "24 px at least" (4), "26 to 28" (6).
   - Glass: I started at 30 to 40% so it would show. "8 to 12%" (3), "more transparent" (4), "6 to 10%" (5). It is
     at 10% and still called a grey film.
   Brief 15 hit the same thing: the score moved inside half a point while the list kept changing.
2. **The bar is an offline render.** The brief I gave it says a 9 is a frame you could put on a product homepage as
   it is, and not to round up. As I read its notes, it is holding a live WebGL view, 720x640 CSS pixels at 1x,
   against studio architectural imagery. The shots are at 1x because headless Chromium paints the Forge frame at half size at 2x. A person on a
   retina screen sees twice the pixels. I did not soften the brief to get a number.
3. **What never changed in its notes** is the real ceiling: at this size the furniture is 10 to 15 pixels a piece,
   so a bank of desks reads as a repeated stamp whatever each desk is made of, and direct light with contact
   shading does not give the bounce light an offline render has.

What it praised every round: the both-floors view, the stacked pair as the memorable frame, the palette, rooms you
can tell apart without labels, the help-center framing.

## What changed (`app/static/office-map/src/scene/`)

One idea, taken as far as I could: **a daylit architectural maquette**, built by rule from the plan.

- **Architecture by rule** (`build.ts`). An edge with no room beyond it is an outside wall: thicker, with windows
  between piers over a sill. A meeting room's wall onto shared space is a glass front. Openings get a door leaf
  swung into the more private room and its swing drawn on the floor. The cut line on top of each wall is a fine
  strip with a white rim, not a band. Nothing names a room id or a size: it all comes from `ROOMS`, `OPENINGS`,
  `PLAN_W`, `PLAN_D` and the room's kind, and rebuilds when lane 19's builder remounts the scene.
- **The walls nearest you open up** (`FloorModel.tsx`). From wherever the camera is, an outside wall it looks in
  over fades above its sill and keeps its drawn line, so the front rooms are never hidden. In the stacked-pair
  view the pair's own walls do the same. This is the one thing round 4 asked for that stuck.
- **Furniture with parts** (`furniture.ts`, `parts.ts`). Task chairs with a five-star base, seat, back and arms;
  desks on recessed legs with a screen, two screens or a laptop; a minority of chairs left turned; kitchen run with
  door seams, sink and fridge; stalls, basins, stairs with a handrail, shelves of books, sofas with cushions,
  plants. The parts are merged into one mesh per finish per room, so a room is a handful of draw calls.
- **Light and material.** A near-neutral key from the front left, cool fill, lighter cast shadows, wide soft
  contact shading. Floors are neutral and a clear step darker than the white walls; desks are pale oak. Still no tone
  mapping. No new textures: the seven from brief 15, 158 KB. I did not use image generation; material was not what
  held the score down.
- **Ground** (`Ground.tsx`). A deeper blue mat so the white model stands off it, a white base board on a recessed
  foot, the plan's width as one quiet dimension line (overview only), dashed risers joining the corners when the
  floors are apart.
- **Pins and labels** (`Pins.tsx`, `scene.css`). Pins are a fixed size on screen, flat colour, a white rim, the
  request kind's icon on the head (the list's own icons). No ground ring on the selected one; it stands taller.
  Room labels carry the number of open requests in the heat colour, find clear floor away from pins and furniture,
  step away under a floating panel, and in a close-up only the selected room keeps its label.
- **Heat** is a thin full-floor wash again, thinner over big rooms.
- **Stacked pair.** Each of the two rooms gets its own white plate, tall furniture in them steps back so every pin
  can be counted, pins keep clear of the pipe, the pipe is one slender line, shadows lighten.
- **Motion.** A floor stands up room by room, left to right (300 ms a room, 190 ms sweep; the first time on a page
  takes 2.3 times as long). `22-motion-load.jpg` and `22-motion-floor-switch.jpg` are frame strips from the local
  preview. Astra can't score motion from stills and wasn't asked to.

## Performance

- **Demo site: 60 fps** in every view of every round (one reading of 59). Measured by the app's own counter
  (`window.__officeMapFps`, a 2 s window), in headless Chromium on the Mac's GPU (Apple M5 Pro, Metal), 1440x900
  at 1x, the canvas drawing 1080x960 for 720x640 CSS pixels. 60 is the browser's limit. Readings are in each
  round's `run.log`.
- **Headroom, local preview, limit lifted, 1040x684 at 2x:** 361 fps Level 1, 317 both floors, 289 close-up, 196
  the stacked pair. Brief 15 measured 217 to 281. Merging the parts made it faster with more in it.
- **A loss: the software renderer.** 12 fps (`22-sw-fps.mjs`, round 6's build), against 21 to 22 after brief 15.
  On a slow machine the scene now also drops furniture shadows and uses a 1024 shadow map; that got 2 fps back when
  I added it and later geometry spent them. The e2e self-test (`e2e/selftest.mjs`, all ten cases) passes on it,
  run on round 6's build; round 7 changed three colours, the contact-shading numbers and the draft pin after that.

## Files

All scene work is in `src/scene/`: `build.ts`, `FloorModel.tsx`, `Scene.tsx`, `Pins.tsx`, `Notes.tsx`,
`materials.ts`, `motion.ts` changed; `parts.ts`, `furniture.ts`, `Ground.tsx`, `scene.css` new. Outside it:
`docs/feature-map.md` (how to run the fixed set) and the scripts here: `22-shots.mjs` (real site),
`22-local.mjs` (local preview), `22-film.mjs`, `22-sw-fps.mjs`.

I did not touch `data/office.ts`. Astra asked twice for the floors to sit further apart in the both-floors view.
That is `FLOOR_GAP` (5.2), outside this lane. Worth trying 6.

## What a human should know

- **Sample data, and the one time it went wrong.** Rounds 1 to 6 loaded the sample office and removed it in the
  same hold, in the script, only when its own load had succeeded. In round 7 the load worked (25 requests,
  FAC-1328 to FAC-1352) but Jira's search did not return them for over four minutes. My script waited on the list,
  timed out, counted the load as not done and so did not remove them. They sat on the demo site for about six
  minutes, 25 seconds of that with the lock released. I took the lock again, counted them
  (`22-census-round7-stuck.json`: 291 requests, 25 labelled, all "Sample:"), shot round 7 on them, removed them with
  `drive.mjs sample:remove` and counted again. `22-census-after.json`: **266 FAC requests, none labelled
  `office-map-sample`**, the count before this brief. The script now reads the load off the sample panel's own
  count. `22-round7/first-try-load-timed-out.jpg` is the page at the timeout.
- **Holds.** Seven deploy holds of 3 to 6 minutes, one for the first census and one of under 2 minutes for the
  clean-up. None reached 10.
- **The picture changed under me.** Other lanes merged into this worktree mid-run (the room builder, the floor
  plan upload, the sample as requests). Round 3 loaded 15 sample requests where the other rounds loaded 25, so its
  Level 1 has one pin. I did not re-shoot it.
- **"Not eligible for Runs on Atlassian"** appears in the deploy output from 14.1.0 on. I did not touch the
  manifest; it came with another lane's merge. Someone should run `forge eligibility`.
- The old-against-new shots and the light taste sheet are from the local preview, on the invented sample office.
  They are design evidence, not proof of the real site.
- My dev server was killed twice by something outside this lane, so the local scripts now run their own.
