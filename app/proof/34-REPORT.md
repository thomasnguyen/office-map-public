# 34: fresh site, re-run what failed

Site: thomasnguyen.atlassian.net, production, space Workplace (WOR). Production queue page as in `33-REPORT.md`.

## 1. Remove and reload the sample office (production with lane 33's fixes)

- **Remove sample requests**: PASS. "Deleted 25 sample requests. Other WOR requests weren't touched." The bar already
  said "Workplace requests from Jira" (fix D is live). `34-sample.log`, `34-shots/01-removed.png`.
- **Load sample office**: PARTLY FAILS again, for a new reason. All 25 are now real "Report a maintenance issue"
  requests (fix A is live). The location field reads "Level 1 · Harbour" and so on. But the result still says "11
  requests stayed in WOR's first status: the workflow has no transition to a Done status from here". Those 11 got to
  **In Progress** and stopped.
- **Why:** this site has **no resolutions at all**: `GET /rest/api/3/resolution` returns `[]`. The "Resolved → Done"
  transition marks Resolution as required, with an empty list. `transitionFields` treated that as "can't fill" and
  skipped the transition. I posted that transition by hand, with no fields, on one sample request (WOR-28): Jira
  answered 204 and it is Done. The room panel's **Resolve** uses the same `moveTo`, so tour step 3 fails the same way.
  I didn't try it, because it can't pass until this fix is live.
- **Fix (this lane):** `static/office-map/src/data/sample.ts` `transitionFields`: a required Resolution with nothing to
  pick is left out. A test in `test/sample.test.mjs` uses this site's "Resolved" transition.

## 2. Docs

`docs/judges.md`: part 4 says "<your space> has no requests yet" ("Workplace" on our run). Part 6 says what the
**Raise request** card fills in. I re-shoot `judges-sample-loaded.png` and `judges-space-picker.png` after the deploy,
when the sample loads right. Today's state (25 open) would be the wrong picture.

## 3. Hardening: chat create-request (local, tested)

- `shared/requestForm.js`: `fillField(f, { placeOnly })`. For the agent, a required text field is filled only if its
  name asks where (`PLACE_NAME`: where, location, room, area, floor, place). Anything else means a plain issue, as
  before. The sample loader still fills as it did.
- Each filled field carries its name and the label of the value picked. `extraSummary` lists them.
- `src/rovo.js`: the form is read once per agent (`requestForm()`). The chat's **Raise request** card gets
  `detail: "Also sets: What type of maintenance issue is it? …: Minor repair · What is the location of the
  maintenance issue?: Level 1 Harbour · What is the priority of the maintenance issue?: Medium"`. It's drawn under the
  card's title (`AgentChat.tsx`, `.ag-confirm-d`). Rovo's own confirm screen is Rovo's and doesn't show this.
- Tests (`test/space.test.mjs`): a text field named "Asset tag" means a plain issue; the card's "Also sets" text;
  no line when there's nothing to fill. 136/136 pass (`34-npm-test.log`). Typecheck, build and `forge lint` are
  clean (`34-checks.log`).

## After the production deploy (resolution fix, "Also sets", text filled only where it asks the place)

| Step | Result | Proof |
|---|---|---|
| Remove sample requests | PASS: "Deleted 25 sample requests. Other WOR requests weren't touched." | `34-sample.log` |
| Space prompt with the space's name (`space:clear`, shoot, `space:choose`) | PASS: "Workplace has no requests yet"; then "Office Map uses Workplace · Change" (request type 3) | `34-shots/02-space-prompt.png` |
| **Load sample office** | **PASS: "Added 25 sample requests to WOR. 11 moved to a Done status through WOR's workflow."** Open requests 14, status "To Do", bar "Workplace requests from Jira · 25 sample", **3 repeat problems** | `34-sample.log`, `34-shots/05-sample-loaded.png` |
| Tour step 3: Harbour, Resolve, "What fixed it?", **Approve and save** | **PASS: "resolved WOR-97 and approved room note note-mx9gtlf5-m1i7hy on l1-harbour".** The panel shows the green Room note (Heating & cooling, Sample) "Ask building management to check the shared air zone", "From WOR-97 · approved by Facilities". Kept with drive's new `--keep-note` | `34-note.log`, `34-shots/03-harbour-panel.png`, `34-shots/04-room-note.png` |
| Chat: "Sample: the lights in Copy & IT keep flickering", **Raise request** | **PARTLY FAILS.** The card says "Also sets: What type of maintenance issue is it? …: Minor repair · What is the location of the maintenance issue?: Level 1 Copy & IT · What is the priority …: Medium". Jira made **WOR-103** as a real help-center request: type 3 "Report a maintenance issue", Minor repair, location "Level 1 Copy & IT", priority Medium, the description, label `office-map-sample`, pinned to `l1-it`. But the chat said "Failed: There was an error invoking the function - Unexpected end of JSON input". **WOR-103 deleted by key (204, now 404).** | `34-chat-raise.log`, `34-shots/06-chat-raise-card.png`, `34-shots/07-chat-raised.png` |

