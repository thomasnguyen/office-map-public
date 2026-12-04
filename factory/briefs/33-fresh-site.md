# 33-fresh-site: Install from the link on a fresh site and walk a judge's first 15 minutes

After 30 (production + link) and 31 (space picker) are merged. The fresh site is given in the worker prompt.

Install Office Map from the installation link on a site that has never had it, follow `docs/judges.md` word for word,
and walk: the queue page appears, pick the space, the sample office loads, floors and the repeat-problem pipe view work,
a pin can be placed, the help-center panel works with "Add me", room notes work, the room builder and floor-plan
upload work (upload uses the production proxy), the Confluence guide renders, Rovo answers if the site has Rovo.

Take the judges' doc screenshots (`docs/img/judges-*.png`) on the way. Every place the doc and the app disagree, or a
step fails: write it down with a screenshot. Fix docs yourself; list app bugs for fix lanes. Leave the site with the
sample office loaded.

Done when:
- `app/proof/33-REPORT.md` has a line per step (pass/fail, screenshot), the judges' doc screenshots are filled in, and
  every failure is either fixed in this lane (docs) or listed as a fix lane.

## Coordinator note
The fresh site is `thomasnguyen.atlassian.net` (`freshSite` in factory/config.local.json): the owner's own site, JSM and
Confluence on, no service spaces yet, Office Map never installed. Like a judge, create a service space there first
(Facilities template if offered; name it something a judge would, e.g. "Workplace", NOT key FAC), then install from
the link in `factory/state/install-link.txt` (production). If judges.md doesn't say how to get a service space, add it.
