# 25-panels-clean: The queue page, cleaner everywhere

The owner likes the 3D now and wants everything around it cleaner. Redesign pass on the queue page's UI outside the 3D scene: the app bar and kind key, the request list (rows, status lozenges, Sample tags, Place on map), the room panel and its room notes, the repeat-problems pill and list, the floor bar, "Show resolved" and the room-shading key, the sample-office panel, the Ask Office Map launcher and chat panel, and empty, loading and error states.

"Cleaner" means fewer lines and boxes, one clear hierarchy per panel, consistent spacing and type scale, calm Jira-native colour, nothing clipped or crowded at the app's real width inside Jira (about 1040 px wide, 640 px tall). Use the eye-candy skill (`../../ourspaces-app/.claude/skills/eye-candy/SKILL.md`, including its motion rules for panel transitions), impeccable's craft floor (`../../hauntplan-kiro/.kiro/skills/impeccable/reference/craft-floor.md`) and the prototype's DESIGN.md.

Owns: the queue page's UI components and their CSS, and the shared design tokens (if you change a token, list it in the report; lane 26 uses them). Doesn't touch: `src/scene/` (lane 24), `portal/`, `ui/Guide.tsx` and the room builder (lane 26).

Review is Fable's eye, not Astra: before and after shots of every surface above, side by side, judged with the taste sheet.

Done when:
- Before and after shots of every surface on the local stand-in and on the demo site are in `app/proof/25-REPORT.md`, with the changes listed, and the gate passes.
