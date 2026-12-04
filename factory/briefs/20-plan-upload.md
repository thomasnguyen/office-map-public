# 20-plan-upload: Upload a floor plan; the rooms come back traced

Builds on 19's room builder. In the builder, "Upload a floor plan" takes a PNG, JPEG or one-page PDF. A vision model traces the rooms (rectangles, names where the plan has labels, a guessed kind) and doors, scaled to the footprint the admin enters. The result opens in the builder as a draft for the admin to fix, never saved without their review.

- The model call needs a key and external egress from Forge: declare the external fetch permission in the manifest and keep the key in an encrypted Forge variable (`forge variables set --encrypt`). Never in code, logs or the repo. Setting the key is the owner's step; say exactly which command.
- Honest UI: "Traced automatically, check every room before saving." Show the uploaded image faintly under the grid so the admin can compare.

Done when:
- On the demo site, uploading a test floor-plan image gives a draft with roughly the right rooms in the builder (shot of the image beside the traced draft), the admin can fix and save it, and the 3D view shows it.

### Provider (owner's call, 2026-12-04)
Not Rovo. Use the owner's Cloudflare Workers AI through their `ai-proxy` Worker pattern, as PartySim does: an OpenAI-compatible `POST <AI_PROXY_URL>/v1/chat/completions` with `Authorization: Bearer <AI_PROXY_TOKEN>`, model `@cf/meta/llama-4-scout-17b-16e-instruct`, the plan image as a `data:` URL in an `image_url` part, and the room schema passed for guided JSON (see `../../ai-proxy/README.md` and PartySim's reader: `../../hauntplan-kiro/convex/planReaderProxy.ts`, `planReaderPrompt.ts`, `scripts/plan-reader-eval.mjs`). Learn from PartySim's prompt, its repair try, and its coercion of small-model output (duplicate rooms, a box around the whole house). Read the URL and token from Forge environment variables `AI_PROXY_URL` and `AI_PROXY_TOKEN` in the backend resolver only (never the browser); external fetch permission for the proxy's host in the manifest. Put the provider behind one small adapter so a mock serves local work and unit tests. The coordinator deploys a dedicated `officemap-ai-proxy` Worker and sets the variables once the owner approves; until then, prove it locally with the mock and say the real-site run waits on that.


### Coordinator note (2026-12-04T14:45)
Merged: gate PASS. Provider: the owner's Cloudflare Workers AI via the dedicated officemap-ai-proxy Worker (owner approved 2026-12-04); the token is an encrypted Forge variable in development only. Eval on 3 synthetic plans: rooms 7/9, 8/8, 8/11; positions rough; depth guessed too deep; doors often skipped. Production needs the same variables set with -e production.
