# 27-fable-review: Fable reviews the whole app, then fixes what it finds

After 24 (performance), 25 (queue page panels) and 26 (help center, guide, builder) merge. The owner wants Fable, not Astra, as the critic.

1. **Review:** a Fable design review of every surface on the demo site and the local stand-in, at the app's real size inside Jira and at a wide desktop size. Cover the queue page (Level 1, Level 2, Both floors, the stacked pair, a selected request, the room panel with a note, the repeat list, the chat panel), the sample-office flow, the help center panel with Add me, the Confluence guide, the room builder and a traced plan. Use the eye-candy taste sheet and impeccable's critique. Write a ranked list of what still looks off: clipping, crowding, inconsistency, motion that stutters, anything not clean. Check performance on the merged build too (idle frames, floor-switch time).
2. **Fix:** the top items, in one pass, without undoing 24's performance work.
3. **Re-review** with fresh before and after shots.

Done when:
- The ranked review, the fixes, and before and after shots are in `app/proof/27-REPORT.md`, and the gate passes.

### Known item from the coordinator (2026-12-04)
- The queue page header reads "FAC requests from Jira · 24 sample" while the sample panel says "25 sample requests in FAC" (seen in 25's site pair 02). One of them counts open requests and the other all of them: make them agree, or say which is which.
- **Floor switches feel slow:** brief 24 measured click → settled at 770 / 1096 / 1096 ms (Level 1 → 2 → Both). The eye-candy motion rules put UI transitions under about 400 ms. The owner feels this as lag. Shorten the floor and camera transitions to roughly 350–450 ms with an ease-out (move on the first frame), keep them smooth, and re-measure with 24's harness (`app/proof/24-*`, the perf script).
- **Lazy-load the room builder** (about 180 KB) from `App.tsx`, as brief 24 recommended; keep 24's render-on-demand intact (any new animation must call `invalidate()`).
