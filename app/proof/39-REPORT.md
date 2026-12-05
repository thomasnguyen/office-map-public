# 39-preview: a public, no-install preview of the 3D office

A trailer for judges without a site. The install link stays the main path; the preview says on every view that it
is a preview with sample data.

## What was built

- `npm run build:preview` (in `app/`): `vite build --mode preview`, writing `docs/legal/preview/` (28 files, 4.0 MB;
  the page itself is 397 KB of script gzipped, the rest loads on demand). On the Pages site that folder is
  https://officemap-1pt.pages.dev/preview/. Not published yet: the orchestrator does that.
- It is the queue page on its existing stand-in for Jira (`STAND_IN`, a fake Jira in the tab), started empty, with
  the sample office loaded before the first paint (`src/preview/boot.ts`). Every request on the map is one of the 25
  sample requests. The data tag reads "25 sample requests · preview", never "from Jira".
- `@forge/bridge` is swapped for a 0.35 KB stub in this build. No backend call, no proxy, no bridge.
- The bar (`src/preview/PreviewBar.tsx`, `preview.css`): "Preview with sample data. The real Office Map runs inside
  Jira Service Management, on your requests.", a filled **Install it on your site** (the `[install]` link in
  `docs/judges.md`, read at build time, so there is one copy) and a quiet **Setup guide**
  (https://officemap-1pt.pages.dev/judges/). It is on the queue page, the room builder, the help center tab and the
  guide view.
- The tour is there on arrival with nothing ticked. A reload starts the visit over (no sessionStorage; a drawn office
  and the tour's ticks are cleared).
- The Forge build is unchanged by this: after `npm run build`, `static/office-map/build/` has none of the preview's
  strings and no preview chunk (checked with grep; `PREVIEW` is a build-time constant and the code drops out).

## What only works in Jira, and what the preview does

| In the real app | In the preview |
|---|---|
| Resolve writes a comment and moves the request through its workflow | Works on the sample in the tab. The dialog says "In the real app this goes on the Jira request as a comment, … Here it changes the sample in this tab only." |
| Step 4 opens the help center's report form | Opens the map's part of that form in a new tab, under "Report a maintenance issue" and a line that says whose form it sits in. Nothing is sent |
| "Add me" adds a request participant | "In the real app you're now a request participant on FAC-142 … This preview has no Jira, so nobody was added." No dead "Open FAC-142" button |
| The chat's writes (raise a request, add me, save to Confluence) | The card reads "Not in the preview"; the answer starts "In the real app this …" |
| Rovo chat | Header: "In the real app, also a Rovo agent". No "Open in Rovo" button |
| Upload a floor plan asks the vision model | Recorded tracings of the test plans, labelled, as in vite dev |
| Place on map, Load / Remove sample requests, room notes, the room builder | Work on the sample in the tab |

## Proof

`node app/proof/39-preview.mjs app/proof/39-shots --gpu` serves `docs/legal` from a plain static server (so the page
is at `/preview/`) and walks it at 1440x900 and at 390x844. Last run: **59 checks, all passed**
(`app/proof/39-shots/run.txt`).

- The tour was ready 111 ms (desktop) and 138 ms (phone) after the page was asked for, with no click.
- All five steps tick at both sizes, each opening what it names.
- 41 requests per walk, every one a file under `/preview/`. No console errors, no failed response.
- The built files, read whole: no email address, no Atlassian site name, no token or key, no proxy Worker address,
  no path on the owner's Mac, and none of the 5 private values in `factory/config.local.json` (looked for, never
  printed).

Screenshots, in `app/proof/39-shots/`: `desktop-0-open.png` … `desktop-8-builder.png`, `phone-0-open.png` …
`phone-7-resolve.png` (the five steps are `1-` to `5-`; `4b-add-me`, `6-chat-write` and `7-resolve` are the
Jira-only actions).

The gate, run by hand in the lane: typecheck clean, `npm run build` clean, 151 unit tests pass, `forge lint`
"0 errors, 0 warnings" (the one approval note was there before), copy lint clean. `proof/36-local.mjs` on vite dev
still passes its 26 checks, so the stand-in and the tour behave as before outside the preview.

## Docs

One line each, after the install link and the three steps, in `docs/devpost/story.md` ("How to test it"),
`README.md` (under the Install line) and `docs/judges.md` (rebuilt into `docs/legal/judges/index.html`):
"No site handy? Preview the 3D office: https://officemap-1pt.pages.dev/preview/ (a preview with sample data, nothing
to install; the real app runs inside Jira Service Management)." The feature map has a section for the preview.

## Things I changed outside the preview's own files

- `data/fakeJira.ts`: the stand-in's made-up host was `fake.atlassian.net`; it is `jira.invalid` now, so no site
  name ships. Nothing reads it.
- `standin.ts`, `forge.ts`: the stand-in's made-up latency can be turned off (`pace` in `src/preview.ts`); only the
  preview's start does.

## Not known, or left for a human

- Not opened on the real pages.dev address: it isn't published. The orchestrator publishes `docs/legal`.
- The phone walk is Chromium at 390x844, not a real phone. iOS Safari wasn't tried.
- I placed the docs line after the three steps, not directly under step 1, so lane 38's edit of step 2 merges
  without a conflict. `docs/legal/judges/index.html` is generated: after merging lane 38, run
  `node docs/legal/build-judges.mjs` once more.
- The preview is a built copy. After any later change to the queue page, run `npm run build:preview` again or the
  preview goes stale. The gate doesn't do this.
- On a phone the bar's "Office Map uses Facilities · Change" and "Set up your office" are hidden (preview only).
