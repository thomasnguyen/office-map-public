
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

## 2026-12-05 · home
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** The first screens a judge sees after installing Office Map in Jira: Apps > Office Map (panel 1, plus the no-space and viewer states and 390 wide in panel 4), the service-space prompt row under the queue page's bar (panel 2), and the public preview's top bar (panel 3). Each image is one board of the same states. Which family reads fastest (what is this, what do I click), looks most at home in Jira yet considered, and gives the white-card model the stage? A: today's. B: an architect's title block: 38px headline, spaces as a ruled schedule with key tiles, the used space outlined in a thin blue line, white prompt and preview strips. C: Jira's space directory done with care: wider column, key avatar tiles, the used space as the one raised card, Create pinned in a footer, soft-blue info prompt, white preview bar with a lozenge tag.
- **Why:** C wins because it is the only one where every state holds together and the primary click is unmistakable; flatten the second card and rescue the map on phones.
- **Sheet:** .design/sheets/home/sheet.html
- **Applied (home lane):** C in `ui/home.css` and `preview/preview.css`, CSS only, no markup or test id touched. Taken from the critic: B's flat ruled row for the spaces Office Map doesn't use, so the used space is the page's only card; a narrower column than C's (440px, not 460: at 408 "Office Map uses this space" wrapped); Create back under the list instead of a pinned footer (the dead gap); the caption back on one line clear of "Level 1"; the used-space line in ink, not link blue; the viewer sentence flows. The prompt's rules stay in queue-page.css (another lane's file), so its new look is `form.space-prompt` overrides at the end of home.css.
- **Skipped, and why:** "the map is a 20px strip at tablet width", "the footer squeezes the map at 390" and "a stray line under the preview bar" were crops of the board the critic was shown, not the page (after shots: `.design/variants/home/after/`).

## 2026-12-05 · app-logo
- **Shipped:** v4, Astra's redesign. The owner chose it.
- **The mark:** a faceted teal pyramid marker hovering over the one amber room on an isometric office floor, on a navy tile.
- **How it was made:**
  - Claude drew v3: a pin on a floor, with a small cut.
  - Fable and Opus reviewed it on their own and scored it 5/10 and 4/10. Both said it read as a stock maps pin, and both asked for a faceted marker, one amber room and matte.
  - Fable wrote the Astra prompt from both reviews, and Astra drew v4.
- **Where it is:**
  - `app/assets/app-icon.svg`: the large drawing, also the 1024px Forge icon.
  - `app/assets/app-icon-small.svg`: 32px and below, and the preview favicon.
  - Glossy siblings sit in `app/assets` but are not used.
  - `AppIcon` picks the small cut at 32px and below.
- **Files:** `.design/variants/app-logo-v3/` (reviews, `astra-prompt.md`) and `.design/variants/app-logo-v4/`.

## 2026-12-05 · map-bar
- **Shipped:** A (single-critic: claude-fable-5-2→A)
- **Deciding:** The bottom control bar of the map in Office Map (floor switch, Show resolved, room-shading key). Each image stacks five 2x crops of ONE variant: queue page Level 1; queue page in the both-floors view of a repeat problem (bar cropped at left, key steps out on purpose); the Confluence guide's switch; the help center's switch; a 390px phone. 'before' is today's bar, which the owner called generic: 'we can do much better'. Pick the variant a hackathon judge would remember that still sits calm and at home in Jira on a white-card-model-on-a-drafting-mat look. Judge the idea and the craft: does the floor switch read as floors, does the shading key explain itself, is the grouping clear, is anything clipped (the phone row matters).
- **Why:** A is the only one that holds on every surface and makes the switch read as floors; give it C's numbered swatches and it is memorable and still calm.
- **Sheet:** .design/sheets/map-bar/sheet.html
- map-bar, applied: A (building-section floor switch: two-plate glyphs, white thumb sliding in a recessed track; same switch in the help center and the guide by CSS) with the sheet's fixes: the key is three small shaded rooms with the count inside (C's idea, softened to the room wash), the guide's switch has no card round it, glyphs 18px, and a narrow map gets a two-row bar that keeps the key (it used to drop it, and 'Show resolved' spilled at 390). One round: clearly better than before. Stylesheet: app/static/office-map/src/ui/map-bar.css.
## 2026-12-05 · pipe-callout
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** The payoff frame of Office Map (Devpost cover, video climax): the HTML annotation over the repeat-problem view, i.e. the count callout '8 plumbing requests, one spot, two floors, last 90 days' and the two floor tags. Which reads like a facilities drawing callout tied to the stack, lands 8 > what > where > when in 2 seconds muted, and stays calm and at home in Jira? Judge only those overlays; the 3D model, list card and bars are the same in all. 'before' is the current app.
- **Why:** C wins: a keynote balloon pinned to the riser is the one frame that says '8, here' in a single glance. Just make the leader actually touch the stack.
- **Sheet:** .design/sheets/pipe-callout/sheet.html

