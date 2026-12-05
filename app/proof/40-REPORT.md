# Brief 40: every Devpost screenshot from one command

Run on 2026-12-04 (local Mac, headless Chromium, 2x DPR, 1440x900 window).

| Command | Result | Time | Log |
|---|---|---|---|
| `npm run build:preview && npm run shots` | 13/13 (10 PNGs, 2 GIFs at 1.5 and 2.0 MB, Rovo copied from `08-rovo-aircon-harbour.png`) | 55 s (3 at a time) | `40-shots-preview.log` |
| `npm run shots:site` (demo site, env lock taken and released) | 4/4 | 82 s | `40-shots-site.log` |
| `node e2e/shots.mjs --gallery` | wrote `docs/devpost/gallery.md` and synced the story's captions | <1 s | |
| `node factory/checks.mjs .` (gate) | pass: typecheck, build, forge lint, 169 unit tests, deploy, judge path, help center, copy lint | | |

Images: `docs/img/devpost/01…17` (15 PNGs, 2 GIFs). The story uses 14 of them, one per feature section, with the both-floors GIF under the tagline. All 17 are in `docs/devpost/gallery.md`. Gallery order and captions: `docs/devpost/gallery.md`.

**The privacy check worked on the first site run.** All four Jira and Confluence shots were refused: Atlassian's header carries the signed-in account's email address as screen-reader text. `snap:` now blanks email and site-name text in the host page only (never inside Office Map's frame, where a hit still refuses), reads every frame again, and only then saves. The second run passed. Nothing was saved from the refused run.

**Reads only on the site.** `shots:site` opens the queue page, the help center form (never sent), the Confluence guide and Apps › Office Map. It writes nothing, so there's nothing to restore.

**What the demo site showed:** the sample office was already loaded there (25 sample requests, status "To Do" on that site's workflow), so 01 and 08 show sample requests. 13 (Apps page in Jira) lists 11 service spaces; "Create a Facilities space for me" only shows when a site has none, so 14 shows it on the preview's `?home=empty`.

**Unknown / for a human:** Devpost's image gallery is uploaded by hand, in the order of `gallery.md`. The story's "Your own office" paragraph replaced an outdated "Not yet: your own floor plan" line (the builder and upload shipped in briefs 19 and 20); the owner should read it.

## Story pass (orchestrator addition)

| | Before | After |
|---|---|---|
| Words (prose: URLs and image markup left out) | 2,413 | 2,137 |
| Images | 5 | 14 (incl. 2 GIFs) |

The orchestrator counted 2,484 words before; my counter leaves out URLs, so it reads lower.

- GIFs come from the script: `"gif": true` entries film Chrome's screencast on the Mac's GPU, and ffmpeg makes the GIF. Under the software renderer it was ~6 fps, so GIFs use `--gpu`.
- Fixed: "Not yet: your own floor plan" is now a short "Your own office" section with the traced-plan shot. The DRAFT "What's next" line about loading a plan is now "Trace more real floor plans". Added the fresh-site sentence (brief 37b). "Add me returned a 404" now says sample requests go through JSM's request API, which `data/sample.ts` does. "Tests: 81" is now 169.
- Added: Try it and the tour, Create a Facilities space for me, the preview link, each with a shot.
- Trimmed: Inspiration to about 175 words (three claims, every source kept), the agent section to about 150, "What it does", the queue, the help center, Challenges (dropped the panel-loading bullet). Room notes got the Harbour example. "Why not a separate facilities platform" is unchanged. Copy lint: clean.
- Dropped from the story: the old `automation-note.png` image and "The app makes no outside calls" (I couldn't confirm it still holds with floor-plan tracing).
