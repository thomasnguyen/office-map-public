# 43-agent-places: The agent puts a new request on the map by itself

Owner's call, 2026-12-05: an employee writes "the sink upstairs is leaking again" in the help center without touching
the map, and the Office Map agent puts the request in the right room within seconds. Same code as a new Rovo action.

Files you own: `app/src/*`, `app/shared/*`, `app/manifest.yml`, `app/test/*`. Don't touch `app/static/`.

1. **`matchRoom(text, plan)`** in `app/shared/` (so the page can reuse it): room names and kinds from the SAVED plan
   (room builder plans too, not just the sample office), floor words ("upstairs", "level 2", "ground floor"), common
   words for kinds ("loo", "restroom", "toilets" → bathrooms; "kitchenette" → kitchen). Returns
   `{roomId, floor, confidence, reason}` or null. Ambiguous (same name on two floors, no floor word) → null.
2. **`placeOnMap`** in `app/src/`: writes `officeMap.location` with the room's centre, `placedBy: "agent"` and
   `reason`. Never overwrites a spot that's already there.
3. **Trigger:** the existing `avi:jira:created:issue` handler (copy-spot) runs `placeOnMap` when the request has no
   help-center spot. Facilities project only.
4. **Internal note:** when the placed room now has a repeat problem (the shared rule: 3+ of one kind in 90 days, plus
   stacked rooms), add one internal comment, hedged: "3rd plumbing request in Level 2 Bathrooms in 90 days. The
   bathrooms below share this pipe, so they may be one problem." No match → no pin and no comment.
5. **Rovo action `place-on-map`** (UPDATE, inputs: request key, optional room) on the same code; add it to the agent's
   actions and add the conversation starter "What's going on upstairs?". Tighten the prompt so answers keep "may be".

Done when:
- 12+ unit tests for matchRoom (sample office and a builder plan, floor words, ambiguous → null, nothing → null).
- On the demo site (env lock taken; census same before and after; test requests labelled Sample and deleted by key):
  a plain-text request "Sample: the sink upstairs is leaking again" gets `placedBy: "agent"` in Level 2 Bathrooms in
  under 10 s, with the hedged comment. Time it; put the number in REPORT.md.
- Rovo answers "What keeps breaking?" with "may be" kept (screenshot), or say honestly that it dropped it.
