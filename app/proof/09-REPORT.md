# 09 Rovo in Automation: report

Site: one-atlas-mxlo.atlassian.net (demo), Facilities space FAC. No deploy: nothing in the app changed.

## Blocked: the "Use agent" step needs a Rovo connection only the owner can grant
I built the flow in Jira's new Automation (Space settings › Automation › Automation › Create flow › Create from scratch). When I added **Use agent**, the step showed: "Before you can use this step, you'll need to connect Atlassian Automation to Rovo", with a **Connect** button and "Only you can edit steps that use this connection". That's an OAuth-style consent for the owner's account. I didn't click it on the owner's behalf. So the agent isn't picked, the flow isn't enabled, and I raised no sample request and took no comment shot.

## What's on the demo site now (left in place for the demo)
A draft flow, **Office Map agent: note on new requests**, scoped to Facilities only (the list's space column says "Facilities"):
- Trigger: Work item created
- Use agent (not configured yet: needs Connect)
- Comment on work item: `{{agentResponse}}`, visibility **Internal only**, prevent duplicates on
It's a draft, so it runs on nothing. Delete it from the FAC Automation list if you don't want it.

## What a human must do (about 2 minutes)
Follow `docs/setup.md` steps 5, 6 and 9: open the flow, click the Use agent step, **Connect**, pick **Office Map agent**, paste the prompt from the doc, **Enable**. Then raise one "Sample:" request with the `office-map-sample` label, screenshot the internal note, and delete the request by key.

## Things I found that weren't in the brief
- The public Automation REST API (`/gateway/api/automation/public/jira/<cloudId>/rest/v1/rule/summary`) works with the browser session, and the Rovo step's type is `rovo.invoke-agent.action`. Its value needs `agentId`, `agentAAID` and an `activationId` and sits on a per-user `connectionId`, so the API can't skip the Connect step either. The new draft doesn't show in the API's summary list; drafts seem to be UI-only.
- The FAC space already has about 20 provisioned rules (`provision-fy26-5-bot`). I didn't touch them.

## Proof
- `09-rule-draft-connect-needed.png`: the flow, with the Connect prompt on the Use agent step
- `09-rule-internal-comment-step.png`: the comment step, `{{agentResponse}}`, Internal only
- `09-rule-in-fac-list.png`, `09-drive-automation.png`, `09-drive-automation.log`: the draft in the FAC list, found by the new `drive.mjs automation` action
- `09-checks.log`: 81/81 tests, typecheck, build, forge lint clean

## Changed
`docs/setup.md` (new), `app/e2e/drive.mjs` (read-only `automation` action), `app/test/drive-automation.test.mjs`, `docs/feature-map.md`.
Real data: no request, page or note was created, changed or deleted. I held the env lock twice (about 5 minutes and 1 minute).
