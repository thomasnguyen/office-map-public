---
name: run-office-map
description: Run, drive and screenshot Office Map. Use to start the local preview, check a UI change in the browser, shoot a surface (queue page, room panel, repeat problems, help center panel, room builder, Confluence guide, Apps page), reach a feature on the real JSM site, make the Devpost shots, loops or cover, or check the judge's path. Says which tool to use so you never write a one-off Playwright script.
---

# Run Office Map

Office Map is a Forge app (`app/`), and its UI is one Vite + React + three.js bundle (`app/static/office-map/`). There
are three places to see it. Pick the cheapest one that answers the question.

| Where | What it is | Use it for | Writes anything? |
|---|---|---|---|
| **Local preview** | `npm run dev` in `app/` (port 5191). Outside Forge it runs on the invented sample office; `?standin` is the stand-in Jira | Design work, layout, motion. Never proof of the real site | Only this browser's localStorage |
| **Public preview** | `npm run build:preview` writes `docs/legal/preview/`; live at https://officemap-1pt.pages.dev/preview/ | Devpost shots and loops, what a judge with no site sees | No |
| **Real site** | The demo site (real requests) or the fresh site (production install), driven with the owner's saved login | Proof that a feature works in JSM, Rovo, Confluence | Depends on the action. Take the env lock first |

## Local preview

```bash
cd app && npm run dev                      # leave running
node e2e/local-shot.mjs /tmp/shots queue= room=@l1-harbour portal=portal@l1-kitchen guide=guide#1200x1100
node e2e/local-shot.mjs /tmp/shots q=standin+sample+repeat+insight   # the stand-in Jira, sample office, repeat problem picked
node e2e/builder-local.mjs /tmp/builder    # the room builder, clicked through; exits 1 on the first miss
```

Read the images. 1x for the overall read, a 3x crop for clipping.

## Real site: `drive.mjs`

```bash
node factory/envlock.mjs take me --wait
node app/e2e/drive.mjs --site demo queue list floor:both shot:/tmp/both.png
node factory/envlock.mjs release me
```

`docs/feature-map.md` lists every action, whether it writes, and the test ids. It's 70 KB: **grep it, never read it
whole** (`grep -n '^| \`repeat' docs/feature-map.md`). Actions that write are marked **yes**. Use them only on
sample requests, and run `node app/e2e/census.mjs` before and after. `--headed` shows the browser;
`--chrome` uses real Chrome (needed for perf numbers).

If the saved login has expired, stop and tell the owner to run `npm run e2e:session` in `app/`. It needs them at the
keyboard.

## Shots, loops, cover: from the shot list only

```bash
cd app
npm run build:preview && npm run shots     # every preview still → docs/img/devpost/<nn>-<name>.png
npm run shots:site                         # the Jira stills, demo site (takes the lock, read-only)
npm run loops -- --only <name>             # frame-exact loops from the "loop": true entries
npm run cover && npm run stills
```

A new picture is a new entry in `app/e2e/shots.json` (steps are `drive.mjs` actions, crops are `data-testid`s), not a
script. A missing test id exits 1: add the id to the component instead of switching to a CSS selector.

## Paths that test a whole flow

| Command (in `app/`) | Checks |
|---|---|
| `npm run e2e:judge` | Install-to-demo on the queue page; puts every pin back as it found it |
| `node e2e/judge-path.mjs --tour` | The one-click start and the five tour steps; removes its sample office |
| `node e2e/judge-path.mjs --sample-office` · `--portal` · `--notes` · `--rovo` · `--space` · `--home` | Sample office and its undo, help center, room notes, Rovo agent, space picker, Apps page |
| `npm run build && npm run e2e:selftest` | The judge path against the built app served locally, no login |

Each has its own header comment saying what it writes. Read the header before running one on a site.
