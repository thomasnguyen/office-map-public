# Floor plan reader eval: site (@cf/meta/llama-4-scout-17b-16e-instruct)

2026-12-04T14:39:17.977Z

| Plan | Rooms matched | Traced | Mean IoU | Names right | Kinds right | Doors (truth) | Depth m (truth) | checkPlan | Seconds | Tries |
|---|---|---|---|---|---|---|---|---|---|---|
| harbourside-level-1 | 7/9 | 9 | 0.56 | 5/7 | 3/7 | 9 (9) | 14 (12) | ok | 0 | null |
| harbourside-level-2-scan | 8/8 | 8 | 0.49 | 8/8 | 8/8 | 5 (7) | 14.5 (12) | ok | 0 | null |
| mill-street | 8/11 | 11 | 0.71 | 8/8 | 8/8 | 2 (11) | 18 (14) | ok | 0 | null |

- harbourside-level-1: missed Stairs, Copy & IT; extra Stairs, Phone Booths
- mill-street: missed Corridor, Phone booths, Print room; extra Corridor, Phone booths, Print room
