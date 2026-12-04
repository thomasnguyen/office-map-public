# 08 Rovo agent: report

Site: one-atlas-mxlo.atlassian.net (demo, the only one with Rovo), Facilities project FAC, development environment, app v8.

## What shipped
- `rovo:agent` "Office Map agent" with four conversation starters. The prompt asks for short answers, never a cause, "request participants" (never votes), and JSM status names.
- Ten `action` modules (manifest.yml) backed by `src/rovo.js`: get-repeat-problems, get-open-requests, find-matching-request, get-room-notes, draft-room-note, draft-contractor-brief (GET); create-request, save-room-note, save-confluence-page (CREATE); add-participant (UPDATE). Every Jira and Confluence call runs as the person asking (`asUser`). Room notes come from Forge KVS, approved ones only. The agent can only save drafts.
- An in-app chat panel on the queue page (`ui/AgentChat.tsx`, `agent/agent.css`, `agent/chat.ts`). It runs the same actions through the `agentAsk` / `agentRun` resolvers. Reads run straight away. Writes show a confirm card first. Where Rovo is enabled, the panel also offers "Open in Rovo".
- New scopes: `read:space:confluence` and `write:page:confluence`, for save-confluence-page. That made a major version. I upgraded the demo install for Jira and Confluence.

## Rovo chat on the demo site (real answers, sample office loaded)
Proof: `08-judge-path-rovo/05-07`, `08-rovo-what-keeps-breaking.png`, `08-rovo-aircon-harbour.png`, `08-judge-path-rovo/rovo-answers.json`.

**"What keeps breaking in the office?"**
> There are 3 repeat problems in the office from the last 90 days.
> Level 2 Bathrooms (Plumbing): 8 requests (6 on Level 2 and 2 directly below on Level 1). Bathrooms are usually stacked on the same pipes, so it is worth a plumber checking the drain stack.
> Level 1 Harbour (Heating & cooling): 4 requests. It is worth checking the room's air supply and thermostat zone.
> Level 1 Kitchen (Plumbing): 3 requests. It is worth a plumber checking the drain line rather than just clearing individual blockages.

**"The aircon in Harbour is freezing"**
> That looks already reported: FAC-521 "Sample: Harbour is freezing again" (Waiting for support, raised today). I can add you as a request participant so you get the same updates, instead of a second request.

Rovo's model dropped one hedge in the first answer. My action returns "may be one problem" for the stacked bathrooms, and Rovo left that phrase out. It still names no cause.

Without the sample office, FAC has no pinned repeat problems. In an earlier run, before I loaded it, Rovo answered "No rooms have had three or more facilities requests…" and "Nothing like that is open in Level 1 Harbour". Both were true but empty.

## In-app chat panel (same actions, no Rovo needed)
`08-judge-path-rovo/01-04`, `08-chat-panel-harbour.png`, `08-local-chat-panel.png` (vite, outside Jira):
- Both questions answered, with action chips (`get-repeat-problems GET`, `find-matching-request GET`).
- "Add me" (UPDATE add-participant) on FAC-521: "Added you as a request participant on FAC-521."
- "Sample: the chair in the Boardroom wobbles" → "Raise request" (CREATE create-request) raised FAC-527. It had the `office-map-sample` label, and I deleted it by key straight after. FAC-521 was deleted along with the sample office.

## Cleanup and real data
The run's sample office was removed through the app's own button. Open real requests were the same before and after (21, keys checked). No real request, page or note was touched.

## Honest gaps
- First live run of add-participant: HTTP 404. Sample requests are made with `/rest/api/3/issue`, so they have no request type, and the servicedesk participant API can't see them. I added a fallback through the "Request participants" field, and it worked in the passing run. Real help-center requests use the servicedesk API path.
- save-room-note and save-confluence-page are covered by unit tests only (`test/rovo.test.mjs`). I didn't run them live, so nothing new landed in KVS or Confluence.
- Rovo's confirm step for CREATE/UPDATE actions wasn't clicked in Rovo. The proof is read-only there.
- Runs 1 and 2 (`08-judge-path-rovo-run1/2`) failed. In run 1, the script's wait matched an earlier reply, and the 404 above showed up. In run 2, reopening the Rovo panel closed it. Both are fixed. Run 3 passed: 7 screenshots, 0 failed steps.

## Checks
`08-checks.log`: typecheck, build, 79/79 tests, forge lint clean. `08-deploy.log`, `08-install-upgrade.log`.
Rerun: `node app/e2e/judge-path.mjs --site demo --rovo --out <dir>` (take the env lock first).
