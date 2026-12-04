# 05-sample-office: "Load sample office" button for an empty judge site

Judges install on an empty site. One button creates the sample office's requests (from `../office-map-poc/src/data/tickets.ts`) in the site's Facilities project, with spots and a few resolved ones, labelled "Sample" in their summary or a label. A second button removes exactly what it created.

Done when:
- On the dev site, one click makes the map look like the prototype's sample office; undo removes only those requests.


### Coordinator note (2026-12-04T04:27)
Real-site evidence without the owner's login: 05-demo-site-load-button.png (Paseo browser, demo site, app 4.0.0) shows the 'Load sample office' button and its explanation ('25 made-up requests in FAC, each labelled sample, that you can remove in one click') under the 21 real FAC requests. Clicking load and undo on the real site waits on brief 02, then: node app/e2e/judge-path.mjs --site demo --sample-office --out app/proof/05-judge-path-demo (expect 21 real requests before and after). Reviewers judge that half by the unit tests (create, the undo-only-what-it-created guarantee), the manifest, the dev deploy and the judge-path self-test.


### Coordinator note (2026-12-04T04:30)
Review round 1: opus FAIL, astra FAIL (double). Undo safety: label check bypassed when record.labelled=false (client-set); concurrent loads orphan a batch (50 created, 25 recorded); rollback ignores DELETE failures and claims success; operation errors cleared on refresh; the confirm copy overstates the checks; FAC-137 lost its Kitchen room (breaks the 3-ticket plumbing cluster). Worker sent back once with all six fixes. A second double FAIL blocks the brief.


### Coordinator note (2026-12-04T05:01)
Review round 2: opus PASS; astra FAIL (rollback deletes skip the read-back; a label-refused rollback forgets labelled leftovers); fable tie-break PASS: finding 1 can't touch a real request; finding 3 is real but rare, with a one-line fix verified on a copy. Majority PASS. The worker applies fable's one-line follow-up (sample.ts:289 keep = left), a test, the report sentence and the 'one click' copy before merge.
