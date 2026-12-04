# 18-sales-pitch: Pitch it the way we'd sell it to a company

The owner wants the pitch to be a sales pitch: imagine selling Office Map to companies. Rewrite the top of `README.md`, the opening and "What it does" of `docs/devpost/story.md`, and beats 1, 2 and 11 of `docs/video/script.md` as a pitch to a buyer, and add a one-page sales sheet at `docs/pitch/one-pager.md`. Source: `../research_notes/Facilities tickets on 3D floor plans/buyer_market_pitch.md` (buyer, willingness to pay, one-line pitch patterns, pricing norms), plus the other notes there and `app/proof/*-REPORT.md` for proof points.

The pitch, in order:
1. **Who it's for**, named: the office manager or workplace team at a 50 to 2,000-person company that already runs facilities requests in Jira Service Management. The JSM admin installs it.
2. **The problem in their words**: requests that don't say where, follow-ups and walks to find the spot, the same room breaking again and nobody seeing it.
3. **What they get on day one**, as outcomes they can see: every request on a 3D map of their office in the queue they already use; employees click the spot in the help center, and see when it's already reported ("Add me" instead of a duplicate); repeat problems by room; a room note so the next person sees what fixed it; Rovo answers "what keeps breaking?"; a Confluence page for the whole office.
4. **Why not a separate facilities platform**: no new system, no CAD files, no per-seat platform licences, nothing to migrate; it works on the JSM data they already have. Cite the competitor research for what the alternatives require.
5. **Proof**: only measured facts (120 fps in the queue page; the sample office loads 25 labelled requests and removes exactly those; tested on a real JSM site). No ROI numbers, no minutes saved, no customer quotes: we have none.
6. **Try it**: install, click "Load sample office", see it in a minute.
7. **Pricing**: if you include it, mark it clearly as planned (for example "Planned: priced per JSM agent, so a 3-person facilities team pays for 3 seats, not the whole company"), sourced from the research's pricing norms. Never present it as live.

Rules: lead with the buyer and the outcome, not the builder. One-line pitch first. Short sentences, the owner's voice (FACTORY.md). No hype words (copy-lint), no unproven size or ROI claims, "request participants" never votes, hedged insight copy. Keep the research-backed "Why" sections and the honest "Demand is the open question" section; trim duplication. Video stays under 3:00 at 150 wpm (`node docs/video/count.mjs`). Copy-lint clean on all four files.

Done when:
- The four files read as a pitch to a buyer, every claim traces to the research or a proof report (table in app/proof/18-REPORT.md), copy-lint is clean, and the video runtime is reported.
