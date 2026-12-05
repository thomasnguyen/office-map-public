# Brief 43: the agent puts a new request on the map by itself

Demo site, Dec 4, 2026, around 23:11 local. Deployed to development with the env lock held from 23:10:20 until 23:12:33.

## What happened on the real site

I raised "Sample: the sink upstairs is leaking again" in FAC with plain text and no map spot. I used the JSM request API as the owner, which is what the help center form sends without the map panel. The request was labelled `office-map-sample`. The create trigger then pinned it with no help from me:

| Run | Key | Pinned to | Time from create to pin | Note |
|---|---|---|---|---|
| `agent-places-path.mjs` | FAC-1679 | `l2-bath` (Level 2 Bathrooms), centre 11.75, 10 | **8.3 s** | internal |
| `judge-path.mjs --agent-places` | FAC-1680 | `l2-bath` | **6.9 s** | internal |

Both runs wrote this property:
`{ roomId: "l2-bath", x: 11.75, z: 10, placedBy: "agent", reason: "The request says \"sink\" and \"upstairs\": Level 2 Bathrooms." }`

Both runs added the same internal comment, word for word:
> 7th plumbing request in Level 2 Bathrooms in 90 days. 2 more in Level 1 Bathrooms directly below. The bathrooms below may share this pipe, so they may be one problem. (Office Map agent)

It says "7th" because the sample office was already loaded on FAC before my run, so Level 2 Bathrooms already had 6 plumbing requests. I didn't load that sample office and I didn't remove it.

Both requests were deleted by key after checking that they still said "Sample:" and still had the label.

Most of the time goes on waiting. The trigger looks for the help center panel's spot for about 3 s, and Forge's event delay comes on top of that. I cut the panel wait from 5 × 2 s to 3 × 1.5 s. With the old wait, a request would not have been placed in under 10 s.

## Census

`43-run/census-before.json` and `43-run/census-after.json` both show 291 FAC requests with the same keys, summaries, labels and statuses. The diff is empty. `census.mjs` still prints "DIFFERENT" because it expects 0 requests labelled `office-map-sample`. There are 25 (FAC-1654 to FAC-1678), and they were there before my run.

## Rovo

`43-run/02-rovo-answer-1.png` shows Office Map agent in Rovo chat, asked "What keeps breaking?". It kept "may be" word for word: "Bathrooms are usually stacked on the same pipes, so these may be one problem: worth a plumber checking the drain stack." It also kept "The requests show where and how often, not why". The full text is in `43-run/rovo-answers.json`.

Rovo's own suggested follow-ups include "What caused these repeat problems?". Rovo writes those, not us. The prompt tells the agent to answer that question with "where and how often, not why".

## Tests

- `test/matchRoom.test.mjs`: 12 tests. They cover the sample office and a room builder plan (its own floor names, two meeting rooms on one floor), floor words, kind words, fixtures, ambiguous → null and nothing → null.
- `test/placeOnMap.test.mjs`: 7 tests. They cover the pin and the land cue, the 3rd-request internal hedged comment, never overwriting a spot, no match → no write, the trigger placing in Facilities only, and the manifest.
- `npm test`: 193 of 193 passing, run again after the e2e additions. `npm run typecheck`, `npm run build` and `forge lint` are clean.

## Not proven

- The new starter "What's going on upstairs?" and the `place-on-map` action have not been asked or run in Rovo chat. They are deployed and covered by unit tests only.
- The test request came in through the REST API, not a click-through of the portal form. The trigger only sees "a request with no panel spot" either way.
