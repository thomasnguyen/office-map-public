# 20-plan-upload: upload a floor plan, the rooms come back traced

Run on Dec 4, 2026. Demo site `one-atlas-mxlo.atlassian.net`, development environment, app version 13.0.0.

## What's built

- In the room builder, **Upload a floor plan** takes a PNG, JPEG or one-page PDF. The PDF is drawn with pdf.js, loaded only when someone picks a PDF. The admin types the building's width and can leave the depth empty, so it follows the drawing.
- The picture is shrunk to fit under Forge's 200 KB async event limit. `startPlanTrace` checks the caller may save the office plan (admins and the project's agents), then queues the job. A queue consumer (`plan-trace`, `timeoutSeconds: 180`) calls the proxy. It runs in a queue because a UI resolver only gets 25 s. The page polls `planTraceStatus`, and a finished trace is handed over once and then deleted from KVS.
- Provider: the owner's `officemap-ai-proxy` Worker, `POST /v1/chat/completions`, `@cf/meta/llama-4-scout-17b-16e-instruct`. The image goes in as a `data:` URL, the room schema goes in for guided JSON, and there's one repair try without guided JSON. All of it sits behind one adapter: `proxyAdapter` in `src/planTrace.js`, with `mockAdapter` for tests and the local preview. `AI_PROXY_URL` and `AI_PROXY_TOKEN` are read only in the backend. The token is never logged, and it's scrubbed from error text (unit tested). The manifest adds `external.fetch.backend: officemap-ai-proxy.corgi-quest.workers.dev`.
- Clean-up, following PartySim's reader (`shared/planTrace.js`): code fences and trailing commas are forgiven. Duplicate rooms, the box around the whole building, and balconies or terraces are dropped. Overlaps are trimmed, smallest room first. Rooms snap to the builder's 0.5 m grid. Kinds come from names first ("Gents WC" is bath), then from the model's guess, then from size. Doors go on shared walls, plus a front door.
- The result opens through the builder's own `loadDraftPlan()` and `checkPlan()`; the model and the validation aren't forked. It opens as an unsaved draft: "Traced automatically, check every room before saving." The uploaded picture shows faintly under the grid, room tints go translucent so it shows through, and a "Show the floor plan" toggle hides it. A traced room whose id the office already has (Reception is `l1-reception`) keeps that id, so requests placed there stay placed. The rest are fresh: their ids follow their names until the first save.

## Done when: proven on the demo site

`node app/e2e/drive.mjs --site demo queue office:open office:upload:mill-street.png@30 shot:… office:fix shot:… office:save shot:…`

```
ok   office:upload: 11 rooms, 5 doors traced from mill-street.png in 17.2s (unsaved draft): Reception, Meeting room 1, Meeting room 2, Office, Kitchen, Bathrooms, Corridor, Open office, Phone booths, Print room, Boardroom
ok   office:fix: Meeting room 1 (l1-meeting-room-1) is now "Training room" (l1-training-room), a quiet room
ok   WROTE office:save: saved the office plan (11 rooms); the map shows 11 rooms
```

- `20-site/0-image-beside-draft.png`: the uploaded picture beside the traced draft on the site
- `20-site/1-traced-draft.png`: the draft over the faint picture
- `20-site/2-fixed.png`: after the fix
- `20-site/3-saved-3d.png`: the queue page's 3D office after Save, with "Training room"
- `20-site/4-…`, `5-…`, `6-pdf.png`: the other two test plans and the one-page PDF, each cancelled without saving
- `20-site/7-after-reset.png`: `office:reset` ran. The demo site is back on the sample office ("nothing saved yet")

No Jira requests were created or changed. The only write was the office plan, and it has been reset.

## Eval: 3 test floor plans with ground truth

`e2e/plan-fixtures.mjs` draws them from known plans: the sample office's Level 1 (clean PNG), an invented 30 m corridor office with desks drawn in (PNG), and the sample's Level 2 as a poor scan (grey paper, blur, title block, JPEG q45). `e2e/plan-trace-eval.mjs` scores each run. A traced room matches a truth room when they overlap with IoU ≥ 0.3. Every provider runs the same `traceImage` and `traceRooms` code. Width is given; depth is left to follow the drawing.

| Provider | Plan | Rooms matched | Mean IoU | Names right | Doors (truth) | Depth m (truth) | Seconds |
|---|---|---|---|---|---|---|---|
| **Llama 4 Scout, on the demo site** | harbourside-level-1 | 7/9 | 0.56 | 5/7 | 9 (9) | 14 (12) | 13.3 |
| | harbourside-level-2-scan | 8/8 | 0.49 | 8/8 | 5 (7) | 14.5 (12) | 11.2 |
| | mill-street (the one-page PDF run) | 8/11 | 0.71 | 8/8 | 2 (11) | 18 (14) | 15.4 |
| Claude Sonnet 5.5 via the CLI (same prompt) | all three | 28/28 | 1.00 | 28/28 | 27 (27) | exact | 6 to 8 |
| Mock (recorded Claude replies) | all three | 28/28 | 1.00 | | | | 0 |

Files: `20-eval/site/`, `20-eval/claude/`, `20-eval/mock/` (overlays: truth dashed green, traced blue, doors red; plus `summary.md`).

What this says, honestly:
- Scout always gets the room names and roughly where they are. It does not get the walls exactly. Mean IoU is 0.49 to 0.71, and it guesses the depth 2 to 4 m too deep, because its boxes run long down the page. That's a draft to fix, which is what the UI says. Typing the real depth in the upload dialog takes care of the depth.
- Scout often skips the `doors` pairs (2 of 11 on the PDF run), so the admin adds doors with the Doors tool.
- The PNG upload of mill-street on the site traced 11 rooms and 5 doors (the log above). Its draft file was overwritten by the PDF run of the same plan, so the eval row is the PDF's.
- The test plans are synthetic and clean. Claude reading them perfectly shows the prompt and the clean-up work. It doesn't mean real architects' plans will go as well. Nothing here was measured on a real company's plan.

## Local proof (no site, no model)

- `node app/e2e/upload-local.mjs app/proof/20-local --base http://localhost:5291/` with `npx vite --config static/office-map/vite.config.ts --port 5291`: **PASS, 11 checks**. Upload, traced draft, the honest line, the underlay, hide it, rename a fresh room (its id follows the name), save, the 3D office has the 11 rooms, Reset to sample, no page errors. The preview says on screen that recorded tracings stand in for the model.
- `20-local/5-pdf-picked.png`: a one-page PDF rendered by pdf.js in the dialog.
- `npm test`: 118 of 118 pass, 9 of them new in `test/planTrace.test.mjs`. They cover reply repair, coercion, the repair try, 401 → "isn't available", the proxy adapter's URL, bearer token and scrubbing, start → consume → status handed over once, the permission refusal, bad pictures, and `withTrace`.
- `npm run typecheck`, `npm run build` and `forge lint` are clean. Lint's one approval: the egress makes 13.0.0 a major version, acknowledged with `--approve MAJOR_VERSION_RULE` (development only), then `forge install --upgrade` for Jira and Confluence on the demo site. No consent click was needed.

## Still unknown or left

- Real company floor plans (photos of a printed plan, CAD exports with dimensions everywhere) haven't been tried.
- Two-floor plans drawn side by side: the prompt asks for the largest floor only. The admin uploads one floor at a time with "This plan is <floor>".
- `"Runs on Atlassian"` eligibility is lost while the app has egress (Forge says so on deploy).
- The app bundle grew by 444 KB for pdf.js. It's a separate chunk, loaded only when someone picks a PDF.
