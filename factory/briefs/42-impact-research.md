# 42-impact-research: Potential impact, with sources

Owner's call, 2026-12-05: Office Map has no customers, so the Devpost leans on potential, backed by research. Never
invent a number. Every figure needs a public source a judge can click, the exact quote, and what it does and doesn't
show. Survey numbers must name the survey, sample and year.

Start from the existing notes (read all): `../research_notes/Facilities
tickets on 3D floor plans/` (location_pain_evidence, jsm_facilities_adoption, competitors_and_marketplace_gap,
buyer_market_pitch). Then search for more, preferring independent surveys and Atlassian's own numbers:
- how often maintenance/facilities requests lack location or detail, and the cost of follow-up (surveys, studies);
- repeat or recurring maintenance: share of work orders that are repeats, cost of reactive vs planned maintenance;
- how many organisations run facilities/workplace requests in Jira Service Management (Atlassian case studies,
  JSM template usage, JSM customer counts, "Facilities" template);
- employee experience of reporting workplace issues (workplace/IWMS vendor surveys are fine if labelled as vendor);
- the price of the alternatives (already partly in the notes) for the "cost avoided" line;
- real people asking for this (community posts, forum threads).

Output `docs/research/impact.md`:
1. **Top 8 facts for Devpost**, ranked by strength: one line each as it would appear in the story, then source link,
   exact quote, type (independent study / survey / vendor / Atlassian / anecdote), and the caveat.
2. A short "what would prove demand" paragraph (what we'd measure with first customers), honest that there are none.
3. Everything else found, by topic.
Copy lint clean. Docs only; no app code.

Done when: impact.md has 8 ranked, sourced facts with quotes and caveats, and nothing unsourced.
