**Tagline:** Facilities requests on a 3D model of your office, inside Jira Service Management

Office Map puts a facilities team's Jira Service Management queue on a 3D model of the office. The Office Map agent in Rovo answers "what keeps breaking?" by place, and checks for an open request before anyone raises a second one.

It is for the office or facilities coordinator who runs a Facilities project in JSM, and for everyone in the company who reports to it from the help center.

I built it with an overnight crew of agents, and every feature here was run on an Atlassian demo site with JSM and Rovo, with screenshots. My own dev site's JSM wasn't active yet, so none of it ran there.

DRAFT: install link · video link

![queue page](../img/queue.png) <!-- TODO swap after 11/15 -->

**Business Teams: the facilities team's queue, by place.** The map is the queue page. The report form is the help center. The fix lives on as a room note. Rovo does the looking up.

## Inspiration

DRAFT: the owner's own moment. Something that happened in a real office: a leak reported three times by three people, a request that sent someone to the wrong floor. One short paragraph, first person.

A facilities request says what broke, and often not where. "The tap is broken." Someone writes back to ask which tap, or walks the floor. One facilities software vendor puts it like this: a request that doesn't say where "will require follow up with the facility user, or investigation by the facilities team" ([FMI Works](https://www.fmiworks.com/articles/common-maintenance-request-challenges); a vendor, not a study). I looked for an independent study that measures the time this costs and didn't find one.

The second problem is the list. Three plumbing requests in one bathroom over a month look like three small jobs. In the sample office, six plumbing requests in the Level 2 bathrooms and two in the Level 1 bathrooms directly below look like eight separate jobs. On a map they sit on top of each other.

## What it does

### The queue as an office

![both floors](../img/both-floors.png) <!-- TODO swap after 11/15 -->

- **Pins are real requests.** The JSM queue page shows the office in 3D, with a pin for each open request and the list beside it. Each pin shows the request's own status: Waiting for support, In progress, Resolved.
- **Place on map.** A request with no location gets a button. Click the floor and the spot is saved on the issue as a property, so it survives a reload and JQL finds it: `officeMapRoom = "l1-harbour"`.
- **Repeat problems by place.** Three or more requests of one kind in one room in 90 days. Rooms colour by how many problems they have. The hint says what is worth checking, never the cause.
- **Both floors.** Level 2 lifts off Level 1. When bathrooms stacked on two floors both have plumbing requests, the hint says they "may be one problem". Click it and the rest of the office turns to glass, and a pipe joins the two rooms.
- **120 fps.** That's what the in-app counter read inside Jira on a MacBook Pro.

### A sample office for an empty site

A judge's site has no facilities requests, so the map would be empty. **Load sample office** creates 25 made-up requests in your project, every one starting "Sample:" and labelled `office-map-sample`, and moves 11 of them to a Done status through your own workflow. **Remove sample requests** asks first. It deletes a request only if the app made it, it still has the label and its summary still starts with "Sample:".

On the demo site, the Facilities project held 266 requests before and after, with 0 missing and 0 extra by key.

### Report by clicking the map

![help center](../img/help-center.png) <!-- TODO swap after 11/15 -->

- **Where is it?** On the Facilities help center's form, the person reporting clicks the room and picks the kind of problem.
- **Already reported?** If an open request of that kind is in that room, and they can already open it in the help center, they see it with **Add me**. That makes them a request participant, so they get the updates without a second request.
- **If they can't open it,** they only see "An open request about this in this room may already cover it." No key, no summary, nobody's name.
- **The room's note.** If facilities wrote down what fixed this room last time, it shows here.

### Room notes

Resolve a request from the room panel. The request moves to Done through its own workflow, what fixed it goes on as a comment, and the app drafts a note for the room. A person approves it before anyone else sees it. Then it shows on the room, on the help center when someone picks that room, and in Rovo.

### The Office Map agent

![rovo](../img/rovo.png) <!-- TODO swap after 11/15 -->

One Rovo agent with ten actions. Every one runs as the person asking. It reads with six (repeat problems, open requests, a matching request, room notes, and two drafts) and writes with four (raise a request, add me as a request participant, save a room note as a draft, save a Confluence page).

