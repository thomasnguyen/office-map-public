# 38-create-space: No service space? Office Map makes one

Owner's call, 2026-12-04 ("Yes"), after seeing that two 2025 first-place winners (Frank, FleetOps) created the Jira
project and sample data for the judge. Today a judge whose site has no service space has no way in: Office Map lives
in a service space's queue page, so they must make a space by hand first.

Build:
1. **An Office Map page in Jira's Apps menu** (`jira:globalPage`, title "Office Map"), same look as the queue page.
   - **No service space on the site:** one primary button, **Create a Facilities space for me**, with one line on what
     it makes ("A Jira Service Management space called Facilities, from Atlassian's Facilities template. You can rename
     or delete it later."). It creates the space through Jira's REST API (the Facilities service management template;
     find the right `projectTemplateKey` and confirm it on the fresh site), with the person as lead, a free key
     (FAC, else FACS, FAC2…), then sends them to that space's **Queues › Office Map** with **Try it with sample data**
     ready (or starts it straight away; pick what reads best).
   - **Service spaces exist:** list them (name, key) each with **Open Office Map**; the chosen one marked. Plus the
     create button as a quiet secondary for people who want a fresh one.
   - Non-admins: a plain line that a Jira admin sets Office Map up, nothing else.
2. **Permission-checked on the server:** creating a project needs the Jira administrator permission; the resolver
   checks it (`/rest/api/3/mypermissions?permissions=ADMINISTER`) and runs the create as the person (asUser). Add the
   smallest scope that allows it (likely `manage:jira-project` or `manage:jira-configuration`; check Atlassian's docs
   for POST /rest/api/3/project) and name it in the report, because the install consent changes.
3. **The judge path:** README/FOR-REVIEWERS/judges.md/story.md "How to test it": step 2 becomes "Open **Apps › Office
   Map**" (it handles both cases). Keep it three lines. Rebuild the guide page.

Prove it on the fresh site thomasnguyen.atlassian.net (the owner's test site; creating a space there is allowed and it
may stay, labelled by its name): after the orchestrator deploys production, Apps › Office Map lists Workplace, and
**Create a Facilities space for me** makes a new space and lands on its queue page with Try it ready (screenshots).
Before that, prove the page and resolver on the demo site (development, env lock), WITHOUT creating a space there:
the list view only, plus unit tests for create (fake Jira: key choice, admin refused, template key, error text).

Done when:
- Unit tests for the create resolver; the Apps page on the demo site (list view); after the production deploy, a space
  created on the fresh site from Apps › Office Map landing on its Office Map queue page (screenshots); docs updated;
  the gate passes.
