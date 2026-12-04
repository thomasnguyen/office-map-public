# 02-browser-session: Save a logged-in browser session for screenshots and judge-path tests

Owner step, one time: run `node app/e2e/save-session.mjs` (written in 03), log in to the dev site in the window that opens, close it. The session is saved to `factory/state/auth.json` (gitignored).

Done when:
- `factory/state/auth.json` exists.