With the sample office loaded on the demo site, I asked Rovo:

> **What keeps breaking in the office?**
> There are 3 repeat problems in the office from the last 90 days. Level 2 Bathrooms (Plumbing): 8 requests (6 on Level 2 and 2 directly below on Level 1). Bathrooms are usually stacked on the same pipes, so it is worth a plumber checking the drain stack. Level 1 Harbour (Heating & cooling): 4 requests... Level 1 Kitchen (Plumbing): 3 requests...

> **The aircon in Harbour is freezing**
> That looks already reported: FAC-521 "Sample: Harbour is freezing again" (Waiting for support, raised today). I can add you as a request participant so you get the same updates, instead of a second request.

Those are sample requests. Without the sample office, the demo site's requests have no repeat problems, and Rovo said so.

The same ten actions also run in a chat panel on the queue page, **Ask Office Map**, for sites without Rovo. There, a write shows a confirm card first. I clicked Add me and raised one "Sample:" request, then deleted it.

DRAFT: **Rovo in Automation.** A flow on the demo site, "Office Map agent: note on new requests", asks the agent about each new Facilities request and leaves an internal note. It's a draft: the Use agent step needs the site owner to click Connect before it can run. Not proven yet.

### Office guide in Confluence

The **Office Map guide** macro puts the live map on a Confluence page, with Known issues by room, "Not working right now", "Where things are" and "New here?".

## How we built it

- **One Forge app:** a JSM queue page, a help center request-create panel, a Confluence macro, a Rovo agent with ten actions, a trigger, and an indexed entity property for JQL.
- **The office:** React, three.js and React Three Fiber in Custom UI, ported from the prototype.
- **Data stays in Atlassian.** A request's spot is an issue property. Room notes are in Forge storage. The app makes no outside calls.
- **An overnight factory.** The work is split into one-page briefs, each with "Done when" lines a check or a screenshot can settle. An agent builds each brief in its own git worktree. Two reviewers, Claude and an OpenAI model, review it separately, and a third model breaks a tie. A brief is done when every line has its proof: a test, a passing check or a screenshot.
- **Tests:** 81, run by `npm test`. For the sample office and the help center check, I broke each safety rule on purpose, 15 rules in all, and a test caught every one.

## Challenges we ran into

- **The first real run of Load sample office failed.** A wrong import broke every storage call. It stopped before creating anything, and a count of the site afterwards showed nothing changed. The fix came with a test that loads the file the way Node does.
- **Add me returned a 404.** Sample requests are made through the Jira API, so they have no request type, and JSM's participant API can't see them. Add me now falls back to the Request participants field.
- **The help center panel never loaded** when the script went straight to the form. Going through the help center tile and scrolling down works. It took a run that waited 90 seconds for nothing to find that.
- **Who can see what.** The help center check runs as the app, because customers can't search issues. Then it asks Jira, as the customer, whether they can open the match. Anything but a clean yes gets the hedged line.

## Accomplishments that we're proud of

- **Real data stayed as it was.** 266 Facilities requests before and after the runs that wrote to the demo site.
- **Rovo found the stacked bathrooms.** Eight requests across two floors, answered as one place worth a plumber's look.
- **The whole loop runs inside Atlassian:** report on the help center, see it on the map, resolve it, leave a note, see the note next time.

## What we learned

- **The model drops hedges.** My action said the stacked bathrooms "may be one problem". Rovo's answer left that phrase out. It still named no cause, but the wording I wrote isn't always the wording people get.
- **Proven as an admin isn't proven as a customer.** An admin can open every request, so the real site only showed the allowed path. The refused path is proven by unit tests and a labelled local preview, not by a real customer.

## What's next for Office Map

- **Turn on the Automation note,** once the site owner connects Automation to Rovo.
- **Run it as a real help center customer,** with two customer accounts and an organization.
- **Show the approver's name** on a room note. It shows "Facilities" today.
- **Your own office.** Today the office is one plan in the code. DRAFT: next step for loading a real floor plan.
