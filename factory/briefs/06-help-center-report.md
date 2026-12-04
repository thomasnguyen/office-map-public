# 06-help-center-report: Help center: report by clicking the map, with the already-reported check

`jiraServiceManagement:portalRequestCreatePropertyPanel` with the map: the employee clicks the spot, the spot is saved with the request. Before submit, show an open request of the same kind in that room and offer to add them as a request participant (real API). Port the UI from `../office-map-poc/src/ui/Panels.tsx` ReportFlow.

Done when:
- A request raised from the dev site's portal has its spot saved; the duplicate check offers "Add me" and adds a participant (shown in shots).
