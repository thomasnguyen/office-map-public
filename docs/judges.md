# Office Map: setup for judges

## The short way: three steps

You need a Jira Service Management site where you're an admin. A service space isn't needed: Office Map makes one.

1. Open the [install link][install], pick your site and click **Install**.
2. In Jira's sidebar, open **Apps › Office Map**. Click **Open Office Map** on a service space, or
   **Create a Facilities space for me** if the site has none (Jira takes about 20 seconds to build it, then the page
   opens it). Then click **Try it with sample data**: it adds 25
   made-up requests, each labelled Sample, and one sample room note. That takes up to a minute; while it runs you
   can already click **See both floors**.
3. Click the five steps of **Take the tour**, left to right. Each one opens the thing it names: both floors, the
   repeat problem, a room panel, the help center's report form, and the agent's chat. **Remove sample requests** at
   the bottom of the request list takes the sample out again.

No site handy? Preview the 3D office: https://officemap-1pt.pages.dev/preview/ (a preview with sample data, nothing to install; the real app runs inside Jira Service Management).

![Apps › Office Map: the site's service spaces, and Create a Facilities space for me](img/judges-apps-page.png)

![The queue page with one button: Try it with sample data](img/judges-try-it.png)

![The tour's second step: the repeat problem on both floors](img/judges-tour.png)

That is the whole test. Everything below is the long way, for reference: each screen by hand, what each permission
is for, and what to do when something doesn't show.

## The full guide

This takes about 15 minutes: 5 to install and set up, 10 for the tour. Every button named here is the label you'll see
on screen. The screenshots come from a run on a fresh site (Dec 4, 2026): an empty Jira Service Management site that
had never had Office Map. The two above are from the same site, taken again on Dec 4 with the one-click start.

## 1. What you need

- **A Jira Service Management site where you're an admin.** Required. Office Map works on one service space; a space
  made from the Facilities template fits best, but any service space works. No service space yet? **Apps › Office
  Map** makes one for you (**Create a Facilities space for me**), or see below to make it by hand.
  No Jira Service Management on your site? Add its Free plan from admin.atlassian.com (in Apps, add Jira Service
  Management), or make a new free site with it.
- **Confluence on the same site.** Optional. Only for the office guide macro.
- **Rovo on the same site.** Optional. Only for the Office Map agent in Rovo chat. Without it, the chat panel on the
  queue page runs the same actions (part 6).

### No service space yet: make one by hand from the Facilities template (2 minutes)

**Apps › Office Map › Create a Facilities space for me** does this in one click: a space called Facilities, from the
same template, with you as its lead. By hand:

1. In Jira's sidebar, **Spaces › +** (Create space).
2. Under Categories pick **Facilities**, then **Facilities service management**, then **Use template**.
3. **Select a company-managed space**.
4. Name it what your team would (we used **Workplace**; Jira makes the key, WOR). Team type: **Facilities**. Leave
   Channel access on Open. **Create space**.

On our run Jira showed "Space not created" while it was in fact made. If you see that, reload: the space is in your
sidebar.

## 2. Install

1. Open the [install link][install]. The page lists the permissions Office Map asks for, and links the developer's
   privacy policy: https://officemap-1pt.pages.dev/. Click **Get app**.
2. Under "Select a site to install this app on", pick your site.
3. Jira is always installed. Tick **Confluence** too if you want the office guide macro.
4. Click **Install**. There's no separate consent screen: the permissions on the first page are what you agree to.
   Wait for **Installation successful** next to Jira (and Confluence). It took about a minute on our run. Here is what
   each permission is for (from `app/manifest.yml`):

| Permission | What Office Map uses it for |
|---|---|
| `read:jira-work` | Read your space's requests and the room each one is in |
| `write:jira-work` | Save a request's spot on the map; create, move and delete the sample requests |
| `storage:app` | Remember which sample requests it made (so remove deletes only those), the room notes and your office plan |
| `read:servicedesk-request` | Help center panel: find which space a help center belongs to, read a request's participants |
| `write:servicedesk-request` | "Add me": make the person a request participant on the open request they picked |
| `manage:jira-configuration` (the install page calls it "Manage Jira global settings") | **Create a Facilities space for me** only: create the service space, as the Jira admin who clicked. Nothing else uses it |
| `read:space:confluence` | The agent's "save to Confluence": find the space to write in |
| `write:page:confluence` | The agent's "save to Confluence": create the page, as the person asking |
| Outside call: `officemap-ai-proxy.corgi-quest.workers.dev` | Upload a floor plan only: the picture goes to a vision model that traces the rooms. Nothing else leaves Atlassian |

![The install page with the permissions it asks for](img/judges-consent.png)

## 3. Open it and pick your space

1. In Jira's sidebar, **Apps › Office Map** lists your service spaces: click **Open Office Map** on one. Or open the
   space yourself, then **Queues › Office Map** (in the queue list on the left).
2. The first time, an admin sees **Try it with sample data** (the short way, above: it picks the request type and
   loads the sample office in one click). To pick the request type yourself, click **Choose a request type instead**.
   The row then reads "Office Map isn't set to a service space yet", with a **New requests** select and
   **Use this space for Office Map**. Pick the request type new requests should use (on a Facilities space
   it already shows **Report a maintenance issue**) and click **Use this space for Office Map**.
3. From then on the page says **Office Map uses <your space> · Change**. Click **Change** to pick another space.

The help center panel, the Confluence guide and the agent all follow this choice. People who aren't admins don't see
the prompt.

![The "Use this space for Office Map" prompt on a new space](img/judges-space-picker.png)

## 4. Load the sample office

If you clicked **Try it with sample data**, this is done: go to part 5.

A new site has no requests on a map, so the office looks empty and the list says "<your space> has no requests yet" (on our run: "Workplace has no requests yet"). Click
**Load sample office** (in the request list; once loaded, **Remove sample requests** sits at the bottom of the list).
It takes up to a minute.

What appears:

- 25 made-up requests in your space. Every summary starts with "Sample:" and every one has the label
  `office-map-sample`. Some are moved to a done status through your space's own workflow.
- A pin on the map for each open one, on a two-floor sample office (Level 1 and Level 2).
- A **3 repeat problems** pill at the top left of the map.
- One room note on Harbour, tagged Sample (its text starts "Sample note:"), so there's a note to read before you
  write one. **Remove sample requests** deletes it with the requests.

Jira's search can take a minute or two to list new requests. If the list looks short, wait and reload.

![The queue page with the sample office loaded](img/judges-sample-loaded.png)

## 5. A 10-minute tour

With the sample office loaded, the **Take the tour** row under the app's bar opens steps 1, 2, 3 and 5 for you and
asks the chat panel's question (part 6). Here they are by hand, with the rest. **Hide tour** puts the row away;
**Take the tour** in the app's bar brings it back.

1. **Both floors.** Click **Both floors** (bottom left of the map). Level 2 lifts off Level 1. **Level 1** and
   **Level 2** go back to one floor.
2. **Repeat problems and the pipe.** Click **3 repeat problems** (on a wide screen it's already a list), then the Level 2 Bathrooms line. The rest of the
   office turns to glass, and a pipe joins those bathrooms to the Level 1 bathrooms below. The hint says they "may be
   one problem". It never names a cause. **All repeat problems** goes back.
   ![Both floors, the stacked bathrooms](../app/proof/11-shots/3-both-floors-stacked-pair.png)
3. **A room panel and its room note.** Click Harbour on Level 1. Its panel shows the sample room note and lists the
   room's requests. To write a note yourself: click an open
   one, then **Resolve**. Under "What fixed it?", type what you did and click **Resolve**. The next step drafts a room
   note: click **Approve and save**. The room gets a green note mark. (**Save draft** keeps it unapproved; only
   approved notes show to anyone else.)
   ![The room panel with a room note](../app/proof/11-shots/4-room-panel-with-note.png)
4. **Place a pin.** Close the panel. In the list, find a request that says "No location yet" and click
   **Place on map**. The banner says "Click where <key> is". Click the floor. The pin saves to the request.
5. **The help center.** Open your space's help center and the request type you picked in part 3 (on a Facilities
   space: **Report a maintenance issue**). Scroll to "Where is it?" and click the Kitchen on Level 1, then pick **Plumbing**
   under "What kind of problem?". The sample office has an open plumbing request there, so the panel shows it with
   **Add me to <key>**. Click it: you become a request participant instead of filing a duplicate. If the room has an
   approved note, it shows beside the map under "Facilities already know about this". You don't have to send the form.
   ![The help center panel offering Add me](../app/proof/21-portal-addme.png)
6. **Your own office.** Back on the queue page, click **Set up your office** (top right of the app's bar, admins only).
   Draw rooms with the **Rooms** tool, add doors with the **Doors** tool, or **Start from the sample office**. To try
   the floor-plan reader: **Upload a floor plan**, choose a PNG, JPEG or one-page PDF of one floor, type the building's
   width in metres, then **Trace rooms**. The rooms come back as an unsaved draft; check each one. **Cancel** leaves
   everything as it was. If you do click **Save office**, **Reset to sample** puts the sample office back.
   ![A traced floor plan in the builder, an unsaved draft](img/judges-upload.png)
7. **The Confluence guide** (if you added Confluence). Edit any page, **Insert › Office Map guide** (or type
   `/Office Map guide`), then **Publish** (**Update** on a page that was already published). It shows the live map, read-only, with Known issues by room.
   ![The Confluence office guide](../app/proof/11-shots/5-confluence-guide.png)
8. **Rovo** (if your site has it: then Jira's top bar has an **Ask Rovo** button; a new site may not). In Jira's top bar, **Ask Rovo › Change agent**, type "Office Map" in Search agents,
   pick **Office Map agent**. Ask "What keeps breaking in the office?" With the sample office loaded it names the
   repeat problems from step 2.
   ![Rovo naming the repeat problems](../app/proof/08-rovo-what-keeps-breaking.png)

## 6. Where Rovo isn't available

On the queue page, click **Ask Office Map** (top right of the map). A chat panel opens with the same actions the Rovo
agent has. It offers starters, including "What keeps breaking in the office?" and "The aircon in Harbour is freezing".
Reads run straight away. Anything that changes something (raise a request, add you, save a note or a Confluence page)
waits for you to confirm it. If your request form has required fields (the Facilities template's asks the type of
issue, the location and the priority), the **Raise request** card says what Office Map fills in, under "Also sets". The
panel's subtitle says "The same actions as the Rovo agent". Where Rovo is on the site
it says "Also in Rovo chat" and shows **Open in Rovo**.

![The chat panel on a site without Rovo](img/judges-chat-panel.png)

## 7. Clean up and uninstall

1. **Room notes you made in the tour:** open the room's panel and click **Delete** on the note.
2. **Sample requests:** at the bottom of the request list, **Remove sample requests**, then confirm with
   **Delete 25 sample requests**. The sample room note on Harbour goes with them. It deletes only requests the app made, that still carry the `office-map-sample` label
   and still start with "Sample:". Your other requests aren't touched. A sample request you've edited away from that
   is left alone; delete it by hand if you want it gone.
3. **Your own office plan:** **Set up your office › Reset to sample**, if you saved one.
4. **Uninstall:** Jira **Settings › Apps › Manage apps**, find Office Map, **Uninstall**. Do steps 1 to 3 first: they
   need the app. The map spots stay on your requests as issue properties (`officeMap.location`). Nothing reads them once
   the app is gone.

## 8. Troubleshooting

- **The map panel isn't on the help center form.** Check which space Office Map uses (part 3, **Change**). The panel
  shows only on that space's help center. Other help centers show nothing.
- **The Office Map agent isn't in Rovo.** Rovo isn't on your site, or isn't on for your account. Use **Ask Office Map**
  on the queue page instead (part 6).
- **Upload a floor plan seems stuck.** The trace takes up to a minute, sometimes a little more. Leave the dialog open.
  If it fails, try a clearer picture and type the building's depth as well as the width.

[install]: https://developer.atlassian.com/console/install/06b9f6b6-329e-4c9a-8dc7-a6d22117d0df?signature=AYABeOWvz9OQQVZv5%2Fjgyr3rGiQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBe9wouKVW72ouVI0MC5x0yAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJ882TdJlEmsE6MeTgIBEIA7IKUJxWrPgDfO6U5A%2FwTm3b84%2FEm2DDGXRhMkGvups5JU%2FKjyF1G3iNxn70bj7SPYsvP6JvtdBG4qd7MAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGD1grqZLjT7%2FijZA4QFoyWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMwb%2F8uG%2Fm4b3PEyILAgEQgDve3T7bkbDjFccFhiuqjmhDCE0E%2BM%2FUd%2FEaU5kQ7dkzeP7EpRgGChugyAWsDWdELuA%2F4I9V7JQ7D6T9YQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY99boTziUBkhujL8Ee7eRAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyOCoy6fpqxAtx672ECARCAO0n1FELKeBg4F7nqJnA2pwJVcQ%2FCLYeL1UFDJcT6SJhrtD86%2F4P5BS6TSE7r6%2B3QgFOAOGp4PMwjUaNvAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGAXPkHvDF59NP3ihN7nCEX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0JvlORKWVBPX8i1ouimLDvkH9Zi399%2FRWw5tsnNivXJ%2B2bUwBkB3gi7UwA3aoeFU4uXRD5%2B4UW0O2TSNSHv1Fpwo%3D&product=jira&product=confluence
