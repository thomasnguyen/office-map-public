SPEED MODE: this is a hackathon entry. What matters is that it looks like the prototype (../office-map-poc/) and works on the real site. Skip exhaustive edge cases and big test suites; a few unit tests are enough. Aim for about 30 minutes.

Standing context:
- On main: the queue page with real requests and pins (`app/static/office-map/`, `data/jira.ts`, `store.ts`), the sample office load and undo (`data/sample.ts`), the help-center report panel with a permission-checked "Add me" (`app/src/portal.js`), and the judge-path e2e test (`app/e2e/judge-path.mjs`, with `--site demo`, `--sample-office`, `--portal`). Build on these; don't fork them.
- Room notes live in Forge KVS under `notes:<roomId>` as a JSON array of `{ id, roomId, text, author, fromKey, createdAt, approved }`. Only `approved: true` notes are shown. The resolvers `getRoomNotes` and `listNotes` are in `app/src/notes.js`.
- Prove it on the demo site (`demoSite` in factory/config.local.json, Facilities project FAC); the dev site's JSM still isn't usable. The owner's login is saved at factory/state/auth.json. Never print or copy it. Add your brief's real-site steps to judge-path behind a flag, and keep its screenshots.
- Real data is sacred. Label anything you create ("Sample:" in the summary, the `office-map-sample` label). Delete only what your run created, by key. Never touch real requests, pages or notes.
- Other lanes deploy to the same development environment. Right before your real-site run, `forge deploy -e development`, then run straight away. If the page shows UI that isn't yours, redeploy and rerun once.
- Forge on Node 24: export PATH=/opt/homebrew/opt/node@24/bin:$PATH. Deploy to development only. New scopes → `forge install --upgrade --non-interactive --site <site> --product jira -e development` (add `--product confluence` installs where needed). If a consent click is needed, say so.
- Proof goes in `app/proof/<id>-REPORT.md` and `app/proof/<id>-*`, in <lane>. Don't run git.
