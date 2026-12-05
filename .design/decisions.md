
## 2026-12-05 · agent-land
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** The moment the Office Map agent places a request on the 3D office: each sheet is six frames of the same 1.2 seconds, read left to right, top to bottom (light comes down, pin falls through it, lands, floor ripple, label 'Placed by Office Map agent'). Which landing reads best in a muted 2-second look, feels like a calm product at home in Jira, and is still the beat people remember? A: the agent's violet (its chat panel's colour), a soft column of light narrowing to the spot, two fine rings. B: the request's own kind colour (teal for plumbing), a slim straight beam, one ring over a wash on the floor. C: a draughtsman's plumb line in the app's blue with a survey mark (ring and four ticks) on the floor.
- **Why:** C is the only landing that looks like it was drawn for a floor plan rather than borrowed from a generic AI glow, and it is also the one you can actually see.
- **Sheet:** .design/sheets/agent-land/sheet.html
- **Applied (brief 44):** the pick, with all four of the critic's fixes: a thicker line ending in a bob, the survey mark half as big again, drawn over walls, and the room's own label stepping aside under the agent's label. The label's mark stays the agent's violet (the chat panel's colour); the line and the mark are the app's blue, the same as the pin placed by hand. Proof: `app/proof/44-REPORT.md`.
- **Round 2 (Fable review, brief 44):** the look stands. Fixed: the pipe's count and tags no longer flash at the glass turn, and a floor joining the pair comes in as glass. Polish: the camera frames the spot, the mark is half as big again, the line stays 1.3 s, the agent's views look in from the two-floor view's side so the turns are short.
## 2026-12-05 · help-center
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** The help center panel inside JSM's raise-request form (~1000px iframe), Kitchen picked: which layout of map, picked spot and room note should ship? A is the current panel.
- **Why:** Ship B: it is the only layout where the room note belongs to the picked spot instead of sitting beside it, then borrow C's bolder spot label.
- **Sheet:** .design/sheets/help-center/sheet.html
- **Applied:** B in source (map, room note and foot in one frame), plus C's footer (room name leads, Clear beside it, hint on a second line) and provenance moved up under the note body.
- **Skipped:** tinting the picked room's outline green (DESIGN.md: the selected room is a blue line; green means a room with a note). Filling the pane with new content (last fix date, "Add to this note"): would add claims or features that are not built.
- **After:** .design/trial/after/portal-{1440,1000,720,390,nospot}.png

## 2026-12-05 · queue-panels
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** The JSM queue page panels around the 3D office (Forge iframe, 1440 window): which treatment of the top bands, request list and floating map controls should ship? A is the current page. The map is the hero; panels stay quiet like Jira's own UI.
- **Why:** B ships: it gives the map the most room and makes the queue look busy; borrow C's step connectors and dividers, and fix the clipped timestamp.
- **Sheet:** .design/sheets/queue-panels/sheet.html

## 2026-12-05 · guide
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** The Confluence guide macro for Office Map (a live office guide on a Confluence page, about 1200 wide). Each image shows two states side by side: left, every room; right, the Kitchen picked on the map. Which reads best in a 2-second look, feels at home on a Confluence page (calm, Jira-like, white card model on a drafting mat), and makes the map plus Known issues the thing a viewer remembers? A: current. B: the map as the one framed object with its caption joined, JSM lozenges and count chips. C: a lobby directory: wider map, Known issues as a ruled side rail, section heads over rules, rooms as an indexed directory.
- **Why:** B wins because the click on the map visibly lands in a matching blue Known issues card; take C's directory, and do not ship C until its right-edge clipping is fixed.
- **Sheet:** .design/sheets/guide/sheet.html
- **Applied (guide lane):** the pick, in `ui/guide.css` and `ui/Guide.tsx`. Taken from the critic: a picked room lists one row per open request with its kind icon and JSM status lozenge; the open-request counts wear the map's own badge colours; C's dotted-leader directory for "Where things are", read level by level. Skipped: a "Raise a request for Kitchen" button (the guide has no such action, so it would be an unbuilt claim), and cutting the "no room note yet" line (it is the honest state, now one short line with the hedge). The rows' hover was dropped: they are not clickable. After shots: `.design/variants/guide/after/`.

## 2026-12-05 · builder
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** Redesign of the room builder 'Set up your office' and its floor-plan upload (Office Map, a Forge app inside Jira Service Management). Each image tiles four states at 1040x684: empty footprint, rooms drawn with one picked, upload dialog, traced draft. 'Now' is the shipped look. Pick the variant that best carries DESIGN.md (white card model on a drafting mat, calm, at home in Jira, the 2D plan and 3D preview reading as one object) with nothing clipped, crowded or illegible in any of the four states.
- **Why:** C is the only variant where the 2D plan and 3D model share one mat. Ship it with the plan back at full size and the mat a notch quieter; A is the fallback if the full-bleed blue feels un-Jira.
- **Sheet:** .design/sheets/builder/sheet.html
- **Applied:** C in `builder/builder.css`, with the fixes: side panels and gutters trimmed at 1040 so the plan is back to about 500 px, the traced note on one line, the mat a step quieter (`#e6ecf5`), and B's status tag stolen for unsaved work (white, amber ink). Skipped: the fade where the room list meets the panel edge (bottom padding instead; no gradients). Markup: the preview heading moved under the model. Shots: `.design/variants/builder/{before,after-1040,after}/`; states shot with `.design/variants/builder/shoot.mjs` (local-shot.mjs cannot open the builder).

## 2026-12-05 · agent-overlays
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** Office Map inside Jira Service Management: the HTML overlays on the 3D office (room name tags with open-request counts, the floor tag, top of each image) and the 'Ask Office Map' agent chat panel (bottom of each image, panel on the right). A is today. Which variant makes the labels most legible and at home on the white card model, and the chat panel the most credible agent inside Jira, without toy-like or generic chrome?
- **Why:** B's square count-capped plates are the only labels that look like Jira and hold an edge on the white model; borrow C's chat panel and it ships.
- **Sheet:** .design/sheets/agent-overlays/sheet.html
- **Applied:** B's map lettering (scene.css) with C's chat (agent.css), chips squared to 4px as the critic asked. "Level 1" is one solid navy plate (double outline dropped).
- **Skipped fix:** a grey end cap on rooms with no open requests. An empty cap reads as a count with nothing in it; a tag without a tab is the quiet state.
- **By eye:** the "On the map" button is the agent's lilac with a hairline, not C's solid purple: a four-room tour wraps to four lines and a solid block shouted. The composer, close button, launcher and panel surface stay as the queue page sets them (ui/queue-page.css), so the chat rules are doubled (.ag-panel.ag-panel) to hold over its `.body .ag-*`.
- **Not shot:** the confirm card's whole height, the brief card, the agent's note in the room panel and "Placed by Office Map agent" (needs the real site's agent beat). Styled from the markup.
