# 45-agent-wiring: New agent pins land live, and the chat drives the camera

Needs 43 and 44 merged. Owner's call, 2026-12-05.

Files you own: `ui/Queue.tsx`, `ui/AgentChat.tsx`, `agent/*`, `forge.ts`, `data/jira.ts`. Use `playAgentCue` from
`store.ts`; don't change the scene.

1. **Live:** while the queue page is visible, check for new requests every 3 s (stop when hidden). A new request with
   `placedBy: "agent"` plays `{kind: 'land', ...}`; `repeat` from the shared insights rule.
2. **Note card:** the request's panel shows the agent's internal comment typing in once, with "Office Map agent".
3. **Chat → tour:** when a chat answer names rooms (get-repeat-problems, get-open-requests, place-on-map), play
   `{kind: 'tour', stops}` in the order named. "What's going on upstairs?" works from the conversation starters.

Done when: on the demo site (env lock, census, Sample-labelled test request deleted by key) a plain-text help center
request lands on an already-open queue page with no reload (screenshot sequence + time), and the chat question tours
the rooms (screenshots). Test ids: `om-agent-note`, `om-chat-tour`.

Coordinator note (from the 43 review): the create trigger now waits about 3 s for the help center's map spot before
the agent places by text. If the portal's spot arrives later, it must replace a spot with `placedBy: "agent"` (never
a human-placed one). Add that, with a unit test. The 25 Sample requests on FAC (FAC-1654..1678) are the demo site's
intended sample office; leave them.
