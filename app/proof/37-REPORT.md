# Brief 37: the tour lands in one click each

Dec 4, 2026. Designer lane. Items 1 to 5, proven on the demo site (development environment, FAC). Item 6 (the
fresh-site shots) waits for the production deploy.

## Done when

| Item | Result | Proof |
|---|---|---|
| 1. The wait says what to do meanwhile, and that step works | **PASS.** The line reads "Checking how FAC creates requests… Up to a minute. Meanwhile, try See both floors." "See both floors" is the raised step. Clicked mid-load: both floors, ticked, and the line becomes "… The other steps open when the pins land." The tick is kept when the tour starts | `37-judge-path-tour/02-tour-loading.png`, `03-tour-loading-both-floors.png`, `04-tour-ready.png` |
| 2. Step 3 shows a note in one click; Remove deletes it | **PASS.** One click on "Read a room note" shows Harbour's note, tagged Sample: "Harbour shares an air zone with Summit, so it runs cold on busy mornings." From FAC-1634 (the resolved sample request "Harbour too cold, people in jackets"), approved by Sam W. (sample). Remove's receipt: "Deleted 25 sample requests. Other FAC requests weren't touched. The sample room note went with them." Harbour afterwards: no note | `37-judge-path-tour/07-tour-3-room-note.png`, `37-site/harbour-after-remove.png`, `37-judge-path-tour.log` |
| 3. Step 5 opens at the start of the answer | **PASS.** The question sits at the top of the chat's list, the answer starts under it, the rest scrolls. The walk fails if the question is more than 16px from the top | `37-judge-path-tour/10-tour-5-ask.png` |
| 4. Step 4's line fits one row at 1040px | **PASS.** "The report form opened in a new tab. Scroll to its map, click the Kitchen, pick Plumbing." | `37-judge-path-tour/09-tour-4-help-center.png`; the local walk measures the row's height |
| 5. The short start everywhere | **DONE.** `README.md` ("Try it in a minute"), `FOR-REVIEWERS.md` ("Thirty seconds in the app"), `docs/pitch/one-pager.md`: install, Queues › Office Map, Try it with sample data, the tour. `docs/judges.md` says the sample note loads and goes with the sample. Guide page rebuilt | `37-checks.log` (last line), the files |
| FAC request type 44 restored | **PASS**, read back twice | last lines of `37-judge-path-tour.log` and `37-site/after.log` |
| Census unchanged | **SAME**: 266 FAC requests, 0 labelled `office-map-sample` | `37-census.log` |
| The gate passes | Local parts pass: typecheck, build, `forge lint`, 151 unit tests, copy lint. I did not run the gate's own site checks | `37-checks.log` |

One run on the demo site: `judge-path.mjs --tour`, **PASS** first time, 12 shots, 0 failed steps, 0 console errors from
the app. Then a read-only look at Harbour and the setting.

## How the sample note is kept safe

- The load saves it last, only if the request it names reached a Done status, and writes its id and room into the
  load's batch straight away. If the batch can't be written, the note is deleted again. A failed save never fails
  the load; the receipt says the note wasn't added.
- Remove deletes the notes its batches list, by id, and nothing else. A note it can't delete stays listed, so the next
  Remove tries again. The storage resolver refuses a note list that isn't note ids and room ids.
- Tests: 5 in `test/sample.test.mjs` (seeded, removed with a real note left alone, retry, no notes API, bad refs),
  1 in `test/storage.test.mjs`, 1 more in `test/tour.test.mjs`.

## What changed

- `data/sample.ts`, `src/sampleStorage.js`, `store.ts`: the seeded note, its batch entry, its removal, the receipts.
- `ui/Note.tsx`: a note starting "Sample note:" gets the Sample tag in its header, like "Sample:" notes.
- `ui/Tour.tsx`, `data/tour.ts`: the meanwhile line, step 1 raised during the load, ticks kept, step 3 and 4 lines.
- `ui/AgentChat.tsx`: the list scrolls itself to the start of a new answer. This applies to every answer, not only the tour's.
- `e2e/tour-path.mjs`, `e2e/drive.mjs`, `proof/36-local.mjs` (now 26 checks, `37-local/`).
- Docs: the three files above, `docs/judges.md`, `docs/feature-map.md`, the rebuilt guide page.

## Still unknown, or not done

- **Item 6**, the fresh-site re-shoots, after production is deployed.
- **For item 6:** the fresh site's Harbour still has the note lane 34 kept (`note-mx9gtlf5-m1i7hy`, not in any batch).
  A reload there will add the seeded one beside it. Delete the old one first (`note:remove:note-mx9gtlf5-m1i7hy@l1-harbour`)
  if Harbour should show one note.
- **The sample note is an approved note**, so the help center, the Confluence guide and the agent show it too, with
  its "Sample note:" label. I checked the card on the queue page only.
- **Its text names a cause** ("shares an air zone with Summit"). It is the prototype's own seed note, a made-up thing
  facilities learned, labelled sample; the app's own hints still never name one.
- **A sample office loaded before this build has no seeded note.** Step 3 there offers Resolve, as before.
- Shots are headless Chromium.

## What a human must still do

Nothing for items 1 to 5.
