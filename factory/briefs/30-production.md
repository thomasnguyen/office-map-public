# 30-production: Office Map on Forge production, with an install link

Operational, done by the Stage 1 orchestrator (permissions in `factory/playbooks/stage1-judge-install.md`).

- Mint one new `office_map` token for the `officemap-ai-proxy` Worker (~/Desktop/ai-proxy, `npm run mint-token -- office_map`), update that Worker's `PROJECT_TOKEN_HASHES`, and set the same token, encrypted, as `AI_PROXY_TOKEN` in development and production. Set `AI_PROXY_URL` in production. Never print the token.
- `forge deploy -e production`; turn on sharing in the developer console; record the installation link.
- Install production on the owner's fresh site only (never the demo site's dev install).

Done when:
- `forge variables list -e production` shows both variables (token encrypted), the production deploy succeeded, and the install link is recorded in README.md, FOR-REVIEWERS.md and docs/devpost/story.md.
