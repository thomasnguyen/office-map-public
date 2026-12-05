# 46-agent-shoot: The agent beat from one command

Needs 45 merged. Owner's call, 2026-12-05.

Files you own: `app/e2e/*`, `docs/feature-map.md`.

1. `node app/e2e/agent-beat.mjs --site demo`: takes the env lock, runs census, opens the queue page, files
   "Sample: the sink upstairs is leaking again" in the help center as plain text, waits for the land, opens the
   request's note, asks the chat "What's going on upstairs?", records each step at 1440x900, deletes the test request
   by key, runs census again, releases the lock.
2. Add the land and the tour to `app/e2e/shots.json` as a Devpost loop (test ids only).
3. A feature-map entry for the beat.

Done when: two clean runs in a row, census equal both times, takes in `app/proof/46-takes/`, the loop in
`docs/img/devpost/loops/`.
