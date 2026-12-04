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

## The site now

WOR-28 to WOR-52: 25 sample requests. 10 should be Done but are In Progress; WOR-28 is Done (moved by hand, as the
check above). WOR-52 is unplaced on purpose. No room note yet.

## Still to do (after the production deploy)

On WOR: **Remove sample requests** → `space:clear`, shoot the prompt → `space:choose` → **Load sample office**
(expect 11 moved to Done) → shoot `judges-sample-loaded.png` → Resolve a Harbour request and approve its room note →
the chat's raise request once, deleted after by key.
