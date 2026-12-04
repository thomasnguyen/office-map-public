# Brief 03 proof: judge-path test

## What's built
- `app/e2e/save-session.mjs [--site dev|demo]`: opens a headed Chromium at Office Map's queue page. The owner logs in. When the window closes (or Enter is pressed in the terminal), it writes the session to `<main repo>/factory/state/auth.json` (mode 600, gitignored) and prints only the cookie count.
- `app/e2e/judge-path.mjs --out <dir> [--site dev|demo]`: loads that session, opens the queue page and finds the frame that holds the 3D canvas (the Forge iframe on Jira). It waits for the floor tabs, the "Sample data" tag and the first fps reading, then takes 4 numbered 1440x900 shots: Level 1, Level 2, Both floors, back to Level 1. It also writes `summary.json`.
  - Exits 1 on: a failed step (missing canvas or tab), a redirect to an Atlassian login page (expired session), or an error from the Office Map frame. That means a console error logged by the frame, or an uncaught exception or unhandled rejection whose script is on the frame's origin. Exceptions come from `context.on('weberror')`, which gives the script URL even when a string is thrown rather than an Error. A "Failed to load resource" error counts as the app's when the app frame made that request, even on another origin. The script records the requesting frame of every response at 400 or above and every failed request.
  - Console errors from Jira's own page are counted but don't fail the run. Jira logs its own errors, which would make the check fail every time. `--strict` makes them fail the run too.
  - No `auth.json`: it prints where it looked and the login command, then exits 0 with no shots.
- `app/e2e/selftest.mjs`: proves the above without a login (see below).
- `app/e2e/lib.mjs`: reads `devSite`/`demoSite` from `factory/config.local.json` and the app id from `manifest.yml`. From a lane, it resolves `auth.json` to the main repo.
- `playwright` 1.65.2 added to devDependencies. Scripts: `npm run e2e:browsers | e2e:session | e2e:judge | e2e:selftest`.

## Proven
- `node --check` passes on all four files in `app/e2e/`. `npm run typecheck`, `npm run build` and `forge lint` ("No issues found") pass.
- No-session path: `node app/e2e/judge-path.mjs --out /tmp/jp` printed `No saved login at factory/state/auth.json` and exited 0 (`judge-path-selftest/no-session-run.log`).
- Local self-test, `node app/e2e/selftest.mjs`: SELFTEST PASS, 7 of 7 cases (`judge-path-selftest/selftest.log`). It serves the real built app on 127.0.0.1 inside an iframe on a localhost "host page" (different origin, like Jira and the Forge CDN). The host page always logs one console error of its own.
  1. Clean app in iframe: exit 0, 4 screenshots, the host error counted but not failed.
  2. Same with `--strict`: exit 1, the host error named.
  3. App frame logs a console error: exit 1.
  4. App frame throws a string: exit 1.
  5. App frame loads an image that 404s on another origin (the host's): exit 1, the URL named.
  6. Page with no canvas: exit 1, "no visible 3D canvas in any frame".
  7. No auth file: exit 0, 0 screenshots.
  Cases 3 to 6 must also print the expected error text, so a crash for another reason doesn't count as a pass.
- The self-test doesn't cover unhandled rejections, Errors thrown with `new Error`, or a 404 on the app's own origin. The review's scratch harness (`/tmp/jp-tiebreak/harness.mjs`) covers them: run against this lane, all four exited 1, but that harness isn't part of the lane.
- Screenshots from case 1: `judge-path-selftest/01-queue-page-office-map.png` … `04-back-to-level-1.png`, plus `summary.json`. The map is 640px tall by design (`forge.css` fixes the height for Jira's iframe), so the bottom of each 900px shot is white.
- Headless fps is 3 to 21. That's software WebGL (SwiftShader), not a real-site number.

## Not proven yet: waits on the owner's login
The "Done when" line that needs the real site (`node app/e2e/judge-path.mjs --out /tmp/jp` writes at least 2 screenshots of the real site) is **not done**. There is no session yet. I didn't log in or take cookies from any browser. Owner, from the repo root:

```
cd .
(cd app && npm install && npm run e2e:browsers)        # once
node app/e2e/save-session.mjs --site demo               # log in, wait for the map, close the window
node app/e2e/judge-path.mjs --site demo --out /tmp/jp   # expect PASS and 4 screenshots
```
Use `--site dev` once the dev site's Jira Service Management has finished activating.

## Unknowns
- The queue page URL is built from the app id and the environment id `a17abc89-…` in brief 01's working demo URL, with project key `FAC`. On the demo site, that rebuilds exactly the URL the coordinator gave. Whether the dev site has a `FAC` project is unknown. `--project <KEY>` or `--url <page>` overrides it.
- Selectors on Jira itself haven't been tried. The script only needs a visible `<canvas>` in some frame plus the app's own tabs, and a redirect to `id.atlassian.com` is reported as an expired session.
- How long an Atlassian session lasts in `auth.json` is unknown. When it expires, run save-session again.
