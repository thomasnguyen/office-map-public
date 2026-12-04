# Brief 05 proof: "Load sample office" and its undo

## What's built
- **Load sample office.** A panel at the foot of the queue creates the prototype's 25 sample requests in the queue page's project, as the signed-in user, with `requestJira`. When the project is empty, the panel sits at the top. The requests are the same rows as `office-map-poc/src/data/tickets.ts`. The steps:
  1. **Take the lock.** It writes `sample-office:<KEY>:lock` with `keyPolicy: 'FAIL_IF_EXISTS'` and a 15-minute TTL. Forge storage does that atomically, so two loads can't both start. A load is refused while any sample batch exists; that is checked under the lock.
  2. **Plan the create.** It reads createmeta and picks "Service request" (never a sub-task). It refuses before creating anything if a required field can't be filled.
  3. **Write the pending marker.** The load's own batch (`sample-office:<KEY>:batch:<token>`, empty) is written **before** the first request exists.
  4. **Create.** One `POST /rest/api/3/issue/bulk`. Each request gets:
     - the summary "Sample: …";
     - the label `office-map-sample` (when the create screen takes it);
     - a description saying it's made up;
     - its map spot;
     - the mark `officeMap.sample` = `{ v: 1, category, channel, batch: <token> }`.
  5. **Record the ids** in the batch the moment Jira returns them. Batches never overwrite each other: each load has its own key.
  6. **Add the label if needed.** If the create screen had no Labels field, the label goes on with an edit (`PUT /issue/<id>`, `update.labels.add`). If any request refuses it, the load is refused and everything it made is deleted. Sample requests are never left unlabelled.
  7. **Move statuses.** The 11 resolved and 2 in-progress requests go through the project's own workflow (see below).
  8. **Release the lock.**
- **Rollback on failure is checked one request at a time.** If a later step fails (storage, label), every just-created request is deleted, and each DELETE result is checked. Requests that couldn't be deleted stay in the batch, so a second load stays refused. Remove later deletes the labelled ones and leaves any unlabelled ones alone (a label edit that failed); the message says to delete those in Jira. The error names how many remain and which, for example "23 of the 25 … deleted again. 2 remain in FAC (FAC-4, FAC-5): Jira says you lack the Delete issues permission." It also tells the user what to do with them.
- **Remove sample requests.** The confirm dialog says exactly what is checked: "A request is deleted only if Office Map created it, it is labelled `office-map-sample` and its summary starts with "Sample:". Every other FAC request stays as it is." Remove takes the same lock. For each issue **in a stored batch**, it reads the issue back by id and deletes it only if **all** of these hold:
  - the id is the same;
  - it is still in the project;
  - it has the label;
  - it has the mark, and the mark's `batch` equals that batch's id;
  - its summary starts "Sample: ".

  No stored flag can switch a check off; the old `labelled` flag is gone from the app and the resolver. An issue that's already gone is skipped. A refused delete stays in the batch for the next try. Code: `static/office-map/src/data/sample.ts`, storage `src/sampleStorage.js` (wired in `src/index.js`).
- **Errors stay.** Load and undo errors live in their own `sampleError`, shown in red in the panel with a Dismiss button. The refresh after an operation no longer clears them (the panel goes idle only after the refresh). They clear on Dismiss or when the next load or undo starts.
- **Labelled as sample wherever they show.** Rows with the mark get a "Sample" tag, and their summary starts "Sample:". The data tag reads "FAC requests from Jira · 25 sample". A real request labelled `office-map-sample` by hand is never tagged.
- **FAC-137** ("Kitchen tap drips all night") is room-only in the prototype. A stored spot needs x and z, so it gets the **centre of the Kitchen** (`sampleSpot`). The Kitchen plumbing cluster stays at 3, as in the prototype (tested, and visible in `10-confirm-remove.png`).
- **Manifest:** one new scope, `storage:app`. Create, edit, transition and delete use the existing `write:jira-work`; createmeta uses `read:jira-work`. New `function` module `resolver`. Dependencies: `@forge/resolver`, `@forge/kvs`.

