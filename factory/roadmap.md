# Roadmap

Statuses: `gate` (owner does it; everything below waits), `human` (owner does it; doesn't hold up the queue), `queued` (waits for every row above to be done), `ready`, `running`, `done`, `blocked` (two failed reviews: needs a human), `skipped`.

| id | status | tags | title |
|---|---|---|---|
| 00-accounts | done |  | Atlassian account, dev site, API token, forge login, Rovo demo site |
| 01-forge-hello-3d | done | hard | Forge app: the prototype's 3D office on a JSM queue page, deployed to the dev site |
| 03-judge-path | done |  | Judge-path test: install-to-demo click-through with screenshots on the dev site |
| 02-browser-session | done | | Save a logged-in browser session for screenshots and judge-path tests |
| 04-requests-and-pins | done |  | Real JSM requests on the map; pin spots stored as issue properties |
| 05-sample-office | done |  | "Load sample office" button for an empty judge site |
| 06-help-center-report | done |  | Help center: report by clicking the map, with the already-reported check |
| 07-room-notes | done |  | Room notes: resolve, draft, approve, and show them everywhere |
| 14-feature-map | done |  | Feature map and drive script, so agents get around the app fast |
| 08-rovo-agent | done | needs-claude hard | Rovo agent "Office Map agent" with read and write actions |
| 09-automation-note | done |  | Rovo in Automation: an internal note on new requests (read-only actions) |
| 10-confluence-guide | done |  | Confluence macro: the live office guide with known issues |
| 11-design-pass | done | ui | Design pass on the real app against the prototype |
| 15-scene-polish | done | ui | The 3D office, ten times more appealing and still professional |
| 16-judge-path-restore | done |  | The test robot leaves real requests as it found them |
| 12-readme-devpost | done | docs | README and Devpost story drafts in the owner's voice |
| 13-video-script | done | docs | Three-minute video script from the tour, for the owner to rewrite aloud |
| 17-research-framing | done | docs | Tell the story from the research, honestly |
| 18-sales-pitch | done | docs | Pitch it the way we would sell it to a company |
| 19-room-builder | done | ui hard | Your own office, drawn in two minutes |
| 20-plan-upload | done | hard | Upload a floor-plan image; AI traces the rooms for the builder |
| 21-sample-as-requests | done |  | Sample requests are real help-center requests |
| 22-scene-nine | done | ui | The 3D office, to a 9 |
| 23-readme-partysim | done | docs | The README, built like PartySim's |
| 24-perf | done | hard | Quiet when idle, instant when switching floors |
| 25-panels-clean | done | ui | The queue page, cleaner everywhere |
| 26-surfaces-clean | done | ui | Help center, Confluence guide and room builder, cleaner |
| 27-fable-review | done | ui | Fable reviews the whole app and fixes what it finds |
| 30-production | done | ops | Office Map on Forge production, with an install link |
| 31-space-picker | done | hard | Works on any service space, picked by an admin |
| 32-judges-doc | done | docs | The judges' setup doc |
| 33-fresh-site | done | hard | Install from the link on a fresh site and walk a judge's first 15 minutes |
| 34-fresh-rerun | done | | Fresh site: re-run what failed; chat fills only what it should |
| 35-judges-public | done | docs | The judges' steps where judges can read them |
| 36-one-click-tour | done | ui | One click to try it, and a tour inside the app |
| 37-tour-polish | done | ui | The tour lands in one click each |
| 37b-fresh-shots | done | ui | Guide screenshots from the fresh site (brief 37 item 6) |
| 38-create-space | done | ui hard | No service space? Office Map makes one |
| 39-preview | done | ui | A no-install preview of the 3D office |
| 40-shot-script | done | | Every Devpost screenshot from one command |
| 41-devpost-sim | done | ui docs | Draft the whole Devpost in a simulator tab, PartySim style, all loops |
| 42-impact-research | done | docs | Potential impact, with sources |
| 43-agent-places | running | hard | The agent puts a new request on the map by itself |
| 44-agent-scene | running | ui | The map shows what the agent did |
| 45-agent-wiring | queued | ui | New agent pins land live, and the chat drives the camera |
| 46-agent-shoot | queued |  | The agent beat from one command |
