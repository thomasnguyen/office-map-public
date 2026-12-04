# 26-surfaces-clean: Help center, Confluence guide and room builder, cleaner

Same pass as brief 25, on the other surfaces: the help center's "Where is it?" panel (map frame, picked room, kind chips, the duplicate box and Add me, the room note beside it), the Confluence office guide macro, and the room builder with floor-plan upload (toolbar, grid, room list, preview, the traced-draft banner, the faint plan overlay).

"Cleaner": fewer lines and boxes, one clear hierarchy, consistent spacing and type, calm Jira-native colour; the help center must sit naturally inside JSM's own form, and the guide inside a Confluence page. Use the eye-candy skill (`../../ourspaces-app/.claude/skills/eye-candy/SKILL.md`), impeccable's craft floor and the prototype's DESIGN.md.

Owns: `portal/`, `ui/Guide.tsx` and the guide's CSS, the room builder and plan-upload UI and their CSS. Uses lane 25's design tokens without changing them (ask in the report if a token must change). Doesn't touch `src/scene/` (lane 24) or the queue page's panels (lane 25).

Review is Fable's eye: before and after shots, side by side, judged with the taste sheet.

Done when:
- Before and after shots of each surface (local stand-in, and the help center, guide and builder on the demo site) are in `app/proof/26-REPORT.md`, and the gate passes.
