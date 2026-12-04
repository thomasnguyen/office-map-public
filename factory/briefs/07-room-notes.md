# 07-room-notes: Room notes: resolve, draft, approve, and show them everywhere

Port Room memory from the prototype (`../office-map-poc/src/ui/Resolve.tsx`, `src/data/notes.ts`, RoomNote card). Notes stored in Forge storage (KVS or custom entities). Resolve flow on the queue page; the note shows on the room, in the help-center report panel, and on new requests in that room. Drafting can be a deterministic template until 08 adds the agent.

Done when:
- Resolve a request on the dev site → save a note → reporting in that room shows it (shots).