## Proven
- `npm test`: **42 of 42** (`05-npm-test.log`). New are `test/sample.test.mjs` (23), `test/storage.test.mjs` (5) and `test/resolver.test.mjs` (1, added after the first real-site run). Regression tests for the review:
  1. **Every check applies.** A tampered batch with `labelled: false` lists 5 real requests plus an unlabelled "Sample: " request with the mark: **nothing deleted**. A recorded issue that lost its "Sample: " prefix is kept, and so is one whose mark is from another load (a hand-made look-alike). A project that won't take the label even by edit: the load is refused and all 25 are deleted. If some deletes are refused too, the leftovers stay listed, a second load is refused, and Remove sends no DELETE for them because they're unlabelled. One refused label edit (FAC-7) plus refused deletes on FAC-3 and FAC-7: undo later deletes FAC-3 (labelled) and leaves FAC-7 alone, with no DELETE ever sent for it. A project whose create screen lacks Labels: the label is added by 25 edits, and undo works.
  2. **Concurrency.** Two loads at once, 20 rounds: at most one runs, everything created is listed, and undo leaves 0. A load or undo started mid-load is refused as busy. The pending batch is written before the create call. The resolver's lock, run on an in-memory KVS with `FAIL_IF_EXISTS`: three begins at once, exactly one wins, 20 rounds. A second batch never overwrites the first, and more than 20 batches are read across pages.
  3. **Rollback.** Storage fails after create: all 25 deleted, and the message says "25 of the 25". Storage failure plus 403s on 3 deletes: "22 of the 25 … 3 remain in FAC (FAC-1, FAC-2, FAC-3)" and "couldn't list them", and exactly those 3 are left. A storage blip plus one 403: the leftover stays listed, and a later undo deletes it.
  4. **Errors stay.** A self-test case (below) checks the error is still on screen after the refresh.
  5. Dialog text: `10-confirm-remove.png`.
  6. FAC-137 in the Kitchen at its centre, with 3 Kitchen plumbing requests.
- **Mutation check:** I broke each new rule in turn, and `npm test` caught each one:

  | Broken rule | Failing tests |
  |---|---|
  | No label check | 2 |
  | No prefix check | 1 |
  | No batch check | 2 |
  | Rollback ignores failed deletes | 3 |
  | No lock in the store | 1 |
  | Resolver lock without `FAIL_IF_EXISTS` | 1 |
  | No label edit | 3 |
- Typecheck, build, and `forge lint` ("No issues found"): `05-checks.log`.
- `forge deploy -e development`: 4.2.0 after the review fixes, 4.4.0 with the resolver fix (the real-site run), 4.5.0 with the same code, and **4.7.0** with the final follow-up (leftovers of a label-refused rollback stay listed; panel copy says Remove takes a confirm) (`05-deploy.log`). 4.6.0 wasn't mine, so another lane or main deployed in between. The real-site run was on 4.4.0 and wasn't repeated. The scopes haven't changed since 4.0.0, which added `storage:app`; both installs were upgraded then. `forge install list`: both sites at version 4, Up-to-date (`05-install-upgrade.log`).
- **Judge-path self-test: SELFTEST PASS, 10 of 10** (`05-judge-path-selftest/selftest.log`). All runs use the **local stand-in** (`?standin`): the built app with the fake Jira in the tab, and the tag says "local stand-in, not a site". `judge-path.mjs --sample-office` (opt-in) loads the sample office, checks it, then removes it, confirms, and checks that only the sample requests went. It now fails as soon as the panel shows an error, and quotes the error.
  - `sample-office-standin`: FAC has FAC-1, FAC-2 (labelled `office-map-sample` by hand) and FAC-3. After the load: 25 sample, 25 listed. After the undo: FAC-1, FAC-2, FAC-3, 0 listed. 11 shots.
  - `sample-office-empty-standin`: like a judge's new site; 0 → 25 → 0. 8 shots.
  - `sample-office-label-refused` (expects exit 1): the stand-in won't take the label and refuses deletes of FAC-4 and FAC-5. The run fails with the app's own words, still shown after the refresh: "23 of the 25 … 2 remain in FAC (FAC-4, FAC-5) …". Shot `fail-load-sample-office.png`.

## Resolved sample requests on other workflows
The app never assumes transition ids. For each request it reads `GET …/transitions?expand=transitions.fields` and takes a transition into the Done category, preferring names like "Resolve". If the screen asks for a resolution, it fills "Done" (or Fixed/Resolved, else the first). If there's no Done transition from the first status, it takes one In-progress step and looks again, up to 3 hops.
**On a workflow with no Done-category status**, the 25 are still created and can still be removed. The 11 that should be resolved stay in their first status, and the panel says "11 requests stayed in FAC's first status: the workflow has no transition to a Done status from here." The map then shows more open pins than the prototype. A transition screen with any other required field is handled the same way.

