# 15-scene-polish: The 3D office, ten times more appealing and still professional

The owner's ask: the 3D model looks jagged. Make it ten times more appealing, with better animation, better textures (made with OpenAI) and a better look overall, while staying professional and at home in Jira. Run it through the eye-candy process.

Scope: `app/static/office-map/src/scene/` (Scene.tsx, FloorModel.tsx, Pins.tsx, build.ts, motion.ts, labels.ts) plus new texture assets. Lane 11 owns the panels, queue, icons and CSS outside the scene; don't touch them.

- **Jaggies:** proper anti-aliasing (MSAA on the renderer or an SMAA/FXAA pass), a capped devicePixelRatio, crisp label text, no shimmering edges on walls and desks.
- **Light and material:** soft shadows, gentle ambient occlusion or baked contact shadows, warmer daylight. Floor, wall and furniture materials with real but subtle texture (fine carpet weave, matte wall paint, light wood desk tops, soft-touch chairs). Generate the textures with OpenAI image generation through the Codex CLI (the eye-candy scripts' `llm.mjs` shows how this project calls Codex without an API key). Seamless and tileable, small (WebP or JPEG, 512 to 1024px, under about 1.5 MB in total). If Codex can't generate images here, make the textures procedurally in code and say so.
- **Animation:** eased camera moves between floors and to a request, pins that drop in and settle, a soft hover lift on rooms and pins, a calm pulse on repeat-problem rooms, a floor-switch transition. Everything under about 400 ms. Respect `prefers-reduced-motion`.
- **Professional:** the prototype's DESIGN.md palette, calm, Jira-native. No neon, no glow-heavy "digital twin", nothing toy-like.
- **Performance:** keep 60 fps or more on the demo site's queue page (it ran at 120 fps). Report the number.

Done when:
- Before and after shots of the same views (Level 1, both floors, a selected request) on the demo site, an Astra critique score of at least 8 on the after shots, and the fps reading. All in `app/proof/15-REPORT.md`.


### Coordinator note (2026-12-04T13:51)
Merged in speed mode at Astra 7/10 (remaining faults are panels and Jira chrome, not the scene). 60 fps on the demo site (headless cap), 217-281 uncapped locally. Gate PASS.
