# 01-forge-hello-3d: Forge app: the prototype's 3D office on a JSM queue page, deployed to the dev site

The riskiest unknown first: does the 3D map run well inside a Forge Custom UI iframe on a real site?

- Create the Forge app in `app/` (Custom UI, React + Vite, TypeScript). Module: `jiraServiceManagement:queuePage` titled "Office Map". Keep the manifest minimal.
- Port the 3D scene from `../office-map-poc/src/scene/` and the sample office from `../office-map-poc/src/data/office.ts` with the sample tickets. No Jira data yet; sample data is fine.
- `app/package.json` scripts: `typecheck`, `build` (builds the Custom UI into the resource folder), `test` (can be a placeholder that passes).
- Deploy to development and install on the dev site (`forge install --non-interactive --site <devSite from factory/config.local.json> --product jira`; if install needs a human, say so).

Done when:
- `forge lint` passes, `npm run typecheck` and `npm run build` pass in `app/`.
- `forge deploy -e development` succeeds.
- The report states the installed URL of the queue page, or the exact human step still needed.
- Frame rate note: the report states whether the scene renders and roughly how smooth it is, from a screenshot or the deploy logs. Unknown is allowed but must be said.


### Review round 1 (2026-12-04T02:41)
- opus: FAIL. 1) Get the app registered: run `forge register` (or `forge create`) so manifest.yml has a real app id. If that needs a human to create a Developer Space first, stop and write the exact steps in the report: where to create the space, the `forge register` command to run in app/, then `forge deploy -e development` and `forge install --non-interactive --site <devSite> --product jira`. 2) Once the id is real, rerun forge lint and `forge deploy -e development` and attach the passing output. 3) Install on the dev site and give the queue page URL. 4) Write the report with a frame-rate note: take a screenshot of the scene inside the JSM queue page, or say plainly that smoothness is unknown and why. If the app/proof PNGs are local-only renders, say so. 5) Run on Node 22 or 24 to clear the Forge CLI Node version warning. None found. The diff only adds files under app/. Possible scope creep beyond the brief (insights.ts, notes.ts, Notes.tsx, Note.tsx, a 2117-line styles.css) was not reviewed for honesty rules because the diff was truncated.
- astra: FAIL. Register the app and replace the placeholder ID, then obtain passing Forge lint and development deployment results. Install on the configured dev site and report the queue-page URL, or document the exact human step blocking progress. Supply screenshots for visual review and explicitly report rendering and smoothness, marking unverified observations unknown. 
- check "forge lint" failed:

```
Rerunning the command with --verbose may give more details.

Warning: Forge CLI supports Node.js 22.x or 24.x.
Unsupported Node.js versions are not guaranteed to work correctly.


Error: Your app could not be found. Make sure the app details in the manifest.yml file are correct before trying again.
```
- check "deploy to dev" failed:

```
Rerunning the command with --verbose may give more details.

Warning: Forge CLI supports Node.js 22.x or 24.x.
Unsupported Node.js versions are not guaranteed to work correctly.


Error: Your app could not be found. Make sure the app details in the manifest.yml file are correct before trying again.
```

### Lead's note (2026-12-04 02:55 UTC)
- The lead created the Developer Space "Office Map" (id 5f54123b-2eb1-41d5-a1b2-15131f02a39a) and ran `forge register`; the manifest now has the real app id. Committed on this branch.
- The lead ran typecheck, build, `forge lint` (no issues), `forge deploy -e development` (deployed, eligible for Runs on Atlassian) and installed on both sites.
- The dev site's Jira Service Management is still activating (only jira-software is licensed so far), so the queue page was verified on the demo site instead: https://one-atlas-mxlo.atlassian.net/jira/servicedesk/projects/FAC/queues/apps/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df/a17abc89-b8b4-40ce-854f-047c3e4d5449 . The 3D office renders there: `app/proof/demo-site-queue-page.png`.
- Remaining for the builder: make sure the checks pass in this lane, note the frame rate if you can measure it, and finish. Don't re-register or re-create the app.