Two runs I cleaned up: my first `note:make` ran without a keep flag, and drive deleted the note at the end of the run
as designed. By then it had resolved WOR-72, the only open Harbour request. The second run fell back to Level 2
Bathrooms and saved a Harbour-worded note there (WOR-76). I deleted that note by id (`note:remove:<id>@l2-bath`,
new), removed and reloaded the sample office, and made the Harbour note on the fresh load.

### Why the chat said "Failed", and the fix (local, needs the production deploy)

`body()` in `src/rovo.js` read every non-204 answer with `res.json()`. Jira answers an issue property PUT with 200/201
and an empty body, so the first pin write threw after the request was already made and labelled. The pin was saved,
but the sample mark (`officeMapSample`) after it never got written, and the person was told it failed. Now an empty
body is `null`. Two tests in `test/space.test.mjs`: `body()` on an empty 201, and create-request on the Facilities
form with an empty answer to the pin. 138/138 pass; typecheck, build and `forge lint` are clean (`34-checks.log`).

### Also in this lane

- `e2e/drive.mjs`: `--keep-note` keeps the room note after a clean run, for a demo site. `note:remove:<id>@<room>`
  deletes a note an earlier run kept. Both are covered in `test/drive-actions.test.mjs`.
- Judges' shots re-taken: `docs/img/judges-sample-loaded.png` (14 open, To Do, Workplace) and
  `docs/img/judges-space-picker.png` ("Workplace has no requests yet"). The other three don't show the space's name
  or the sample's statuses, so they're unchanged.

## The site now (demo-ready)

- Workplace (WOR); Office Map uses it with "Report a maintenance issue".
- 25 sample requests: 11 Done from the load, plus WOR-97 resolved by the room note, so 13 open. WOR-102 is "No
  location yet" on purpose, for tour step 4.
- The approved Harbour room note `note-mx9gtlf5-m1i7hy`, starting "Sample:" (from WOR-97).
- Confluence "Office guide (Sample)" from lane 33. Nothing else left over: WOR-103 deleted.
- Tour step 3 on this site: Harbour now has the note and no open request. To see Resolve itself, use any other open
  sample request, for example in Kitchen.

## Chat raise request after the `body()` fix (production, Dec 4, 2026): PASS

"Sample: the lights in Copy & IT keep flickering", then **Raise request**:

- **The card** lists "Also sets: … Minor repair · … Level 1 Copy & IT · … Medium".
- **The chat** says **"Raised WOR-104 "Sample: the lights in Copy & IT keep flickering" in Level 1 Copy & IT.
  Facilities will see it in their queue, pinned to the room."**
- **Jira** has it as a help-center request, type 3 "Report a maintenance issue": Minor repair, location "Level 1
  Copy & IT", the description, priority Medium. It's labelled `office-map-sample` and pinned (`officeMap.location`
  answers 200).
- **Deleted by key:** WOR-104 (204, now 404).

One check I got wrong: I read the sample mark under `officeMapSample` (404), but its key is `officeMap.sample`, and
WOR-104 was gone before I noticed. The chat only says "Raised" after every property write succeeds, and `body()`
throws on any failed write, so the mark was written. I didn't read it back.

Proof: `34-chat-raise-2.log`, `34-shots/08-chat-raised-fixed.png`.

## Done

Every "Done when" line holds on the fresh site:
- **Resolved samples:** 11 of 25 moved to Done on load.
- **Room note:** saved through Resolve, in Harbour.
- **Judges' screenshots:** the two that changed are re-shot.
- **Hardening:** tested (138/138 pass).
- **Chat raise request:** lands on WOR as a real help-center request with the form filled.

The site is left demo-ready as described above. Nothing from the tests is left behind: WOR-103 and WOR-104 are
deleted.
