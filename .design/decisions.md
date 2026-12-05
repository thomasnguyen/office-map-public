
## 2026-12-05 · agent-land
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** The moment the Office Map agent places a request on the 3D office: each sheet is six frames of the same 1.2 seconds, read left to right, top to bottom (light comes down, pin falls through it, lands, floor ripple, label 'Placed by Office Map agent'). Which landing reads best in a muted 2-second look, feels like a calm product at home in Jira, and is still the beat people remember? A: the agent's violet (its chat panel's colour), a soft column of light narrowing to the spot, two fine rings. B: the request's own kind colour (teal for plumbing), a slim straight beam, one ring over a wash on the floor. C: a draughtsman's plumb line in the app's blue with a survey mark (ring and four ticks) on the floor.
- **Why:** C is the only landing that looks like it was drawn for a floor plan rather than borrowed from a generic AI glow, and it is also the one you can actually see.
- **Sheet:** .design/sheets/agent-land/sheet.html
- **Applied (brief 44):** the pick, with all four of the critic's fixes: a thicker line ending in a bob, the survey mark half as big again, drawn over walls, and the room's own label stepping aside under the agent's label. The label's mark stays the agent's violet (the chat panel's colour); the line and the mark are the app's blue, the same as the pin placed by hand. Proof: `app/proof/44-REPORT.md`.
- **Round 2 (Fable review, brief 44):** the look stands. Fixed: the pipe's count and tags no longer flash at the glass turn, and a floor joining the pair comes in as glass. Polish: the camera frames the spot, the mark is half as big again, the line stays 1.3 s, the agent's views look in from the two-floor view's side so the turns are short.

## 2026-12-05 · agent-overlays
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** Office Map inside Jira Service Management: the HTML overlays on the 3D office (room name tags with open-request counts, the floor tag, top of each image) and the 'Ask Office Map' agent chat panel (bottom of each image, panel on the right). A is today. Which variant makes the labels most legible and at home on the white card model, and the chat panel the most credible agent inside Jira, without toy-like or generic chrome?
- **Why:** B's square count-capped plates are the only labels that look like Jira and hold an edge on the white model; borrow C's chat panel and it ships.
- **Sheet:** .design/sheets/agent-overlays/sheet.html
- **Applied:** B's map lettering (scene.css) with C's chat (agent.css), chips squared to 4px as the critic asked. "Level 1" is one solid navy plate (double outline dropped).
- **Skipped fix:** a grey end cap on rooms with no open requests. An empty cap reads as a count with nothing in it; a tag without a tab is the quiet state.
- **By eye:** the "On the map" button is the agent's lilac with a hairline, not C's solid purple: a four-room tour wraps to four lines and a solid block shouted. The composer, close button, launcher and panel surface stay as the queue page sets them (ui/queue-page.css), so the chat rules are doubled (.ag-panel.ag-panel) to hold over its `.body .ag-*`.
- **Not shot:** the confirm card's whole height, the brief card, the agent's note in the room panel and "Placed by Office Map agent" (needs the real site's agent beat). Styled from the markup.