## Proven on the real site (demo, one-atlas-mxlo, FAC)
- **Run 1 found a real bug.** `src/index.js` used a default import of `@forge/resolver`. That package is CommonJS, so the default import gave the module object, and every storage call failed with "out_namespaceObject is not a constructor". The load stopped at its first storage call, before creating anything, and the panel showed the error. A census afterwards showed the site unchanged. Proof is in `05-judge-path-demo-run1-resolver-bug/` (`fail-load-sample-office.png`, `run.log`, `summary.json`). The fix uses the named export `makeResolver`. The new `test/resolver.test.mjs` loads `src/index.js` the way Node resolves it. It fails with the old import ("Resolver is not a constructor") and passes now.
- **Run 2 passed.** I redeployed to development (app version 4.4.0) and ran `node app/e2e/judge-path.mjs --site demo --sample-office --out app/proof/05-judge-path-demo`: **PASS, 11 shots, 0 failed steps, 0 app console errors** (`05-judge-path-demo.log`, `05-judge-path-demo/summary.json`).
  - **Load:** 25 sample requests created, FAC-277 to FAC-301. "Added 25 sample requests to FAC. 11 moved to a Done status through FAC's workflow." The demo's FAC workflow has a Done-category status, so all 11 resolved.
  - **Real requests while loaded:** the queue showed the 21 open real requests unchanged next to 14 open sample ones (35 open). The data tag read "FAC requests from Jira · 25 sample" (`08-sample-loaded.png`, `09-sample-both-floors.png`).
  - **Confirm:** the dialog asked first (`10-confirm-remove.png`).
  - **Undo:** "Deleted 25 sample requests. Other FAC requests weren't touched." 21 open real requests, same keys as before, and 0 sample requests left listed (`11-sample-removed.png`).
  - As in brief 04, the place-a-pin step wrote a spot on one real request: FAC-268 went to Level 1 · Open office, and the spot survived the reload.
- **JQL head count, before and after** (`e2e/census.mjs`: GET-only, uses the saved login and never prints it; `05-census-before.json`, `05-census-after.json`, `05-census.log`):
  - Before: `project = "FAC"` returned **266** requests and `labels = "office-map-sample"` returned **0**. The coordinator's "21" is the open ones. The other 245 are Resolved, Done or Canceled (JSM's demo data).
  - After the undo: **266**, with **0 missing and 0 extra** by key, the same 21 open ones, and **0** labelled `office-map-sample` on the whole site. The census ends "SAME: exactly the earlier requests, none labelled office-map-sample."
- Afterwards I reran `npm test` (41 of 41 then; 42 after the final follow-up), typecheck, build, lint ("No issues found") and the self-test (SELFTEST PASS, 10 of 10). I redeployed the same code: **4.5.0** (`05-deploy.log`).

## Unknowns and honest gaps
- **Real Forge storage behaviour:** the demo run exercised the lock, the batches, the list read and the clean-up. It didn't exercise two loads at once: the real-site lock contention is proven only on the in-memory KVS (with `keyPolicy: 'FAIL_IF_EXISTS'`).
- **Dev site:** not run there. Its JSM may still be activating.
- **Process slip:** I ran one read-only `git stash list` by accident while scripting a test. It changed nothing, and that was my only git command.
- **A load that dies part way** (tab closed) leaves its lock for up to 15 minutes ("being loaded or removed right now"). Its batch lists whatever was created, and Remove clears it.
- **A forged batch** (someone calling the resolver by hand) can only make Remove delete issues that also carry the label, "Sample: " and a mark naming that batch's id. That matches what Office Map itself writes, and the delete runs with the user's own Jira permissions.
- **Delete permission:** the undo needs "Delete issues" in the project. If Jira refuses, the panel says so and the requests stay listed.
- **Ages and people differ from the prototype:** every sample request is "today", the reporter is whoever clicked (the prototype's reporter is in the description), and participants are 0. Room notes aren't loaded.
- **Project key renamed after loading:** the batches are keyed by project key, so Remove won't find them. The requests can still be found with `labels = office-map-sample`.
