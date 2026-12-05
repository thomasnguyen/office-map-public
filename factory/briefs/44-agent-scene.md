# 44-agent-scene: The map shows what the agent did

Owner's call, 2026-12-05: when the agent places a request, the 3D office makes it a moment; when someone asks the
agent about rooms, the camera visits them. Calm and at home in Jira, but this is the beat people remember.
Read `.claude/skills/eye-candy` and run it through `design-lead`; check perf with the `perf` skill.

Files you own: `app/static/office-map/src/scene/*` and `store.ts` (the agentCue slice only).

Contract (others build on it, keep it exact):
```ts
export type AgentCue =
  | { kind: 'land'; key: string; roomId: string; floor: FloorId; repeat: boolean }
  | { kind: 'tour'; stops: string[] }
agentCue: AgentCue | null
playAgentCue(cue: AgentCue): void   // the scene clears it when done
```

1. **Land:** camera eases to the room, the pin drops in with a short light beam and a ripple on the floor, a small
   label "Placed by Office Map agent". If `repeat`, the office turns to glass and the pipe to the stacked room glows,
   holds about 3 s, then settles back.
2. **Tour:** the camera visits each stop in order (existing Focus), about 1.5 s each, glass at stacked stops, then
   returns to where it was. Any user drag cancels it.
3. **Dev hook:** the preview takes `?cue=land:<roomId>` and `?cue=tour:<a>,<b>,<c>` so it can be shot without Jira.
4. Reduced motion: cut to the end state, no flight.

Done when: preview shots of land (with repeat) and tour, a 3 s loop of each in `app/proof/`, idle frame budget held
(perf skill numbers in REPORT.md), test ids on the label (`om-agent-placed`).
