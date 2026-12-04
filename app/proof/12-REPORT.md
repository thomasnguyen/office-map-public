# 12-readme-devpost: report

Two drafts: `README.md` (replaced the two-line stub) and `docs/devpost/story.md` (new). No app code, no deploy, no real-site shots, no env lock.

## Done when
- `node factory/copy-lint.mjs README.md docs/devpost/story.md` → `copy-lint: clean`. The default run (`node factory/copy-lint.mjs`) is clean too.
- Every number and feature is traced below. Anything not proven is marked `DRAFT:`.

## Where each number comes from
| Number in the drafts | Source |
|---|---|
| 120 fps, MacBook Pro, inside Jira | `app/proof/REPORT.md` (brief 01) |
| 25 sample requests, 11 moved to Done | `app/proof/05-REPORT.md`, `app/proof/14-REPORT.md` |
| 266 FAC requests, 0 missing, 0 extra, 0 labelled | `app/proof/05-census.log`, `06-REPORT.md` (census after), `14-census.log` |
| 81 tests | `app/proof/09-checks.log` (`ℹ tests 81`, `ℹ pass 81`). In this lane `npm test` shows 77/80 only because `app/node_modules` is missing (`@forge/resolver`, `playwright` not found). |
| 7 + 8 = 15 rules broken on purpose, each caught | `05-REPORT.md` mutation table (7), `06-REPORT.md` mutation table (8) |
| 10 actions, 6 read / 4 write | `app/manifest.yml` actions; `08-REPORT.md` |
| 3 repeat problems; L2 Bathrooms 8 (6 + 2), Harbour 4, Kitchen 3; FAC-521 answer | `08-REPORT.md`, `08-judge-path-rovo/rovo-answers.json` (sample data, said so in both drafts) |
| 3+ of one kind in one room in 90 days | `REPEAT_MIN = 3`, `WINDOW_DAYS = 90` in `app/static/office-map/src/insights.ts` |
| 90 s wait for the help center panel | `14-REPORT.md` |
| Add me 404, then the Request participants fallback | `08-REPORT.md` |
| Resolver import bug on the first real run | `05-REPORT.md` |

## Features named, and where they're proven
- Queue page, floor tabs, pins, status names: `REPORT.md`, `04-REPORT.md`, `14-drive/queue-*.png`.
- Place on map, issue property, `officeMapRoom` JQL: `04-REPORT.md`, `06-REPORT.md` (JQL found FAC-324).
- Both floors, glass, pipe joining stacked bathrooms: in code (`store.ts` `activateInsight`, `Scene.tsx` `XrayPipe`); opened from the chat's insight list (`ui/AgentChat.tsx`). Not separately shot on the real site; the drafts describe it as clicking the hint.
- Sample office load and remove: `05-REPORT.md`, `14-drive/sample-*.png`.
- Help center map, Add me, hedged line: `06-REPORT.md`. Refused path proven by unit tests and a local preview only; both drafts say so.
- Room notes: `07-REPORT.md`, `07-notes-run/`.
- Rovo agent and chat panel: `08-REPORT.md`.
- Confluence macro: `10-REPORT.md`.
- No outside calls: `app/manifest.yml` has no `external` permissions.

## Marked DRAFT (not proven, or the owner's call)
- Rovo in Automation (09): needs the owner's Connect click.
- Install, video and Devpost links; license.
- The owner's own inspiration moment (I didn't invent one).
- A "your own floor plan" next step (not built in the Forge app; the office is fixed in `data/office.ts`).

## Left out on purpose
- Market numbers from `research_notes/`: they're outside this repo, and the precise ones are vendor claims. The only outside quote is FMI Works, labelled as a vendor, with no number.
- Old screenshots. Four placeholders, each `<!-- TODO swap after 11/15 -->`: `docs/img/queue.png`, `both-floors.png`, `help-center.png`, `rovo.png`.

## What a human must still do
1. Write the Inspiration paragraph (a real moment), and fill in the links and license.
2. After 11 and 15 land, take the four shots and swap the placeholders. For Devpost, images need hosted URLs.
3. If the Automation flow gets connected and runs, drop its `DRAFT:` and add the proof.
4. Re-check the 81 test count and the 120 fps number after 11 and 15 merge; both may change.
