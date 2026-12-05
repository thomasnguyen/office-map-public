# 40-shot-script: Every Devpost screenshot from one command

Owner's call, 2026-12-05: more screenshots in the Devpost story, made by scripts so re-shoots are fast and need no
thinking (cheap enough for a Haiku worker to run).

1. **Test IDs.** Add `data-testid` to everything a shot needs to reach or frame: the bar, Try it, each tour step, the
   repeat-problems pill and list rows, the pipe view, room panels and room notes, floor tabs, Place on map, the chat
   (open button, input, answer), the help-center panel (map, kind chips, Add me), the builder (toolbar, upload, traced
   banner), the Confluence guide, the Apps page (space list, create button). Names: `om-<area>-<thing>`. List them in
   docs/feature-map.md. No visual change.
2. **`app/e2e/shots.mjs`** driven by a shot list `app/e2e/shots.json` (name, target, steps, crop, size), so adding a
   shot means adding a JSON entry, not code:
   - `--target preview` (default): the static preview build (`docs/legal/preview/` on a local static server). Fast,
     no Jira, no lock. Used for every app-only view.
   - `--target site --site demo` for shots that need Jira around them (queue page in Jira, help center, Confluence,
     Rovo, Apps page). Takes the env lock itself, restores what it changes.
   - 2x DPR, consistent 1440x900 framing, crops by test ID; writes `docs/img/devpost/<nn>-<name>.png`; prints one line
     per shot; exits non-zero on a missing test ID. Checks each image for an email or site name in visible text
     (DOM text scan before the shot) and refuses to save if found.
   - `npm run shots` (preview set) and `npm run shots:site` (Jira set).
3. **The shot set** (about 12, in story order): the 3D office with pins; Try it; the tour row; both floors; repeat
   problem with the pipe and hedged hint; a room panel with its room note; Place on map; help center map with Add me;
   Ask Office Map answering; the room builder with a traced floor plan; the Confluence guide; Rovo (reuse
   app/proof/08 if no Rovo on the target); the Apps page with Create a Facilities space for me.
4. **Devpost story:** put the shots in `docs/devpost/story.md` where each feature is told, with one-line captions in
   the owner's voice (FACTORY.md rules; copy lint). Also a `docs/devpost/gallery.md` listing the images in Devpost
   gallery order with captions (Devpost's image gallery is uploaded by hand: say so in the report).
5. **docs/playbooks note for re-shoots** (write it in `docs/feature-map.md`, not factory/): "after a UI change:
   `npm run build:preview && npm run shots`".

Done when: `npm run shots` and `npm run shots:site` both run clean end to end (timings in the report), the images are
in docs/img/devpost/, the story uses them, gallery.md exists, gate passes.
