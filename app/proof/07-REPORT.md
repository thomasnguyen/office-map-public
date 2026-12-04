# 07: Room notes

Tonight I ran room notes end to end on the demo site (one-atlas-mxlo), with dev build 5.8.0 deployed just before. The run passed: 7 screenshots, 0 failed steps, 0 console errors from the app.

## What was built
- `app/src/notes.js`: the notes live in Forge KVS under `notes:<roomId>`. Each one is a JSON array of `{ id, roomId, text, author, fromKey, createdAt, approved, category }`.
  - Resolver keys: `getRoomNotes`, `listNotes`, `saveRoomNote`, `approveRoomNote`, `deleteRoomNote`.
  - Only the queue page can write, approve, delete or see drafts. The help center resolver gets `getRoomNotes` and `listNotes` and nothing else, and those return approved notes only.
  - Also exported as plain calls for brief 10: `getRoomNotes(roomId)` and `listNotes()`.
- Queue page (`ui/RoomNotes.tsx`), ported from the prototype:
  - A room panel shows the room's notes and its requests, with **Resolve** on the selected request.
  - Resolving moves the request to a Done status through its own workflow and posts what fixed it as a comment.
  - It then drafts a note. The draft comes from a fixed template, the prototype's text, with no model yet; brief 08 adds the agent.
  - The person can **Save draft** or **Approve and save**. Drafts have an **Approve** button in the room panel.
  - The green note mark on the map appears for approved notes only. An open request in a room with a note shows that note on its card.
- Help center (`portal/PortalRoomNote.tsx`): a small component in the 06 panel. Once the reporter clicks a room and picks the kind of problem, it shows the newest approved note for that room.

## Proof: `node app/e2e/judge-path.mjs --site demo --notes`
Log: `07-judge-path-notes.log`. Screenshots are in `07-notes-run/`:
1. `01-notes-resolve.png`: Resolve FAC-373 (sample) in Level 2 Bathrooms.
2. `02-notes-drafted.png`: Jira now shows FAC-373 as "Resolved", checked over REST, and the note is drafted.
3. `03-notes-draft-saved.png`: the draft is on the room, marked "not shown to reporters yet".
4. `04-notes-approved.png`: after **Approve**.
5. `05-notes-room-after-reload.png`: after a reload the note is still on the room, so it was read back from KVS.
6. `06-notes-help-center.png`: on the help center's "Report a maintenance issue" form, clicking Bathrooms and picking Plumbing shows the approved note.
7. `07-notes-cleaned-up.png`: the run deleted its note (checked again after a reload) and removed the sample office. The 21 other open FAC requests were the same before and after.

Checks (`07-checks.log`): 72 unit tests pass, including 5 new ones in `test/notes.test.mjs`. Typecheck, build and `forge lint` are clean.

## Known gaps
- The note's author showed as "Facilities", the fallback name. The page's `/rest/api/3/myself` call didn't return a name inside Forge. The note is saved either way, but the real approver's name isn't shown yet.
- Lane 10 had changed the dev environment, so my manifest needed the same `compatibility` block (Jira required, Confluence optional) before a deploy would go through. That block is my only manifest change, and the text is the same as 10's.
- `e2e/selftest.mjs` doesn't cover `--notes` yet.