### Review round 2 (2026-12-04T02:48)
- opus: FAIL. 1) Let the scene run for a few seconds on the demo-site queue page until the fps counter shows a number, then re-screenshot. Write a short report (for example app/proof/REPORT.md, or the lane report) with: the queue page URL; the dev-site human step (wait for JSM activation, then `forge install --non-interactive --site <devSite> --product jira`); whether the scene renders (yes); and the measured fps with the machine and browser. If the counter never settles, say plainly that smoothness is unknown and why. 2) Add right inset to the floor switcher (or move it) so the Rovo button doesn't cover 'Both floors', and re-screenshot to confirm. Don't re-register the app. The Level 1 / Level 2 / Both floors switcher sits at the bottom right. The host's floating Rovo button covers its right end, and 'Both floors' is clipped. In the iframe the switcher needs right padding (about 80px) or should move left or up. Not a removal of anything, but it is a layout overlap on the shipped page.; Scope beyond the brief (insights.ts, notes.ts, Notes.tsx, ui/Note.tsx, a 2117-line styles.css) could not be reviewed for honesty rules because the diff was truncated. Copy lint reported clean.
- astra: FAIL. Finish the report with rendering evidence and explicitly mark real-site smoothness unknown unless measured; distinguish mock-frame measurements. Reposition the floor selector clear of the Atlassian launcher and capture updated real-site proof. app/proof/demo-site-queue-page.png shows the floating Atlassian launcher overlapping the right edge of the Both floors control.


### Lead's note 2 (2026-12-04)
- Frame rate measured on the real site: 120 fps (`app/proof/demo-site-queue-page-120fps.png`, `app/proof/REPORT.md`).
- One thing left to build: move the floor switcher so Atlassian's Rovo launcher (a round button fixed at the bottom-right of every Jira page, about 64px square, 24px from the edges) never covers it. Bottom-left of the map, beside the "Sample data" tag, is fine. Rebuild, `forge deploy -e development`, and note it in REPORT.md.


### Review round 3 (2026-12-04T02:58)
- opus: PASS. Nothing blocks this. Before closing: take one real-site screenshot of the queue page to confirm the floor switcher at the bottom left is clear of the Rovo launcher. Change the version in REPORT.md to 2.4.0. Commit the uncommitted changes. None found in the visible diff. Only files under app/ are added, the floor-switcher fix is CSS layout only (`.map-foot` in forge.css), and copy lint is clean.; Not proven: there is no new screenshot of the moved floor switcher. The CSS is sound (left 14px, right 104px, wraps instead of overflowing, so it stays clear of the 64px launcher 24px from the edge). REPORT.md honestly says the real-site screenshot is still owed.; Small inaccuracy: REPORT.md says the deploy was app version 2.3.0, but the latest deploy check shows 2.4.0.; Scope beyond the brief (insights.ts, notes.ts, Notes.tsx, ui/Note.tsx, a 2117-line styles.css) could not be checked against the honesty rules because the diff was truncated. Copy lint is clean.
- astra: FAIL. Capture the deployed queue page with the moved floor switcher and Rovo launcher visible, verify all controls are unobstructed, and update REPORT.md with that evidence. Visual verification remains unresolved: both real-site screenshots show Rovo overlapping 'Both floors'. The source moves the switcher left, but REPORT.md explicitly confirms there is no screenshot of that fix.
- fable (tie-break): FAIL. No code change is expected. 1) Someone with a browser (the lead, as for the 120 fps shot) opens the demo-site queue page on the current deploy and saves a screenshot to app/proof/ showing the floor switcher at the bottom left, beside 'Sample data' and the fps tag, with the Rovo launcher clear of every control. 2) Update REPORT.md: cite that screenshot, remove the 'Not yet proven' line, and correct the version to 2.4.0. 3) Commit the working tree. If the screenshot still shows any overlap or wrapping problem, fix `.map-foot` and repeat. The floor switcher overlap is not shown fixed. The newest real-site screenshot (demo-site-queue-page-120fps.png) still has the switcher at the bottom right with the Rovo launcher covering the end of 'Both floors'. The fix exists in source and was deployed, but no screenshot shows it, and REPORT.md says so itself. A layout overlap on the shipped page is a FAIL until a screenshot shows it gone.; The CSS fix reads correctly: `.map-foot` in forge.css is anchored left 14px with right 104px and wraps, and `.map-foot .floorbar { position: static }` cancels the old `right: 14px; bottom: 14px` from styles.css. App.tsx puts the floor bar and the 'Sample data' / fps tags in that one row. I expect the next screenshot to pass.; REPORT.md says the floor-switcher deploy was app version 2.3.0; the deploy check shows 2.4.0.; The builder says its changes are uncommitted. I could not confirm this because `git status` was blocked in this lane.; Files beyond the brief (insights.ts, notes.ts, Notes.tsx, ui/Note.tsx, most of the 2117-line styles.css) are not mounted by App.tsx, which renders only the scene, the floor bar and the fps tag. I did not check them against the honesty rules; copy lint is clean.

