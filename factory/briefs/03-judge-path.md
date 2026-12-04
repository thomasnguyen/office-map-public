# 03-judge-path: Judge-path test: install-to-demo click-through with screenshots on the dev site

- `app/e2e/save-session.mjs`: opens a headed Chromium (Playwright) at the dev site; saves storage state to `factory/state/auth.json` when the owner closes the window.
- `app/e2e/judge-path.mjs --out <dir>`: with that session, opens the Office Map queue page, waits for the 3D canvas, and takes numbered 1440x900 screenshots of each step a judge would take. Exits 1 on any console error or missing element. If `auth.json` is missing it prints that and exits 0 with no shots (so the check doesn't block before the owner logs in).
- Use Playwright from `app/` devDependencies.

Done when:
- `node app/e2e/judge-path.mjs --out /tmp/jp` runs; with a session it writes at least 2 screenshots of the real site.


### Coordinator note (2026-12-04T03:15)
The 'with a session it writes at least 2 screenshots of the real site' half of Done when depends on brief 02 (the owner's one login, a human row that doesn't hold up the queue). Reviewers judge it by the local self-test (built app in a cross-origin iframe) and the no-session path. The real-site run is owed after 02: node app/e2e/judge-path.mjs --site demo --out /tmp/jp. The dev-site project key FAC is unverified.


### Coordinator note (2026-12-04T03:22)
Review round 1: opus PASS; astra FAIL (host-page console errors ignored by default); fable tie-break FAIL: keep the app-scoped default and --strict, but two app-frame errors exit 0 (non-Error throw or rejection; a failed request on another origin from the app frame). Worker sent back once with the fable fix. For the lead: after 02 the scripted judge-path check runs with the default --site dev and project FAC (unverified); if the login is saved on the demo site, factory/checks.mjs may need --site demo.


### Coordinator note (2026-12-04T04:32)
Real-site run owed after 02 is done (2026-12-04 04:31 UTC): judge-path --site demo PASSED with 7 screenshots of the real site; 10 host-page console errors from Jira, not counted (app frame clean). Shots: factory/state/runs/2026-12-04T04-31-real-site-judge-path/.
