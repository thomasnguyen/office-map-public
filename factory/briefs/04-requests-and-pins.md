# 04-requests-and-pins: Real JSM requests on the map; pin spots stored as issue properties

- Read requests from the Facilities service project with `requestJira` (JQL by project key from app config).
- Store each request's map spot as an issue entity property (`officeMap.location`: room id, x, z) and expose it to JQL with a `jira:entityProperty` module. Requests without a spot show in the queue with "Place on map", like the prototype.
- Statuses are JSM's (Waiting for support / In progress / Resolved). See `../research_notes/Facilities tickets on 3D floor plans/platform_fact_check.md` sections 3 and 5.

Done when:
- Requests on the dev site appear as pins; placing one writes the property and survives reload (shown in judge-path shots).
- `forge lint`, typecheck, build pass.
