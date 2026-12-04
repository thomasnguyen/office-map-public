# 08-rovo-agent: Rovo agent "Office Map agent" with read and write actions

`rovo:agent` + `action` modules mirroring `../office-map-poc/src/rovo/actions.ts`: get-repeat-problems, get-open-requests, find-matching-request, get-room-notes, draft-room-note, draft-contractor-brief (GET); create-request, add-participant, save-room-note, save-confluence-page (CREATE/UPDATE). Real data via requestJira / storage. Agent prompt: hedged, no causes, short answers. Rovo exists only on the demo site (see `../research_notes/Facilities tickets on 3D floor plans/platform_fact_check.md` section 9).

Done when:
- Deployed to the demo site; the report includes Rovo chat answers to "What keeps breaking in the office?" and "The aircon in Harbour is freezing", or the exact human step needed to see them.
- The same actions are callable from an in-app chat panel when Rovo isn't available.
