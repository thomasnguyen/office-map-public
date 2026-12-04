# 21-sample-as-requests: Sample requests are real help-center requests

`data/sample.ts` creates the 25 sample requests with `/rest/api/3/issue/bulk`, so they have no request type. To JSM they aren't customer requests: the help center's permission check (`app/src/portal.js`, asUser GET `/rest/servicedeskapi/request/{key}`) can't see them, so the demo shows only "An open request about this in this room may already cover it" instead of "Add me to FAC-n", and the servicedesk participant API returns 404 on them (lane 08 had to add a fallback).

- Create sample requests through the JSM request API (`POST /rest/servicedeskapi/request` with the Facilities service desk id and a request type: prefer "Report a maintenance issue" or the closest maintenance type, look it up, don't hard-code ids), one by one with modest concurrency, keeping everything the safety rules need: "Sample:" summary prefix, `office-map-sample` label (set it right after create if the request form can't take it), the `officeMap.sample` mark, the batch record, the spot. Raised by the current user (the admin loading it), so they can open each one in the help center.
- Resolved ones still go through the project's own workflow; undo still deletes only record AND label AND mark AND prefix.
- Keep the existing safety tests passing; add one for the new create path.

Done when:
- On the demo site, with the sample office loaded, the help center (Level 1 · Kitchen, Plumbing) shows "Add me to FAC-n" for the open sample Kitchen plumbing request, and clicking it makes the current user a request participant (shot). Then the sample office removes cleanly and the census of real FAC requests is unchanged.
