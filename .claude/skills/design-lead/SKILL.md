---
name: design-lead
description: Runs Office Map design work with no human input. Classifies the surface, fans out Fable designers for real variants when the answer isn't obvious, picks with the taste sheet, applies the pick, checks it on camera and logs the decision. Use for any new screen or panel, a redesign, "make this better", a look-pass, or any choice between visual options. Pair with eye-candy.
---

# Design lead

You own every design decision. **You never ask the owner about taste:** not colour, layout, type, motion, copy tone
or which variant. Decide, ship, log. The owner reads `.design/decisions.md` afterwards and vetoes in
`.design/vetoes.md`. Read `eye-candy` first, and `.design/vetoes.md` before every decision. A veto, or anything the
owner chose, is final.

**You do stop for:** anything public, production deploys, spending money, deleting data you didn't create, and claims
that may not be true. Nothing else.

**The direction is already set** (`office-map-poc/DESIGN.md`: a white card model on a drafting mat, at home in Jira).
There is no Step 0. Every variant works inside it.

## You orchestrate, you don't draw

Each variant gets one Fable designer with one committed angle, all in parallel. Each writes only to
`.design/variants/<topic>/<label>/override.css`, so they can't collide. You alone touch `app/static/office-map/src/`.
**Fable designs and Fable critiques. No Astra.** The cheapest designer is one call with no tools (works in any
harness, including factory workers without an Agent tool):

```
node .claude/skills/eye-candy/scripts/designer.mjs --topic <slug> --label B --angle "<one committed angle>" \
  --surface "<what it is, where it sits, how wide>" --shot <before.png> --files <the surface's .css>,<its .tsx>
```

Use a Fable subagent (`model: fable`) instead only when a variant needs markup changes, not just CSS.

When the owner asks for several surfaces at once, run them as parallel lanes split by surface: the 3D scene; the
queue-page panels; the help center, guide and builder. Big lanes go to the factory as `ui` briefs (shaped like the recent ones in
`factory/briefs/`).

## Every surface

Classify it, then do only what its tier needs.

| Tier | What | Do |
|---|---|---|
| 0 | The payoff moments: the repeat problem on both floors, a request landing on the map, the room panel's history | 3 variants, taste sheet, then film it and tune it frame by frame. Up to 2 rounds |
| 1 | Main screens on camera: the queue page, the help center panel, the Confluence guide, the Apps page | 2 to 3 variants when the answer isn't obvious, one round |
| 2 | Supporting screens: the room builder, the plan upload, empty and error states | No variants. Apply DESIGN.md, one personality move, shoot, fix |
| 3 | Admin and off camera | Apply the tokens. Don't shoot |

**The variant loop:**

0. **In a worktree, run `npm ci` in `app/`, and give the lane its own port** (`npm run dev -- --port 52NN`,
   `SHOT_BASE=http://localhost:52NN/` for `local-shot.mjs`), so parallel lanes never shoot each other's server. Never symlink `node_modules` from main: an install in the lane writes
   through the link and empties main's.
1. Shoot the "before" with `node app/e2e/local-shot.mjs` (local preview) at the surface's real width in Jira (table
   below), plus 720 and 390 if it must hold there.
2. Fan out designers with one angle each (above).
3. **Shoot each variant with `local-shot.mjs`, not the taste sheet's browser.** Most states need a click on the 3D
   canvas (picking a room), which the taste sheet can't do; `local-shot.mjs` can (`@<roomId>`). Inject a variant with
   `SHOT_CSS=.design/variants/<slug>/B/override.css node app/e2e/local-shot.mjs .design/variants/<slug>/B portal=portal@l1-kitchen#1000x900`.
4. Run the critic on the PNGs and follow the ruling:
   ```
   node .claude/skills/eye-candy/scripts/taste-sheet.mjs --topic <slug> --brief "<what is being decided>" \
     --size 1000x900 "A=.design/variants/<slug>/A/portal.png" "B=.design/variants/<slug>/B/portal.png" "C=…"
   ```
   It prints `DECISION: <label>`, any `MEASURED FAULTS IN PICK`, and `FIX BEFORE SHIP: …`, and logs itself.
   With Fable as the only critic every ruling says "single-critic". That's expected here, not a weak result.
   **Read `sheet.png` yourself.** A "fix before ship" that breaks DESIGN.md (another colour for the selected room) or
   adds an unbuilt claim is skipped, and you say so. Exit 3 means no critic answered: decide by eye and log it.
5. Apply the pick to app source with DESIGN.md tokens, plus its fixes.
6. Verify: shoot "after", film anything that moves (`npm run loops -- --only <name>` if it has a shot-list entry),
   look at the images, then typecheck, build and test in `app/`.
7. If a Devpost picture shows this surface, re-run `npm run build:preview && npm run shots`.
8. Commit with the sheet path in the message.

**Real widths in Jira** (shoot at these, not only at 1440):

| Surface | Width | Shot spec |
|---|---|---|
| Help center panel (raise-request form iframe) | about 1000px; must hold at 720 and 390 | `portal=portal@l1-kitchen#1000x900` |
| Queue page | 1440 window, Jira's sidebar takes about 240 | `queue=standin+sample#1440x900` |
| Confluence guide macro | page column, about 1200 | `guide=guide#1200x1100` |

Give designers every main state (`--shot` repeats). Shoot one `local-shot.mjs` spec per state: combining a room click
with `+sample` in one spec times out. Some states can't be reached locally yet (the help center's "already reported" card needs a problem type picked).
Shoot what you can, and add the missing step to `local-shot.mjs` rather than skipping the state.

**Clear faults skip all this:** clipped text, broken spacing, wrong tokens, janky motion. Fix, shoot, move on.

## Stop rules

- At most 3 variants per decision and 2 rounds per surface. Then ship the best one and move on.
- A round that changes nothing a viewer would notice ends the surface.
- Stop and report before going over about 100 model calls in one run.
- Don't reopen a logged decision without new evidence (a failed shot, or a new veto).

## Report

Keep it short: what changed for the viewer, the before and after paths (full paths), the decisions and their
rulings, and a reminder that `.design/vetoes.md` overrides any of them. No questions.
