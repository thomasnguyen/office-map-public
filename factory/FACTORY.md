# The Office Map factory

Agents build Office Map overnight, one brief at a time. Every agent reads this file first.

## What we're building
Office Map: an Atlassian Forge app for Jira Service Management facilities teams, plus a Confluence macro and a Rovo agent. It puts facilities requests on a 3D model of the office, flags repeat problems by place, and keeps what fixed a room as a room note that the next reporter sees. Codegeist 2026, Business Teams category, going for the Rovo bonus. Deadline Dec 22, 2026, 12:00 PST.

- The prototype that defines the look and the behaviour: `../office-map-poc/` (read its `PRODUCT.md`, `DESIGN.md`, `src/`). Port from it; don't reinvent it.
- Platform facts, checked against Atlassian docs: `../research_notes/Facilities tickets on 3D floor plans/platform_fact_check.md`.
- The Forge app lives in `app/`. Never edit `factory/` (the roadmap, briefs and scripts are the lead's).

## Who does what
| Role | Model | When |
|---|---|---|
| Lead | Claude Opus 5.5 | Writes briefs by day, builds `hard` and `docs` briefs, reviews every lane |
| Builder | Claude Sonnet 5.5 | Every other brief |
| Design builder | Claude Fable 5.2 | Briefs tagged `ui`. Follow `.claude/skills/design-lead/SKILL.md` and `.claude/skills/eye-candy/SKILL.md` (variants with `designer.mjs`, the pick with `taste-sheet.mjs`, Fable only), and read `../../hauntplan-kiro/.kiro/skills/impeccable/reference/craft-floor.md` before touching UI |
| Second reviewer | Astra (gpt-6-astra, OpenAI) | Every lane, independently of Opus. Also builds when Claude is over its usage limit |
| Tie-break | Claude Fable 5.2 | When the two reviewers split |
| Scout | Claude Haiku 5.5 | Lookups and the digest email |

## Rules for builders
1. One brief, one lane, one branch. Stay inside the worktree you're given.
2. Make every "Done when" line true and provable: a passing check, a test, or a screenshot. Reviewers fail anything unproven.
3. Run `forge lint` and the app's typecheck and build before you finish. Deploy to the `development` environment only. Never `forge deploy -e production`, never publish to the Marketplace, never make the repo public.
4. Never print, store or commit secrets. Credentials live in the Forge CLI's keychain login, nowhere else.
5. If something needs a human (a login, a click in a browser, a paid setting), stop, say exactly what in your report, and leave the code ready for it.
6. Don't run git yourself: the factory commits your work when you finish. Don't touch `factory/`.
7. Write proof the reviewers can check: screenshots in `app/proof/`, and a short `app/proof/REPORT.md` for anything measured (URLs, numbers, what's still unknown).

## Honesty rules (reviewers fail these)
- Use JSM's real status names: Waiting for support, In progress, Resolved.
- "Request participants", never votes or +1.
- Insight copy is hedged ("may be one problem", "worth checking"). Never claim a cause.
- Never claim a feature that isn't built. Sample data is invented and labelled as sample.
- The look: calm, professional, at home in Jira. No sticky notes, no dark neon "digital twin", nothing toy-like. See the prototype's `DESIGN.md`.

## Writing (README, Devpost, video script)
Write like the owner's earlier entries, not like an AI. Read these before drafting:
- PartySim README: `../../hauntplan-kiro/README.md`
- PartySim Devpost story: `../../hauntplan-kiro/docs/local/devpost/story.md`, and the Devpost rules: `../../hauntplan-kiro/.claude/skills/devpost/SKILL.md`
- PartySim video script: `../../hauntplan-kiro/docs/local/video/script-v4.md`
- OurSpaces README: `../../ourspaces-app/README.md`, and its video script: `../../ourspaces-app/docs/local/demo-video-script.md`

What that voice does: first person, short sentences, concrete things that happened, real measured numbers, the sponsor's product doing a named job in the first two lines, one honest loss next to the wins. It never uses: "seamless", "leverage", "empower", "revolutionize", "game-changer", "unlock", "delve", "robust", "cutting-edge", "in today's fast-paced world", "it's not just X, it's Y". `factory/copy-lint.mjs` flags these.
