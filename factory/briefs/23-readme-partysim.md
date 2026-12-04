# 23-readme-partysim: The README, built like PartySim's

The owner likes how the PartySim README is put together and wants Office Map's README built the same way: `../../hauntplan-kiro/README.md` (read it whole) and its `FOR-REVIEWERS.md`. Keep the current README's content (the buyer-first pitch from brief 18, the research-backed "Why", "Demand is the open question") and pour it into PartySim's shape:

1. Centered banner image, then badge rows in Office Map's palette (Codegeist 2026 · Business Teams, Built on Forge, Rovo agent, License; then the stack: React, three.js, React Three Fiber, TypeScript, Vite, Forge, Jira Service Management, Confluence). No CI badge unless there is CI.
2. The bold one-line pitch (brief 18's), one paragraph of what it does, "Built for Codegeist 2026, Business Teams", one line on how it was built, a link to `FOR-REVIEWERS.md`, and the link row (Install · Video · Devpost · Sales sheet; mark missing links DRAFT).
3. A hero image: use `docs/img/both-floors.png` for now, with an HTML comment that an animated capture replaces it after brief 22.
4. **Try it in a minute**: numbered, from the current README.
5. **Why Office Map exists**: the research-backed section, tightened.
6. **Features**: a two-column table of the headline features, then numbered sections (1. The queue page, 2. Repeat problems, 3. The help center, 4. Room notes, 5. The Rovo agent, 6. Confluence, 7. Your own office: the room builder, once brief 19 merges; until then a "Next" line), each with one image or a two-image table from `docs/img/` and `app/proof/`.
7. **How it was built**: PartySim's counts table, for the factory: briefs (count `factory/briefs/`), lanes merged (`factory/state/log.jsonl` merged events), review tabs and models used (Claude Opus, Sonnet and Fable; Astra on OpenAI), scripted gate checks per lane (`factory/checks.json`), the real-site judge path, the environment lock, the feature map, each linked to its folder or file. Every number counted from the repo, not estimated. Then a short "The crew" paragraph: who builds, who reviews, how a brief goes from brief to merge.
8. **What's next** (the demand question and the next steps), **Run it locally** (Forge CLI on Node 24, `forge register`/`deploy`/`install`, `npm` scripts, the e2e scripts), **Project map** (the main folders), **License** (DRAFT if not chosen).

Also write `FOR-REVIEWERS.md` in the style of PartySim's: a five-minute map for Codegeist judges (where to look, what's proven where, what's a sample, what's not built).

Rules: the owner's voice (FACTORY.md), copy-lint clean, every number and claim traceable (table in app/proof/23-REPORT.md). Sample data always called sample; proven on the demo site, said plainly. No founder-background framing.

Done when:
- README.md and FOR-REVIEWERS.md follow PartySim's structure with Office Map's content, copy-lint is clean, and every count has a source.
