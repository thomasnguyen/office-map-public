# 23-readme-partysim: report

Writing only. No deploy, no site access, no git. Model: PartySim's `README.md` and `FOR-REVIEWERS.md`
(`../../hauntplan-kiro/`). Counted on 2026-12-04 about 14:40 UTC, after brief 21 merged and was
synced into this lane. Briefs 19 and 22 are still running.

## What changed

- **README.md** rebuilt in PartySim's order: centered banner (the app icon for now), two badge rows, bold one-line
  pitch, one paragraph, "Built on Forge for Codegeist 2026, Business Teams", one line on how it was built, the
  FOR-REVIEWERS link, the link row (Install, Video, Devpost marked DRAFT; Sales sheet linked), hero image, **Try it in a
  minute**, **Why Office Map exists** (six numbered research facts, then "What Office Map does with this"),
  **Features** (two-column table, then sections 1 to 7 with images), **How it was built** (counts table, how a change
  gets proven, The crew, What fell short), **What's next**, **Run it locally**, **Project map**, **License** (DRAFT).
- Kept from brief 18: the pitch line, the buyer, every research source, the platform comparison (now fact 6), the
  "Demand is the open question" paragraph word for word, planned pricing (moved to What's next), the Rovo action table,
  What fell short.
- **FOR-REVIEWERS.md**, new, in PartySim's shape: the strongest facts, five minutes in the repo, thirty seconds in the
  app, what's sample and what's real, check the numbers (commands), limits.
- Badges: shields.io `for-the-badge`, label colour `#172b4d` (the icon's navy), values `#0e9f9f` (the icon's teal),
  `#7aa7f5` (the icon's lower floor) and `#24406b` for the stack row. All 12 URLs fetched with status 200, and the 8 that
  ask for a logo render one. No CI badge: there is no CI.
- Placeholders as HTML comments: the banner and the hero (replace after brief 22), section 7 "Your own office" (after
  brief 19), the counts table (recount after 19 and 22), and two limits in FOR-REVIEWERS (19 and 22).
- Corrected an overclaim in the old README: "two reviewers, one from Anthropic and one from OpenAI, review every lane".
  The briefs record two-family rounds on 5 briefs only; speed mode then used one Opus reviewer, and 5 merged briefs
  record no review. The new copy says so, in How it was built and in What fell short.
- Updated "81 tests" to 90 (brief 21's gate run, the last merged lane).

## Count → source

Commands run from the lane root unless marked. `log.jsonl` is `factory/state/log.jsonl` in the main repo (gitignored).

| Count (where) | Value | Source and command |
|---|---|---|
| Briefs (R intro, R table, F) | 24 | `ls factory/briefs/*.md \| wc -l` |
| Roadmap done (R table, F) | 20 | `grep -c '\| done \|' factory/roadmap.md` (00-accounts, 02-browser-session are owner rows) |
| Lanes merged by the factory (R table) | 18 | `grep -c '"kind":"merged"' factory/state/log.jsonl` (main repo) |
| Running / queued (R table) | 3 (19, 22, 23) / 1 (20) | `factory/roadmap.md` |
| Models (R table) | 5 | `factory/lib.mjs` `MODELS`: claude-opus-5-5, claude-sonnet-5-5, claude-fable-5-2, claude-haiku-5-5, gpt-6-astra |
| Two-family review rounds (R table, R fell short, F) | 8 on 5 briefs | `grep -h -E '^(### )?Review round' factory/briefs/*.md \| wc -l`: 01 ×3, 03, 04, 05 ×2, 06 |
| Split votes settled by Fable (R table) | 4 | 01 round 3, 03, 04, 05 round 2 (opus PASS, astra FAIL each); the review notes in those briefs |
| Speed-mode merges (R fell short, F) | 8 | `grep -l 'Merged in speed mode' factory/briefs/*.md`: 06, 07, 08, 09, 10, 11, 12, 15 |
| Merged briefs with no review recorded (R, F) | 5 | 13, 14, 16, 17, 18: no "opus", "astra" or "review" in the brief |
| Speed mode is the owner's call, one Opus reviewer (R crew) | | `factory/playbooks/overnight.md`, "Speed mode (owner's call, 2026-12-04)" |
| Gate checks, blocking (R table, F) | 10, 8 | `factory/checks.json`: "upgrade demo install" and "copy lint" are `blocking: false` |
| Unit tests (R table, F) | 90 pass, 0 fail | `factory/state/runs/2026-12-04T14-03-17-21-sample-as-requests/checks.json` (main repo), "unit tests" tail; `app/proof/21-REPORT.md` |
| Browser scripts (R table, F) | 13 | `ls app/e2e \| wc -l` |
| Proof reports (R table, F) | 19 | `ls app/proof \| grep -c REPORT` (includes this one) |
| Proof screenshots (R table, F) | 217 | `find app/proof -name '*.png' \| wc -l` |
| Astra critiques (R crew, F) | 15 | `ls app/proof/*critique* \| wc -l` (4 from brief 11, 11 from brief 15) |
| Scene at 7 out of 10 (R fell short, F) | 7/10 | `factory/briefs/11-design-pass.md`, `15-scene-polish.md`: "Merged in speed mode at Astra 7/10" |
| 266 real requests unchanged (R, F) | 266, 0 missing, 0 extra | `app/proof/05-census.log`, `06-REPORT.md`, `14-census.log`, `21-REPORT.md` |
| Safety rules broken on purpose (R, F) | 15 (7 + 8) | `app/proof/05-REPORT.md`, `06-REPORT.md` |
| 120 fps (R) | 120 | `app/proof/REPORT.md` (brief 01) |
| 25 sample requests, 11 to Done (R) | 25, 11 | `app/proof/21-REPORT.md` ("Added 25 sample requests to FAC. 11 moved to a Done status") |
| Add me to FAC-1125, participant checked (R image, F) | | `app/proof/21-REPORT.md`, `21-portal-addme.png` |
| Rovo's three repeat problems: 8 (6 + 2), 4, 3 (R) | | `app/proof/08-REPORT.md` |
| Ten Rovo actions (F) | 10 | the action table in README (9 rows, one row holds two) and `app/manifest.yml` |
| Research facts, platform prices, 5 to 227 installs (R Why, What's next) | | Unchanged from brief 18's README; sources in `app/proof/17-REPORT.md` and `18-REPORT.md` |
| Stack versions in badges | React 19, three.js r187, R3F 9, TypeScript 7, Vite 8, Forge API 8 | `app/package.json` |
| Node 24 (R run) | 24 | `factory/playbooks/overnight.md`: "The gate runs Node 24" |

R = README.md, F = FOR-REVIEWERS.md.

## Checks

- `node factory/copy-lint.mjs README.md FOR-REVIEWERS.md`: clean.
- Every image path in both files exists in the lane.

## Unknowns and notes for the lead

- **Install, Video, Devpost links and the license** are DRAFT. The Codegeist badge links to `codegeist.devpost.com`,
  the hackathon's site, not to an entry.
- **The help center shows "To Do"** on the sample request in `21-portal-addme.png` ("To Do · Level 1 · Kitchen"),
  not a JSM status name like Waiting for support. That's app copy, not README copy, but it's in a README image and the
  honesty rules cover status names. Worth a look.
- **On Node 26**, a local `npm test` in the main repo had two `ERR_MODULE_NOT_FOUND` failures (`guide.test.mjs`,
  `src/index.js loads...`). The gate runs Node 24 and passed, so the README quotes the gate. I didn't dig further.
- Review tabs in Paseo weren't counted: archived tabs can't be listed reliably, so the review counts come from what the
  briefs record.
- After briefs 19 and 22 merge: recount with the commands above, fill section 7, swap the banner and hero, update the
  7/10 limit.
