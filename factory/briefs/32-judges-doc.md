# 32-judges-doc: The judges' setup doc

Codegeist requires "detailed instructions … for all configuration steps … and any integrations". Write
`docs/judges.md`, linked from README.md and FOR-REVIEWERS.md.

Contents, in this order, short and exact (a judge follows it word for word):
1. What you need: a Jira Service Management site where you're an admin (required); Confluence (optional, for the office
   guide macro); Rovo (optional, for the agent; the queue page's chat panel runs the same actions without it).
2. Install from the link (placeholder `INSTALL_LINK`, the orchestrator fills it): pick the site, Jira (and Confluence
   if wanted), the one-time consent screen, and what the scopes are for (one line each, from `app/manifest.yml`).
3. Open any service space › Queues › Office Map. Pick the space and request type (brief 31's prompt: "Use this space
   for Office Map"). If brief 31 isn't merged when you write, describe it from the brief and mark the screenshot TODO.
4. Load sample office. What appears.
5. A 10-minute tour: Both floors, repeat problems and the pipe, a room panel and its room note, place a pin, the help
   center "Report a maintenance issue" with the map and Add me, the room builder and floor-plan upload, the Confluence
   macro (Insert › Office Map guide), Rovo ("What keeps breaking in the office?").
6. Where Rovo isn't available: what to expect (the chat panel on the queue page).
7. Removing the sample requests, and uninstalling.
8. Troubleshooting: the three most likely snags (panel not on the portal → check the chosen space; Rovo agent missing →
   Rovo not on the site; upload slow → the trace takes up to a minute).

Screenshots: placeholders `docs/img/judges-*.png` marked TODO; brief 33's fresh-site test fills them. Use the demo
site's existing screenshots from `app/proof/` only where they match what a judge will see.

Voice: FACTORY.md's writing rules. Run `node factory/copy-lint.mjs`. Every step must be something that exists in the
app (check `docs/feature-map.md` and the code for the real button labels).

Done when:
- `docs/judges.md` exists with all 8 parts, real button labels, linked from README.md and FOR-REVIEWERS.md, copy lint
  clean.
