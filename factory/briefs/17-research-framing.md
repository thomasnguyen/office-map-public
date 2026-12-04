# 17-research-framing: Tell the story from the research, honestly

The owner has no personal office or facilities experience behind this project, and wants Office Map to become a real product. The story is: we researched it, found a real problem we believe we can solve. Rewrite the "why" in `docs/devpost/story.md` (Inspiration and anywhere it asks for a personal moment), `README.md` ("Why"), and the matching voice lines in `docs/video/script.md`, around the research in `../research_notes/Facilities tickets on 3D floor plans/` (location_pain_evidence.md, competitors_and_marketplace_gap.md, jsm_facilities_adoption.md, buyer_market_pitch.md).

- Lead with what the research found, in first person ("I researched…", "I found…"): requests say what broke, not where; repeat problems hide in a list; enterprise platforms (ServiceNow WSD, Planon, Archibus, ServiceChannel) do floor-plan tickets at high cost; no Atlassian Marketplace app puts JSM requests on a floor plan (searched 2026-12-03); Atlassian Community users asked for it. Cite sources in the README and Devpost; the video just says it.
- No invented experience. Never imply the owner works in facilities or saw a leak reported three times. Remove the placeholder that asks for that moment.
- No unsupported size claims: not "huge", no market size as fact, no minutes-lost numbers (the research says those trace to vendors). "Real and common" plus "only solved by expensive separate platforms" is the claim.
- Keep one honest loss about the research itself: demand isn't proven yet, and the next step is talking to facilities managers who run JSM. Put it under a short "What's next" that frames the real-product path.
- Keep the owner's voice (FACTORY.md's writing section); `node factory/copy-lint.mjs` clean on all three files. The video must stay under 3:00 at 150 wpm (`node docs/video/count.mjs`).

Done when:
- The three files carry the research framing, every claim traces to a line in the research notes, copy-lint is clean, and the video's runtime is reported.
