# Brief 01 proof

- Queue page on the Rovo demo site: https://one-atlas-mxlo.atlassian.net/jira/servicedesk/projects/FAC/queues/apps/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df/a17abc89-b8b4-40ce-854f-047c3e4d5449
- Renders: yes. `demo-site-queue-page-120fps.png` shows the 3D office with sample pins inside the JSM queue page.
- Frame rate on the real site: the in-app counter read **120 fps** (MacBook Pro, Paseo browser, measured by the lead 2026-12-04).
- Dev site: installed; its Jira Service Management is still activating, so the queue page can't be opened there yet.
- Dev site human step: once JSM finishes activating, run `forge install --non-interactive --site <devSite> --product jira` in `app/` if the install doesn't show up on the queue page.
- Floor switcher fix (2026-12-04): it was at the bottom right, under Atlassian's Rovo launcher (about 64px round, 24px from the edges). It now sits at the bottom left in one row with the "Sample data" tag and the fps counter (`.map-foot` in `static/office-map/src/forge.css`). That row stops 104px short of the right edge, so nothing in it can reach the launcher's corner, and it wraps instead of overflowing. Rebuilt, `forge lint` clean, `forge deploy -e development` succeeded (app version 2.4.0).
- Proven on the real site (2026-12-04, coordinator, Paseo browser at 1280×1000): `demo-site-floor-switcher-clear.png` shows the Level 1 / Level 2 / Both floors switcher at the bottom left with the "Sample data" tag and the counter at 120 fps. The Rovo launcher sits alone at the bottom right and covers no control.
- Latest development deploy (coordinator gate run 2026-12-04T03-03-59): app version 2.5.0, same code as 2.4.0.

# Brief 03 proof: judge-path test

See `JUDGE-PATH-REPORT.md` and `judge-path-selftest/`. Short version: scripts built, local self-test passes 7/7, no-session path exits 0. The real-site run waits on the owner's login: `node app/e2e/save-session.mjs --site demo`, then `node app/e2e/judge-path.mjs --site demo --out /tmp/jp`.
