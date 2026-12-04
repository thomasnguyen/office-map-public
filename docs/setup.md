# Setting up Office Map

## Office Map agent: note on new requests

When a request comes into the Facilities space, this flow asks the Office Map agent to look it up and leaves what it finds as an internal note on the request. The person who raised it never sees the note. The facilities team sees it before they open the ticket.

In Automation, the agent can only run its read-only (GET) actions: find-matching-request, get-open-requests, get-room-notes, get-repeat-problems and the two drafts. It can't raise a request, add anyone or save a note from here. That's on purpose.

On the demo site it's enabled and tested (2026-12-04): a test request got the agent's internal note about 10 seconds after it was raised. On a new site, follow all the steps below. On the demo site the Use agent step already said "Logged in to Rovo", so no separate Connect click was needed there.

### Build it

1. Open the Facilities space, then **Space settings › Automation › Automation**. Not "Legacy automation".
2. **Create flow › Create from scratch**. Building it from the space's settings keeps it to this space only. The list shows "Facilities" in the space column.
3. Trigger: search "created" and pick **Work item created**. No condition.
4. Add an action. Search "agent" and pick **Use agent** (under Rovo AI, not "Use Rovo").
5. The first time, the step says "Before you can use this step, you'll need to connect Atlassian Automation to Rovo". Click **Connect** and allow it. This is per person: only whoever connects can edit this step later.
6. Agent: **Office Map agent**. If there's an option to let the agent take actions, leave it off. Prompt:

   ```
   A new facilities request just came in: {{issue.key}} "{{issue.summary}}".
   {{issue.description}}
   Work out the room from the summary and description. Call find-matching-request for that room and problem,
   then get-room-notes for that room. Write a short internal note for the facilities team, three lines at most:
   - any open request of the same kind in that room (key and status), or "Nothing like this is open in <room>."
   - the room's approved note, quoted, if there is one
   - if you can't tell which room, say so and stop.
   Never claim a cause. Say "request participants", never votes.
   ```

7. Add an action: **Comment on work item**. Comment: `{{agentResponse}}`. Open **Comment Visibility** and keep it on **Internal only**. Leave "Prevent duplicates" ticked.
8. Name the flow **Office Map agent: note on new requests** (click the title at the top).
9. Click **Enable**.

### Check it

Raise a test request in FAC with "Sample:" at the start of the summary and the `office-map-sample` label, e.g. "Sample: Harbour is freezing again". It should get an internal comment with the agent's note. Check the flow's audit log if it doesn't. Then delete the test request.

`node app/e2e/drive.mjs --site demo automation shot:/tmp/rule.png` opens the space's Automation list, finds the flow and prints whether it's a draft, enabled or disabled.

### What can go wrong

- **Connect fails or isn't offered.** Then the Use agent step stays locked. I haven't hit this. Atlassian's page on it: https://support.atlassian.com/cloud-automation/docs/what-are-connections-in-automation/
- **The note says it can't tell the room.** The agent only has the summary and description to go on. The room pin isn't passed to the flow yet.
- **Automation runs count against your plan's monthly limit.** Every new FAC request is one run.
