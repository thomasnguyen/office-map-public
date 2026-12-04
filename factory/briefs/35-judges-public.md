# 35-judges-public: The judges' steps where judges can read them

Owner's call, 2026-12-04: the repo is private, so judges can't open docs/judges.md. Put the steps where they look.

1. **Public guide page:** build `docs/legal/judges/index.html` from `docs/judges.md` (same look as `docs/legal/index.html`:
   plain, Jira-calm, readable on a phone), with its screenshots copied next to it (only the docs/img/judges-*.png and
   app/proof shots the doc uses; check each for anything private: no email addresses). The install link is the real
   one from factory/state/install-link.txt. A small script `docs/legal/build-judges.mjs` regenerates it from the
   markdown so the two never drift. The orchestrator publishes it (Cloudflare Pages project `officemap`, so it lands
   at https://officemap-1pt.pages.dev/judges/); don't run wrangler yourself.
2. **Devpost:** in `docs/devpost/story.md`, a "How to test it" section of about 15 lines: install link, make a service
   space if you have none, Queues › Office Map › "Use this space for Office Map", Load sample office, the five things to
   click, Rovo or the Ask Office Map panel, and a link to the full guide page. Fix the story's relative
   `../judges.md` link to the public page.
3. **judges.md part 1:** one line for a site without JSM: add Jira Service Management's Free plan from
   admin.atlassian.com › Apps › Add app (or use a free JSM site); check the wording of that path is generic enough not
   to break if Atlassian renames a menu.
4. **README:** a short "Keeping it running for judging" note under the install section: judging runs Jan 5 to
   Feb 3, 2027; the production install, sharing, the officemap-ai-proxy Worker and its token, and the Pages site must
   stay up until then; don't rotate AI_PROXY_TOKEN or stop sharing before Feb 4, 2027.

Docs only, no app code. Copy lint clean.

Done when:
- The guide page renders locally (screenshot), story.md has "How to test it" with working absolute links, judges.md
  and README have the two additions, copy lint clean.
