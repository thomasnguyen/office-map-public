# 17-research-framing: report

Writing only. No deploy, no site access, no git. Research notes are in
`../research_notes/Facilities tickets on 3D floor plans/`, short names below:
**LOC** `location_pain_evidence.md`, **COMP** `competitors_and_marketplace_gap.md`, **JSM** `jsm_facilities_adoption.md`,
**BUY** `buyer_market_pitch.md`.

## What changed

- `README.md` "Why" (lines 21–31): rewritten around five research findings, each cited. The DRAFT asking for the owner's
  own moment is gone. New "What's next" (lines 107–109) with the honest loss: demand isn't proven.
- `docs/devpost/story.md` "Inspiration" (lines 15–27): same findings, cited. The DRAFT asking for a leak reported three
  times is gone. "What's next for Office Map" (line 112) opens with the same loss. Feature bullets and image placeholders
  untouched.
- `docs/video/script.md` beat 2: the research, spoken, no citations. Slot times, header, runtime table, sources table and
  cut list updated.

## Claim → research line

| Claim (where) | Research |
|---|---|
| "I don't work in facilities. I researched…" (README 23, Devpost 17) | The brief: the owner has no office or facilities experience. No experience is claimed anywhere |
| Requests say what broke, not where; "The tap is broken" (README 25, Devpost 19, video beat 2) | LOC 15 (FMI Works quote, vendor), LOC 28 (follow-up loop is the best-documented form) |
| University pages ask for building, floor and room; "I read that as a sign people often leave them out" (README 25, Devpost 19) | LOC 20 (Georgetown, Montana GSD, Bates), LOC 26 (the same inference, labelled as inference) |
| No independent study measures the time lost (README 25, Devpost 19) | LOC 5, LOC 102 |
| "Bad actor" analysis of work-order history (README 26, Devpost 21) | LOC 39, LOC 42 (Allied Reliability) |
| About ten broken-toilet-seat work orders over six years, women's restrooms, from memory (README 26, Devpost 21) | LOC 49 (r/maintenance, "by memory, not via tooling") |
| ServiceNow WSD: "report a workplace issue using the floor map" (README 27, Devpost 23) | COMP 53 (Workplace Space Mapping, store id `e1e8…bcb12`), COMP 49 |
| Fulfiller licences, "the priciest seats ServiceNow sells", a CAD file per floor (README 27, Devpost 23) | COMP 57 (Elia, a ServiceNow partner) |
| ServiceChannel: every work order on a map of the location, priced per location (README 27, Devpost 23) | COMP 12, COMP 13 (per-location fee, via Facilio, a competitor) |
| Planon and Archibus: enterprise workplace systems, priced by quote (README 27, Devpost 23) | COMP 20 (Planon pricing not public), COMP 17 and 19 (Archibus is Eptura; Eptura tiers quote-only), COMP 136 |
| Each is a separate platform / "at a high price" / "only separate, expensive platforms solve it" (README 27, 31; Devpost 23, 27; video beat 2) | COMP 8 ("inside a separate platform that is sold on quotes, per seat or per site"), COMP 49 ("The cost is high"), COMP 136, BUY 55 |
| Marketplace searched 2026-12-03 for "floor plan", "office map", "indoor map", "facilities", "3D"…; street maps and desk booking, no app with JSM requests on an indoor floor plan (README 28, Devpost 25, video beat 2) | COMP 3 (date, Marketplace API), COMP 71, COMP 103 |
| A keyword search can miss a brand-new app (README 28) | COMP 108 |
| Atlassian's Facilities template has no floor-plan view (README 28) | COMP 96 |
| Community: "map view of each floor and able to drop a little pin…"; reply "I don't know any solutions on the Atlassian Marketplace" (README 29, Devpost 25) | COMP 98 |
| Community: building plan "without an app", pointed to the Assets schema graph (README 29) | COMP 97, JSM 72 |
| "Real and common" (README 31, Devpost 27) | LOC 5 ("the pain is real"), LOC 26 ("consistent evidence that the problem is common") |
| Demand isn't proven; map and booking apps for JSM have 5 to 227 installs (README 109, Devpost 112) | COMP 104, COMP 136, COMP 145, JSM 83 |
| No figure for how many JSM customers run a facilities project (README 109) | JSM 36, COMP 154, BUY 27 |
| A one-floor office may be fine with a room dropdown (README 109, Devpost 112) | COMP 136, COMP 151, LOC 169 |
| Next step: talk to facilities managers who run JSM (README 109, Devpost 112) | The brief. Supported by JSM 87 (no FM found saying they run on JSM) and BUY 120 (no direct survey) |

## Left out on purpose

- No market size: BUY 32–55 has category sizes that disagree by 2–5x (BUY 3). Not used.
- No minutes-lost numbers: the 15, 20 and 23 minute figures are vendor illustrations or unverified (LOC 16, 22, 94).
- No Limble "71%" or GPS Air "40%": vendor surveys. Not needed for the claim.
- **Planon:** the brief lists it among platforms that do floor-plan tickets. The notes don't show that: Planon's map is
  geographic, not a floor plan (COMP 20), and no source shows Planon work orders on a floor plan (COMP 44). So the copy
  only calls Planon and Archibus enterprise systems priced by quote, and puts the floor-plan claim on ServiceNow and
  ServiceChannel.

## Checks

`node factory/copy-lint.mjs README.md docs/devpost/story.md docs/video/script.md`:

```
copy-lint: clean
```

`node docs/video/count.mjs`:

```
11 beats, 391 words, 2:36 spoken at 150 wpm, cut ends at 2:58
```

Beat 2 went from 13s/28 words to 20s/47 words (1.2s spare). Beats 7 and 11 each gave up one second of spare time
(now 3.0s and 3.4s). Beat 4's silence is unchanged.
