# 39-preview: A no-install preview of the 3D office

Owner's call, 2026-12-04 ("yes plz"): a public preview, a trailer for judges skimming a thousand entries. The real
app is the Forge app; the preview never pretends otherwise.

Build:
1. A static build of the queue page in the existing stand-in mode (`STAND_IN` in `static/office-map/src/forge.ts`:
   sample office, sample requests, recorded plan tracings, the local chat), as a separate build target that writes to
   `docs/legal/preview/` (e.g. `npm run build:preview`). No backend calls, no Forge bridge, no proxy, no secrets; check
   the built files for any token, email or site name.
2. A preview bar on top, preview build only, calm and Jira-like: "Preview with sample data. The real Office Map runs
   inside Jira Service Management, on your requests." with a primary **Install it on your site** (the install link
   from factory/state/install-link.txt) and a quiet **Setup guide** (https://officemap-1pt.pages.dev/judges/).
   Anything that only works in Jira (Resolve writing to Jira, the help center tab, Rovo) either works on the sample
   in memory, or says plainly "In the real app this …" instead of failing.
3. The tour from brief 36/37 works in the preview, starting already loaded (no "Try it" wait), so the 60-second look
   is: open the link, click the five steps.
4. Docs: one line after the install link in `docs/devpost/story.md` "How to test it" ("No site handy? Preview the 3D
   office: https://officemap-1pt.pages.dev/preview/", labelled as a preview), the same in README and the guide page.
   The install link stays first everywhere.

Prove it with a local static server on the built folder (screenshots at 1440 and phone width; the five tour steps; no
console errors; no network calls except the page's own files). The orchestrator publishes it.

Done when: the built preview works from a static server, the bar is on every view, no secrets in the files, docs
updated, the gate passes.
