# 22-scene-nine: The 3D office, to a 9

The owner's call: the 3D model still isn't good enough. Brief 15 took it from jagged to a 7/10 from Astra. This brief takes the 3D scene to 9 or 10, by the eye-candy process the owner used on OurSpaces and PartySim.

Read first, in this order:
1. `../../ourspaces-app/.claude/skills/eye-candy/SKILL.md`: the newest version, with the house motion system (easing curves, duration scale, stagger, which moments earn cinematic treatment). It sits on top of impeccable.
2. `../../hauntplan-kiro/.claude/skills/eye-candy/SKILL.md` and its `scripts/` (critique.mjs, taste-sheet.mjs, llm.mjs): the critique loop and the taste sheet.
3. `../../hauntplan-kiro/.kiro/skills/impeccable/reference/craft-floor.md`.
4. The prototype's `DESIGN.md` and `.design/shots/after-fable-2/`, and brief 15's report and critique rounds (`app/proof/15-REPORT.md`, `15-critique-*`): what was tried, and what Astra still marked down.

Scope: the 3D scene in `app/static/office-map/src/scene/` and its assets: the model itself (walls, floors, furniture, materials, light, shadow, depth, scale cues), pins, labels on the map, the both-floors and stacked-pair views, camera and motion. Not the panels, the queue or Jira's chrome.

What "a 9" means here: it looks like a high-end architectural model someone would put on a product homepage. Rich but calm, considered light, real material and depth, furniture with believable detail, pins and labels that read instantly, motion that feels expensive. Still professional and at home in Jira: no neon, no glow-heavy "digital twin", nothing toy-like. Take one bold, specific idea further than 15 did, rather than ten safe tweaks. The eye-candy taste sheet and critique decide.

Rules:
- Critique each round with Astra (`critique.mjs --critic astra`) on the same fixed set of real-site shots: Level 1, Level 2, both floors, the stacked-pair (pipe) view, a selected request, and the help-center map. Score the map frame (crop to the Office Map frame, since Jira's chrome isn't ours) and say so in the report; also keep the full-page shots for reference.
- Keep 60 fps or more on the demo site, and say how it was measured. Keep the textures small (under about 2 MB total).
- Every round's shots, scores and top faults go in the report; stop at 9 or more on two rounds in a row, or report honestly where it stalled and why.

Done when:
- Astra scores the map-frame shots at least 9 on two consecutive rounds, with the shots and scores in `app/proof/22-REPORT.md`, and the queue page, help center and Confluence guide all still render on the demo site.


### Coordinator note (2026-12-04T15:35)
Merged in speed mode without reaching 9: Astra stalled at 6.5-7 over 7 rounds, and its notes reversed between rounds. Blind A/B: Astra 8 new vs 6.5 old; Opus 7 vs 6. 60 fps on the demo site.
