# 30-production: Office Map on Forge production, with an install link

Operational, done by the Stage 1 orchestrator (permissions in `factory/playbooks/stage1-judge-install.md`).

- Mint one new `office_map` token for the `officemap-ai-proxy` Worker (~/Desktop/ai-proxy, `npm run mint-token -- office_map`), update that Worker's `PROJECT_TOKEN_HASHES`, and set the same token, encrypted, as `AI_PROXY_TOKEN` in development and production. Set `AI_PROXY_URL` in production. Never print the token.
- `forge deploy -e production`; turn on sharing in the developer console; record the installation link.
- Install production on the owner's fresh site only (never the demo site's dev install).

Done when:
- `forge variables list -e production` shows both variables (token encrypted), the production deploy succeeded, and the install link is recorded in README.md, FOR-REVIEWERS.md and docs/devpost/story.md.


### Coordinator note (2026-12-04T19:48)
Done 2026-12-04. New office_map token minted, Worker hash updated, encrypted AI_PROXY_TOKEN set in development and production (same token), AI_PROXY_URL set in production. Proxy proven by a read-only trace on the demo site (8 rooms, 19 s). Production deployed twice (before and after brief 31). Sharing with anyone on; link in factory/state/install-link.txt and README, FOR-REVIEWERS, judges.md, story.md. Install page: support/privacy/terms at officemap-1pt.pages.dev (Cloudflare Pages, owner-approved), stores personal data Yes, no email shown. Screenshot factory/state/proof/30-distribution-settings.png.
