# 03-judge-path: Judge-path test: install-to-demo click-through with screenshots on the dev site

- `app/e2e/save-session.mjs`: opens a headed Chromium (Playwright) at the dev site; saves storage state to `factory/state/auth.json` when the owner closes the window.
- `app/e2e/judge-path.mjs --out <dir>`: with that session, opens the Office Map queue page, waits for the 3D canvas, and takes numbered 1440x900 screenshots of each step a judge would take. Exits 1 on any console error or missing element. If `auth.json` is missing it prints that and exits 0 with no shots (so the check doesn't block before the owner logs in).
- Use Playwright from `app/` devDependencies.

Done when:
- `node app/e2e/judge-path.mjs --out /tmp/jp` runs; with a session it writes at least 2 screenshots of the real site.
