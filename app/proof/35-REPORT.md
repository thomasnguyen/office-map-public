# 35-judges-public: report

Docs only. No app code, no deploys, no wrangler.

## What changed
- `docs/legal/judges/index.html`: the public judges' guide, built from `docs/judges.md` by `docs/legal/build-judges.mjs`
  (`node docs/legal/build-judges.mjs`). Same look as the privacy page. The 10 screenshots it uses are copied to
  `docs/legal/judges/img/`. The script refuses to write the page if it contains an email address.
- `docs/devpost/story.md`: "How to test it" section (install link, service space, Use this space, Load sample office,
  five clicks, Rovo or Ask Office Map, remove, link to https://officemap-1pt.pages.dev/judges/). The relative
  `../judges.md` link now points at the public page.
- `docs/judges.md` part 1: one line for a site without JSM (Free plan from admin.atlassian.com, in Apps; or a new
  free site). Kept to "in Apps" rather than a full menu path, so a renamed menu doesn't break it.
- `README.md`: "Keeping it running for judging" under "Try it in a minute", and the public guide URL next to the
  judges.md link.

## Proof
- `app/proof/35-guide-desktop.png`, `35-guide-phone.png` (390 px wide), `35-guide-full.png` (whole page).
  Playwright: 0 broken images on the full page, no horizontal overflow at either width.
- Screenshots checked by eye: no email addresses, no site URLs. They show the developer's name, which the privacy page
  already shows.
- Install link in the page, README and story matches `factory/state/install-link.txt`.
- `node factory/copy-lint.mjs README.md docs/judges.md docs/devpost/story.md`: clean. No em dashes in the HTML.

## For a human
- Publish `docs/legal/` to the Cloudflare Pages project `officemap` so the guide is at
  https://officemap-1pt.pages.dev/judges/. Until then the story's links to it 404.
- Re-run `node docs/legal/build-judges.mjs` after any edit to `docs/judges.md`.
