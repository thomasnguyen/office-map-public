# Stage 1: a judge can install Office Map and use it

Owner's call, 2026-12-04: "Create a new orchestrator to get to stage one, where a judge can install it." Deadline for the
whole entry: Dec 22, 2026, 12:00 PST. Aim to finish Stage 1 well before that, ideally within a day.

You are the Stage 1 orchestrator. You own this goal end to end: plan it as briefs, run workers in Paseo tabs, review,
merge, and do the small operational steps yourself. Read `factory/FACTORY.md`, `factory/playbooks/overnight.md` (speed
mode and the scripts) and `factory/playbooks/worker-context.md` first.

## What Codegeist requires (checked on the live rules page, 2026-12-04)

- "The Project must be capable of being successfully installed in a judge's test environment via an installation link,
  it must run consistently … and it must function as depicted in the video and/or expressed in the text description."
- "Provide access to an installation link … follow the instructions to start sharing your app:
  https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app"
- "Include all necessary instructions to get the app working properly in a judges environment. Detailed instructions
  must be provided for all configuration steps that must be taken, and any integrations that must be installed and
  configured."
- Judges score: a genuine, working, non-trivial implementation (not a single hardcoded demo path), a complete product,
  impact, innovation, presentation.

## Done when

1. **Production:** the app is deployed to Forge's **production** environment, with everything it needs there: the AI
   proxy variables (`AI_PROXY_URL`, encrypted `AI_PROXY_TOKEN`) set for production, scopes and egress accepted.
2. **Install link:** sharing is turned on and there is an installation link. It's recorded in README.md,
   FOR-REVIEWERS.md and docs/devpost/story.md (replacing the DRAFT markers).
3. **Works on any service space:** an admin can pick which JSM service space (and request type) Office Map uses, so
   nothing depends on the key FAC or on the demo site's setup. The help-center panel shows on the chosen space's portal.
4. **Fresh-site test passes:** install from the link on a site that has never had Office Map, follow the judges' setup
   doc word for word, and walk a judge's first 15 minutes: the queue page appears, the sample office loads, floors and
   the repeat-problem pipe view work, a pin can be placed, the help-center panel works with "Add me", room notes work,
   the room builder and floor-plan upload work (upload uses the production proxy), the Confluence guide renders, and
   Rovo answers if the site has Rovo. Every failure found is fixed through a lane and the test is re-run.
5. **Judges' setup doc:** `docs/judges.md`, linked from the README and FOR-REVIEWERS: prerequisites (JSM, optional
   Confluence and Rovo), install from the link, the one-time consent, picking the service space, loading the sample
   office, a 10-minute tour, and what to expect where Rovo isn't available. Screenshots from the fresh-site test.
6. Everything merged on main with a passing gate; demo site left on the sample office; real data untouched.

## Permissions the owner gave for this goal

- **Allowed:** `forge deploy -e production` for this app; turning on sharing and creating the install link in the
  developer console; `forge install` of the production environment on the owner's own sites; setting production Forge
  variables; minting a new Office Map proxy token and updating the `officemap-ai-proxy` Worker's `PROJECT_TOKEN_HASHES`
  secret (that Worker only, never `ai-proxy` or `hauntplan-ai-proxy`). If you mint a new token, set the same token for
  both development and production (`printf '%s' "$TOKEN" | forge variables set --encrypt --read-secret-value -e <env> AI_PROXY_TOKEN`), so the Worker's single hash covers both, and never print it.
- **Not allowed without asking the owner:** publishing or listing on the Atlassian Marketplace, making the repo public,
  creating new Atlassian sites or accounts, inviting people, paying for anything, changing anything on sites that
  aren't the owner's.

## The fresh site

The owner's dev site (`devSite` in `factory/config.local.json`) never finished activating JSM; check it first
(`/rest/servicedeskapi/servicedesk` as the owner). If JSM works there now, it's the fresh site: it has never had the
production app. If not, ask the owner to create a free Atlassian Cloud site with Jira Service Management (a human
step: signup and email), and tell them exactly what to click. Don't block the rest on it: production, sharing, the
space picker and the judges' doc can all go ahead.

Browser logins: the owner's saved session (`factory/state/auth.json`) and the Paseo browser are logged in as the owner.
A new site may need the owner to log in once with `node factory/save-session-chrome.mjs --site <name>`; ask if so.

## How to run it

- Briefs 30 onwards, one per lane, in `factory/briefs/`, rows added to `factory/roadmap.md`. Suggested split:
  30 production + sharing + proxy (you, operationally, no lane needed beyond docs), 31 service-space picker
  (Builder, Opus), 32 judges' setup doc (Writer), 33 fresh-site test (Builder, Opus, after 30 and 31), then fix lanes
  for what 33 finds.
- Workers in Paseo tabs in this workspace (`create_agent`, workspace `wks_e1deb61bbc50059b`), prompts from
  `node factory/loop.mjs prompt worker <id> --context "…"`; one Opus reviewer at the hackathon bar; `loop.mjs sync`
  after every merge; `envlock.mjs` for anything that deploys or touches a site; `loop.mjs checks` and `merge`.
- Keep the owner informed in short updates: what's done, what needs them (exactly what to click), and the install link
  as soon as it exists.

## Result (2026-12-05)

All six Done-when lines are true.

1. Production: Office Map 3.0.x on Forge production; AI_PROXY_URL and encrypted AI_PROXY_TOKEN set (one new
   office_map token for development and production; the officemap-ai-proxy Worker's hash updated).
2. Install link: sharing with anyone; link in factory/state/install-link.txt, README, FOR-REVIEWERS, judges.md and the
   Devpost story. Install page: icon, description, privacy/terms/support at https://officemap-1pt.pages.dev/ (no
   email shown), personal data Yes.
3. Any service space: an admin picks it (31); Apps › Office Map lists spaces or creates a Facilities space (38).
4. Fresh site thomasnguyen.atlassian.net: installed from the link, every step passed after fixes (33, 34, 37b, 38):
   create space, Try it with sample data, the 5-step tour, Resolve and room note, pin, help center Add me, builder
   and plan upload on the production proxy, Confluence guide, chat. Rovo isn't on that site (the chat panel covers it).
5. Judges' doc: docs/judges.md, public at https://officemap-1pt.pages.dev/judges/, three-line "How to test it" in
   the Devpost story, plus a no-install preview at https://officemap-1pt.pages.dev/preview/ (39).
6. Main merged, gate passing on every lane; demo site has the sample office loaded (25 labelled) and its 266 real
   FAC requests unchanged by key.

Keep running until judging ends (Feb 3, 2027): production install and sharing, the Worker and its token, the Pages
project. A production deploy with new scopes needs `--approve MAJOR_VERSION_RULE`; the install link always installs
the latest production deploy.
