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
