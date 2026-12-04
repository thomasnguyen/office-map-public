# 07-room-notes: Room notes: resolve, draft, approve, and show them everywhere

Port Room memory from the prototype (`../office-map-poc/src/ui/Resolve.tsx`, `src/data/notes.ts`, RoomNote card). Notes stored in Forge storage (KVS or custom entities). Resolve flow on the queue page; the note shows on the room, in the help-center report panel, and on new requests in that room. Drafting can be a deterministic template until 08 adds the agent.

Done when:
- Resolve a request on the dev site → save a note → reporting in that room shows it (shots).


### Coordinator note (2026-12-04T06:13)
Merged in speed mode on the Opus PASS plus a local typecheck, build and test; the scripted gate covers it next via lane 10's run. Notes: the approver shows as 'Facilities' (the /myself name came back empty in Forge); no shot yet of the note on an open request's card.