## 2026-12-05 · pipe-stack
- **Shipped:** e32 (single-critic: claude-fable-5-2→e32)
- **Deciding:** Office Map's repeat-problem view (the Devpost cover). The owner said: 'the perspective looks weird, it is not obvious Level 2 is above Level 1': the two rooms read as two boxes side by side on a diagonal. Pass bar: Level 2 is obviously stacked straight above Level 1 within 2 seconds, muted, while the plumbing pins in both rooms stay readable and the picture stays calm. 'flat' is the current view (no vertical cue, camera 43 degrees up). e43, e32 and e24 add four quiet shaft corner lines between the two room frames, with the camera 43, 32 and 24 degrees above the horizon. Judge the 3D staging only; the overlays are the same.
- **Why:** e32 is the only angle where the stack is obvious and the pins still read: flat and e43 stay diagonal boxes, and e24 buys height by burying the pins.
- **Sheet:** .design/sheets/pipe-stack/sheet.html
## 2026-12-05 · round2-help-center
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** Round two of the help center panel inside JSM's raise-request form (about 1000px iframe). Kitchen is picked (it has a room note) and Plumbing is chosen, so an open request may be the same problem. The owner said the room-note column left a big empty area under the note, and the 'already reported, Add me' card should be as good as the note. Which variant makes both earn their space, reads fastest for an employee filling the form, and stays calm and at home in Jira (white card model on a drafting mat)? Now: shipped today. A: note rail with a provenance ledger pinned to its foot; Add me as the note's blue sibling card, request left, choice right. B: map full width, note as a two-column band under it, Add me as a matching band. C: the rail is the picked spot's card (room name and Clear on top, note, ledger), floor tabs on the map, no footer strip; Add me as a soft-blue block with the request as a white ticket row. Only honest content: nothing may claim an unbuilt feature.
- **Why:** C wins: the rail becomes the picked room's own card and the Add me block shows a real ticket, fixing both complaints in the least height.
- **Sheet:** .design/sheets/round2-help-center/sheet.html
- **Applied (round-two lane):** C in `portal/portal.css`, with markup in `PortalRoomNote.tsx` and `PortalPanel.tsx`. On wide screens the footer strip dissolves: the picked room and Clear title the rail, the note follows, a ledger closes it (About, From, Added: the note's own kind and created date), and the floor tabs sit on the mat. The frame is the map's height, so nothing is empty under the note. Add me is a soft-blue block with the request as a white ticket row (key, Sample tag, summary, JSM's status as a lozenge, room); joined turns it the note's green with a check.
- **Critic's checks:** "Added" is the stored note's `createdAt` (in the local preview that is today). The floor tabs sit below the slab's front corner on both levels (same footprint). Explainer and buttons already stack under 820px.
- **By eye:** with a note room picked the frame is 52px shorter than without (no footer strip), so the fields below move up when the note arrives. Kept: the alternative was the empty area back.
- **Shots:** `.design/variants/round2/before/` and `.design/variants/round2/after/` (portal, addme and joined at 1000, 720, 390). `local-shot.mjs` gained `+kind:<category>` and `+addme`.

## 2026-12-05 · round2-guide
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** Round two of the Confluence guide macro for Office Map (page column about 1200 wide), Kitchen picked on the map. The owner said the Known issues card left a big empty area beside the map (see Now). Which variant makes the column beside the map earn its height, reads in a 2-second look, feels at home on a Confluence page (calm, Jira-like, a white card model on a drafting mat) and makes the map plus Known issues the thing a viewer remembers? Now: shipped today. A: the right column is a rail that runs its own length: the picked room's card (numbers, open requests, resolved here before), then the directory with the map's count badges, then New here. B: the same rail with the card docked as the map's side panel, as tall as the map, numbers on a tinted band. C: an architect's schedule, no cards: a full-height hairline, heads over rules, large numerals. Only honest content: every number and row is counted from requests already on the page.
- **Why:** B wins because the card finally behaves like the map's side panel, one object with the room's numbers on top. Give it C's numerals and A's blue outline and it is the frame people remember.
- **Sheet:** .design/sheets/round2-guide/sheet.html
- **Applied (round-two lane):** B in `ui/guide.css` and `ui/Guide.tsx`, with the critic's fixes: the picked panel wears the room's blue line (2px), C's ruled numerals on the band (26px), more air in the band and rows, and "New here?" moved under the left column so both columns end close together. The page is now two columns that each run their own length (`.g-main`, `.g-rail`), so the directory sits right under the panel. New content, all counted from requests and notes already on the page: the room's numbers (Floor, Open, Resolved, Room notes), each open request's key and "raised N ago", "Resolved here before" (up to three), the map's count badges in the directory, and the picked room marked there.
- **Skipped:** closing the last of the panel's foot with more padding. With two open and one resolved request about 90px stay free at the foot of the panel; filler would be the only other way to close it.
- **Local preview:** the guide reads room notes only inside Forge, so the shots say "Room notes 0" while the map's Kitchen label shows the sample note icon. Not checked on the real site in this lane.
- **Shots:** `.design/variants/round2/before/` and `.design/variants/round2/after/` (guide, guide-all, guide-760).

## 2026-12-05 · scene-r3-pipe
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** Office Map's payoff frame: the repeat-problem view (a stacked pair of bathrooms on two floors, the office turned to glass, a riser pipe, a count balloon). A is before. Judge as a senior UI designer: is the stack the hero (about 70% of frame height, balloon fits), are the glass office's wall lines crisp not smeared (B keeps drawn wall-top caps, C uses navy hairlines), do the teal pins stand off the teal floor wash, does the riser read as a pipe with collars, does the lower room sit on the mat. Professional, at home in Jira, eye-catching.
- **Why:** C wins: crisp navy hairlines let the teal stack and its collared pipe own the frame. B's caps are the better idea but smear on screen, and A is outclassed on every point.
- **Sheet:** .design/sheets/scene-r3-pipe/sheet.html

## 2026-12-05 · scene-r3-rest
- **Shipped:** C (single-critic: claude-fable-5-2→C)
- **Deciding:** Office Map's 3D office at rest on the queue page (a white card model on a blue drafting mat, inside Jira). A is before: washed-out white on pale blue, faint shadows, room heat washes (amber, orange, red for open requests) muddy like the birch furniture, pins smaller than labels. B: firmer key shadow, saturated wash, bigger pins with white ring and ground shadow. C: same, firmer still, plus a crisp keyline of the heat colour just inside each heated room's walls and a stronger contact shadow under the base board. Judge as a senior UI designer: depth, clean colour, pins reading first, professional not toy-like.
- **Why:** C wins because the keyline makes heat a clean edge, not a muddy fill, but ration it to 2+ rooms so it does not fight the pins or the selection ring.
- **Sheet:** .design/sheets/scene-r3-rest/sheet.html
## 2026-12-05 · agent-icons
- **Shipped:** Current (single-critic: claude-fable-5-2→Current)
- **Deciding:** Two icon sets for Office Map (a Forge app inside Jira Service Management): request kinds on chat cards and map pins, plus the agent's spark, a tool step, a route stop, a route and a brief. Shown at 16, 20 and 40px, in the chat's 28px kind tile and in a line of text. Current is the app's own set today; Astra is a candidate. Which set reads faster at 16px, is more consistent as a family and sits better next to Atlassian's icon weight (1.5px stroke, round caps)? Also name, per icon, any glyph where the losing set is clearly better, so a mixed set can be assembled: answer that in 'fix before ship' as 'take <icon> from <set>'.
- **Why:** Current is the more consistent family and matches Atlassian's weight; Astra wins three single glyphs (snowflake, armchair, drop) but loses on its ellipsis, jar and mixed fill.
- **Sheet:** .design/sheets/agent-icons/sheet.html

## 2026-12-05 · agent-chat
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** The Office Map agent's chat panel (360px wide, floating over a 3D office map on the Jira Service Management queue page). Each image shows two states: left, an answer to 'What's going on upstairs?' at full length (trace of the actions the agent ran, the answer text, the route of rooms the map is walking through with the current stop lit, a repeat-problem card, request rows with kind icon, JSM status lozenge and room); right, the empty state with starter questions. The owner said of Before: 'we can make it a lot better; make it look good while professional at the same time'. Which variant has the clearest hierarchy (the key number and room land in 2 seconds), a trace that is quiet but legible, a route that reads as a real route matching the map's violet agent language, and request cards that scan fastest, while staying calm, enterprise and at home in Jira? Before: shipped today (cropped to the visible panel). A: ruled rows, route in a lilac box with a vertical line, count disc. B: drawing schedule, 40px lead numeral, horizontal route of bubbles, no tinted boxes, status first. C: grey body with white cards, route card with a solid violet head band. Text content is the agent's and identical in all; nothing may claim an unbuilt feature. Name fixes for the pick, and anything worth stealing from the others.
- **Why:** B is the only one with a point of view and a number that lands; fix its request rows with A's order and light the current stop like C.
- **Sheet:** .design/sheets/agent-chat/sheet.html
- **Applied (chat lane B):** B in `agent/chat.css` with markup in `ui/AgentChat.tsx` and helpers in `agent/present.ts`. Fixes taken: the question keeps its bubble; request rows are kind glyph, key and title, then status lozenge, room (truncated, full name in the title) and age on one line; route labels 12px; the stop the map is on sits on a lilac tab (from C). The opening count becomes a 40px numeral only when the answer opens on one and the sentence is short. Bold words are counts and room names found in the agent's own text; the text is unchanged (test: `app/test/agent-present.test.mjs`). "shows on map" appears only on the two starters whose answers tour, and only when a request has a room.
- **Motion:** thinking state is the agent's tile with a turning spark and one ring; an answer arrives in turn on `--i` (trace steps, answer and numeral, route with its line drawing, heads, rows); the route follows the map's tour (`scene/cueStage`): filled bubble, ticks behind it, the line filling. The map's tour now starts 700ms after the answer lands, so the answer's arrival is not eaten by the camera flight's first frames. Film: `.design/variants/agent-chat/film/after-arrive.webm`, strips beside it.
- **Skipped:** "let the route scroll past 4 stops": a route is at most 4 stops (`MAX_STOPS`).
- **Shots:** `.design/variants/agent-chat/before/` and `after/` (answer, empty at 1440 and 390; every card type as panel crops). `local-shot.mjs` gained `+ask:<text>`, `+el:<testid>`, `SHOT_FILM`, `SHOT_ASK_DELAY`, `SHOT_ASK_WAIT`, `SHOT_REDUCED`.
- **Icons (sheet `.design/sheets/agent-icons/sheet.png`):** the app's own set stays the family. From Astra's set: the plain water drop and the armchair. Thermometer and spray bottle lose their side ticks (fuzz at 16px). Astra's snowflake was not taken: it says cooling only. New in the family: tool step, route, route stop, replay.
## 2026-12-05 · queue-chrome
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** The tour strip and app bar above the Office Map queue page's 3D map, after step 1 was clicked. Owner wants: senior-designer polish, more eye-catching while professional, at home in Jira; map should start as high as possible. A = numbered steps on soft pills with a progress line; at 1040 (Jira's real frame) all step names stay and the helper sentence takes a second row. B = same as A but at 1040 only the steps in play keep their names so the strip stays ONE row. C = stations on one continuous drafting rail, no pills. Pick the one to ship; judge 1040 hardest, then 1440, then the phone.
- **Why:** Ship B: it is the only variant that keeps one clean row and the highest map at Jira's 1040 frame. Borrow C's filled check and continuous rail for more presence.
- **Sheet:** .design/sheets/queue-chrome/sheet.html
- **Applied / skipped (lane C):** B shipped with C's solid blue check and an unbroken line between unnamed stations; names of stations 3-5 show on hover/focus; a name wipes open as its step comes into play. Skipped: cutting the helper to one line (two lines fit the 44px row; the copy is the tour's honest wording), and "clipped text" faults, which are the visually hidden labels. The ghost row behind the list footer is the queue lane's. The kind legend left the app bar for the map bar's key (icons, wide maps only).
## 2026-12-05 · r3-list
- **Shipped:** B (single-critic: claude-fable-5-2→B)
- **Deciding:** Round three of Office Map's request list (left, the 300px column beside the 3D map on the Jira queue page) and the room panel's request cards (right). Shots are 2x crops. The owner asked: more eye-catching while professional, senior-designer quality, calm and Jira-native. The audit said 'before' is a grey wall: every row repeats 'Sample · Waiting for support · 2d ago' and kind icons are hairline. All of A, B, C put the kind on a tinted tile, add the map's own heat count tab before the room name, and make 'No location yet' a dashed slot. A: three lines (summary + age right; key + JSM status as plain words right; room). B: two lines, densest; in the LIST ONLY the default open status ('Waiting for support') is not drawn (still read out to screen readers) and only In progress / Resolved show as lozenges; the room panel shows every status. C: the room leads each row as a white map plate with the heat tab as end cap. Which reads fastest in 2 seconds, ties the list to the map, and is the most polished? Say whether hiding the default status in the list (B) is acceptable for a facilities agent in JSM or whether it must stay visible, and name concrete fixes. (C's room-panel shot missed its click; judge C on the list.)
- **Why:** B wins: dropping the repeated status makes the map's heat tabs the only colour in the list, but it needs the default stated in the header and the rooms aligned in a column.
- **Sheet:** .design/sheets/r3-list/sheet.html

