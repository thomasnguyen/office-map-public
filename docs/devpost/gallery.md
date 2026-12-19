# Devpost image gallery

In upload order. Devpost's image gallery is uploaded by hand: drag these in this order, and paste each caption.
Devpost shows a gallery GIF as a still of its first frame, so each of these starts on its last frame.
Made by `npm run loops` (and the stills by `npm run shots`, `npm run shots:site`) in `app/` from `app/e2e/shots.json`;
`npm run loops -- --hq` remakes a loop at 60 fps, with an 800 px GIF at 30 fps. Re-upload any GIF it remade.
The cover is `docs/img/devpost/cover.jpg`, a 3:2 still.

1. `docs/img/devpost/thumb.jpg`: Office Map: facilities requests on a 3D map of your office, inside Jira Service Management.
2. `docs/img/devpost/loops/repeat-pipe.gif`: Bathrooms stacked on two floors: the office turns to glass and a pipe joins them.
3. `docs/img/devpost/loops/queue-in-jira.gif`: The map inside the Jira Service Management queue: Jira issues holding labelled sample content, pinned by room.
4. `docs/img/devpost/loops/help-center.gif`: On the help center form: the room and the problem picked, the open request that may be the same, and Add me instead of a duplicate.
5. `docs/img/devpost/loops/room-note.gif`: A room's requests, and the note that says what fixed it last time.
6. `docs/img/devpost/loops/resolve-note.gif`: Resolving a request drafts the fix as a room note, which a person approves.
7. `docs/img/devpost/loops/rovo.gif`: The Office Map agent in Rovo, told the aircon in Harbour is freezing: it finds the open request and offers Add me.
8. `docs/img/devpost/loops/rovo-repeat.gif`: Asked what keeps breaking, the agent names three repeat problems and what is worth checking.
9. `docs/img/devpost/loops/rovo-answer.gif`: Asked what has been fixed in the kitchen, the Office Map agent in Rovo answers from the room note: the washer on the tap.
10. `docs/img/devpost/loops/ask-office-map.gif`: Ask Office Map what keeps breaking, and it answers from the requests.
11. `docs/img/devpost/loops/automation-note.gif`: Rovo in Automation leaves an internal note on a new request: nothing like this is open in Harbour.
12. `docs/img/devpost/loops/confluence-guide.gif`: The same office on a Confluence page, with room notes as known issues.
13. `docs/img/devpost/loops/place-on-map.gif`: A request with no location: Place on map, click the room, and the pin drops in.
14. `docs/img/devpost/loops/repeat-list.gif`: The repeat problems list names each room and its count, and a click goes there.
15. `docs/img/devpost/loops/floor-plan-traced.gif`: A floor plan picture, traced into rooms you check before saving.
16. `docs/img/devpost/loops/floor-lift.gif`: Level 2 lifts off Level 1 and the pins drop in as the walls rise.
17. `docs/img/devpost/loops/jql.gif`: A request's room is an indexed issue property, so Jira's own search finds it: officeMapRoom = "l1-harbour".
18. `docs/img/devpost/loops/try-it.gif`: A new space starts empty, and one click loads 25 labelled sample requests.
19. `docs/img/devpost/loops/create-space.gif`: With no service space yet, one click makes a Facilities space.
20. `docs/img/devpost/loops/tour.gif`: A five-step tour: each click opens the thing it names and ticks itself off.
21. `docs/img/devpost/loops/preview.gif`: The public preview: sample data, no install, and a bar that says so.
22. `docs/img/devpost/interest.png`: Early interest: four LinkedIn replies to "Would you use Office Map?"

The stills behind them (not uploaded unless a loop is refused):

- `docs/img/devpost/01-queue-in-jira.png`: The Facilities queue in Jira, every open request pinned where it happened.
- `docs/img/devpost/02-try-it.png`: A new space starts empty. One click loads 25 labelled sample requests.
- `docs/img/devpost/03-tour.png`: The sample office, pinned, with a five-step tour that ticks itself off.
- `docs/img/devpost/04-both-floors.png`: Both floors at once, shaded by how many requests are open.
- `docs/img/devpost/05-repeat-problem.png`: Same problem in the rooms above and below. Worth checking if it's one pipe.
- `docs/img/devpost/06-room-note.png`: A room's requests, and the note that says what fixed it last time.
- `docs/img/devpost/07-place-on-map.png`: No location yet? Place on map, then click the room.
- `docs/img/devpost/08-help-center.png`: The help center form: pick the room. Already reported? Add yourself instead.
- `docs/img/devpost/09-ask-office-map.png`: Ask Office Map what keeps breaking. It answers from the requests.
- `docs/img/devpost/10-floor-plan-traced.png`: A floor plan picture, traced into rooms you check before saving.
- `docs/img/devpost/11-confluence-guide.png`: The same office on a Confluence page, with room notes as known issues.
- `docs/img/devpost/12-rovo.png`: The Rovo agent, asked about the aircon in Harbour.
- `docs/img/devpost/13-apps-page.png`: Apps › Office Map lists your service spaces.
- `docs/img/devpost/14-create-space.png`: No service space yet? One click makes a Facilities space.
- `docs/img/devpost/15-both-floors-lift.gif`: Both floors: Level 2 lifts off Level 1.
- `docs/img/devpost/16-pipe-view.gif`: The stacked bathrooms: the office turns to glass and a pipe joins them.
- `docs/img/devpost/17-preview.png`: The public preview: sample data, no install, and a bar that says so.

Loops made but not in the gallery: agent-land.gif, agent-tour.gif.
