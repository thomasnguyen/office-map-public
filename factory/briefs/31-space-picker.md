# 31-space-picker: Works on any service space, picked by an admin

Today the queue page already uses the space it's opened in, but the rest of Office Map assumes the demo site:
`DEFAULT_PROJECT = 'FAC'` in `app/src/rovo.js` (Rovo actions and the in-app chat), the Confluence guide's requests,
and the help-center panel only shows on a portal whose project is `FAC`, has "facilit" in its key/name, or already has
pinned requests (`portalSetup` in `app/src/portal.js`). A judge's site has none of that. The sample office and
"create request" also need a request type that exists on the judge's space.

Build: an admin picks which JSM service space (and which request type new requests use) Office Map works with.
- Stored once per site in Forge KVS (e.g. `settings:space` = `{ projectKey, requestTypeId, setAt, setBy }`), read by
  every surface: Rovo actions and chat, the Confluence guide, the help-center panel (`portalSetup` shows the map on the
  chosen space's portal, plus the old rules as a fallback), the sample office and create-request (use the chosen request
  type; if none is chosen, the current behaviour).
- Where an admin picks it: on the queue page. When no space is chosen yet and the person can administer the project, a
  calm one-line prompt "Use this space for Office Map" with a request-type select (list the space's request types from
  `/rest/servicedeskapi/servicedesk/{id}/requesttype`), saved with one click. Once chosen, a small "Office Map uses
  <Space> · Change" in the queue page's settings/menu area. A non-admin sees no prompt. The write is permission-checked
  in the resolver (project admin via `mypermissions`, as `officePlan.js` already does for the builder), never trusted
  from the client.
- Optional, only if quick: a `jira:adminPage` "Office Map settings" listing every service space. Not required.
- No new hardcoded `FAC` anywhere outside tests and the demo-site e2e defaults. `rovo.js` falls back to the chosen
  space, then to FAC only if nothing is chosen (so the demo site keeps working).
- Any new scope must be added to the manifest and named in the report (the install consent changes).

On the demo site: choose FAC (it must keep working exactly as now), prove the prompt, the change link, and that Rovo's
`get-repeat-problems` and the help-center panel follow the setting. Prove the "another space" path with a local unit
test of the resolvers (fake Jira) rather than creating spaces on the demo site. Add a drive action for the picker and
a section in docs/feature-map.md.

Done when:
- An admin can pick the service space and request type on the queue page on the demo site (screenshots), and the
  setting is read by Rovo/chat, the guide, the help-center panel, sample office and create-request (unit tests).
- A non-admin can't change it (resolver test).
- The demo site still shows the help-center panel on FAC and the gate passes.
