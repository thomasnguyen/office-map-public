# 04-requests-and-pins: Real JSM requests on the map; pin spots stored as issue properties

- Read requests from the Facilities service project with `requestJira` (JQL by project key from app config).
- Store each request's map spot as an issue entity property (`officeMap.location`: room id, x, z) and expose it to JQL with a `jira:entityProperty` module. Requests without a spot show in the queue with "Place on map", like the prototype.
- Statuses are JSM's (Waiting for support / In progress / Resolved). See `../research_notes/Facilities tickets on 3D floor plans/platform_fact_check.md` sections 3 and 5.

Done when:
- Requests on the dev site appear as pins; placing one writes the property and survives reload (shown in judge-path shots).
- `forge lint`, typecheck, build pass.


### Coordinator note (2026-12-04T03:50)
Real-site evidence the coordinator could get without the owner's login: 04-demo-site-real-requests.png (Paseo browser, demo site, app 3.0.0) shows 21 real FAC requests in the Open requests panel, Jira's own status names (this project's workflow uses TO DO and WAITING FOR APPROVAL), 'No location yet' with 'Place on map', and the tag 'FAC requests from Jira' instead of 'Sample data'. The Paseo browser can't click inside the cross-origin app iframe, so placing a pin and checking it after reload on the real site waits on brief 02 (the owner's login), then: node app/e2e/judge-path.mjs --site demo --out app/proof/judge-path. Reviewers judge that half by the unit tests (property write and read, JQL mapping), the manifest (entityProperty module, scopes), the dev deploy and the judge-path self-test. Owed after 02 for 03 and 04: one real-site judge-path run.


### Coordinator note (2026-12-04T03:55)
Review round 1: opus PASS; astra FAIL; fable tie-break FAIL. (1) Honesty: in Jira mode the invented SEED_NOTES still render (badges and green outlines on Kitchen and Harbour) under 'FAC requests from Jira'; this lane removed the 'Sample data' tag that used to cover them. (2) 'Level 1' tag clipped to '1' after the pin close-up. Worker sent back once with fable's smallest fix (store.ts notes only in sample mode; hide the floor tag while focused).


### Coordinator note (2026-12-04T04:32)
Real-site proof after brief 02's login (2026-12-04 04:31 UTC): judge-path on the demo site PASSED, 7 shots, source 'jira'. FAC-272 placed in Level 1 · Open office and still there after reload (summary.json placed.where == afterReload). Shots: factory/state/runs/2026-12-04T04-31-real-site-judge-path/. Not yet run: JQL officeMapRoom search.