## 2026-12-05 · r3-list-after
- **Shipped:** after (single-critic: claude-fable-5-2→after)
- **Deciding:** Check of the shipped round-three request list for Office Map (2x crops; left 300px list beside the 3D map, right the room panel or a second list state). 'before' is what shipped until today. 'after' is variant B applied with the critic's fixes: the shared status is stated once under the head ('Waiting for support unless marked'), any other status shows a lozenge on its own line, heat tab and room start on one column, key right-aligned. 'states' shows the same list with two requests that arrived live (top, one In progress), a picked row (blue room outline, tile filled like the map pin) and a hovered row. Is 'after' ready to ship as senior-designer work that is eye-catching yet calm and Jira-native? Name any concrete remaining fault (clipping, misalignment, weak hierarchy).
- **Why:** 'after' is a clear upgrade and nearly shippable; fix the wandering key column and the 3-versus-2 Kitchen count first, since both are visible in a 2-second frame.
- **Sheet:** .design/sheets/r3-list-after/sheet.html

## 2026-12-05 · r3-list (applied, lane D)
- **Shipped:** B (single-critic), with its fixes, in `ui/queue-page.css`, `ui/Queue.tsx`, `ui/RoomNotes.tsx`. Two lines per row: summary with the email mark and age at the right; then the map's count tab and the room on one column, Sample and key at the right. Kind icon on a 24px tinted tile. The status most open rows share is said once under the head ("Waiting for support unless marked", `om-queue-status`); any other status keeps its lozenge on a third line. No spot: an empty dashed tab, "No location yet", and a dashed "Place on map" slot. Picked row: the room's blue line, tile filled like the pin. The room panel's cards are the same row and show every status.
- **Motion:** rows stagger in with the tile a beat later; a request that arrives while the list is open (up to 3 at once) drops in under a fading wash and the rows below glide (FLIP); the picked tile settles.
- **Skipped from the second check (`.design/sheets/r3-list-after/sheet.html`):** "grey for 1" on the count tab (the map's tab is amber, DESIGN.md); "Kitchen 3 versus 2" (two different data sets in the shots, the tab and the panel count the same thing); hiding the status in the room panel (it is where Resolve is).
- **Sheets:** `.design/sheets/r3-list/sheet.html`, `.design/sheets/r3-list-after/sheet.html`. Shots and film: `.design/variants/r3-list/before|after|film/`.

## 2026-12-05 · r3-builder (Tier 2, no variants, lane D)
- **Shipped:** on a traced draft each room name stands on a white plate (the map's room tag) over the plan at 35%, so the plan's own lettering no longer ghosts under ours; the 3D preview takes the right column's full height and the column is wider (340, 264 inside Jira). `builder/builder.css`, `builder/Builder.tsx`.
- **By eye:** in a tall column the model fits the width, so mat shows above and below it; the camera is the scene's (another lane).
- **Shots:** `.design/variants/r3-builder/before|after|after-1440/` (local preview: a recorded tracing, no model).
