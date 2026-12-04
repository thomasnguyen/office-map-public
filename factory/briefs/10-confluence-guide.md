# 10-confluence-guide: Confluence macro: the live office guide with known issues

Add Confluence to the app (`app.compatibility`), a `macro` with Custom UI showing the live map (read-only) and Known issues from room notes, reading Jira via requestJira (works only when the app is also installed in Jira on the same site). Port from `../office-map-poc/src/ui/Surfaces.tsx` ConfluenceSurface.

Done when:
- The macro renders on a dev-site Confluence page with the map and notes (shot).


### Coordinator note (2026-12-04T06:16)
Merged in speed mode: the round-1 review FAIL (main.tsx dropped portal routing) was fixed, and the gate run 2026-12-04T06-15-15 passed with the new help-center check, plus 07 and 14 synced in. Live page: https://one-atlas-mxlo.atlassian.net/wiki/spaces/EO/pages/4227073
