# 06-help-center-report: Help center: report by clicking the map, with the already-reported check

`jiraServiceManagement:portalRequestCreatePropertyPanel` with the map: the employee clicks the spot, the spot is saved with the request. Before submit, show an open request of the same kind in that room and offer to add them as a request participant (real API). Port the UI from `../office-map-poc/src/ui/Panels.tsx` ReportFlow.

Done when:
- A request raised from the dev site's portal has its spot saved; the duplicate check offers "Add me" and adds a participant (shown in shots).


### Coordinator note (2026-12-04T05:45)
Review round 1: opus FAIL, astra FAIL (double). Blocking: portalCheck/portalJoin run as the app and ignore the caller's JSM customer permissions (any customer can see other customers' open requests and join them). Also a false 'You're a request participant' when added:false, and the Bathrooms/Phone booths labels overlap. Worker sent back once: reveal and join only when the caller can already see the request (asUser check or a shared organization), refuse by default, otherwise a hedged line with no key. A second double FAIL blocks the brief.


### Coordinator note (2026-12-04T06:04)
Merged in speed mode after the round-2 Opus PASS. Note for anything public: 07-other-help-center-no-map.png shows the owner's email in the 'Raise this request on behalf of' field; crop it before publishing.
