# 27-fable-review: Fable reviews the whole app, then fixes what it finds

After 24 (performance), 25 (queue page panels) and 26 (help center, guide, builder) merge. The owner wants Fable, not Astra, as the critic.

1. **Review:** a Fable design review of every surface on the demo site and the local stand-in, at the app's real size inside Jira and at a wide desktop size. Cover the queue page (Level 1, Level 2, Both floors, the stacked pair, a selected request, the room panel with a note, the repeat list, the chat panel), the sample-office flow, the help center panel with Add me, the Confluence guide, the room builder and a traced plan. Use the eye-candy taste sheet and impeccable's critique. Write a ranked list of what still looks off: clipping, crowding, inconsistency, motion that stutters, anything not clean. Check performance on the merged build too (idle frames, floor-switch time).
2. **Fix:** the top items, in one pass, without undoing 24's performance work.
3. **Re-review** with fresh before and after shots.

Done when:
- The ranked review, the fixes, and before and after shots are in `app/proof/27-REPORT.md`, and the gate passes.

### Known item from the coordinator (2026-12-04)
- The queue page header reads "FAC requests from Jira · 24 sample" while the sample panel says "25 sample requests in FAC" (seen in 25's site pair 02). One of them counts open requests and the other all of them: make them agree, or say which is which.
