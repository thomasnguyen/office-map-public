// Drive Office Map on the real site with named actions, chained in one browser session, using the
// owner's saved login (factory/state/auth.json, written by save-session.mjs). For agents and humans who
// need to get to a screen fast. See docs/feature-map.md for what each action shows.
//
//   node app/e2e/drive.mjs [--site demo|dev] [--project FAC] [--headed] [--gpu] [--timeout ms] [--width px] [--url page] [--restore] [--force] [--keep-note] <action> ...
// --url with the local preview (http://localhost:5191/?standin) dry-runs a chain on the stand-in, off the site;
// --width 1040 makes that page as narrow as the app's frame in Jira. --reduced-motion opens the page as a browser
// set to reduce motion does (the map then cuts where it would fly).
//
// Actions (run left to right):
//   queue                   open the JSM queue page and wait for the 3D office
//   list                    print the queue's rows: key, pin, where, sample or not, and whether it has a place button
//   floor:<1|2|both>        click the floor tab (queue page or portal panel, whichever is open)
//   place:sample@<roomId>   WRITES: the same, on the first sample request that has no spot
//   place:<KEY>@<roomId>    WRITES: "Place on map" on KEY, click the middle of roomId, wait for the save.
//                           On a request that isn't sample it refuses unless you pass --restore (puts
//                           officeMap.location back as found when the run ends, pass or fail) or --force
//                           (leaves the new spot there, with a warning)
//   sample:load             WRITES: "Load sample office" (labelled Sample: / office-map-sample)
//   sample:remove           WRITES: "Remove sample requests", confirm (deletes only the app's sample requests)
//   perf:<file.json>        queue page: measure the map (frames drawn at rest, floor-switch stalls, orbit fps, click to
//                           settled) and write the numbers. Reads only. Use --chrome --dpr 2 (real Chrome, the Mac's GPU)
//   portal                  open the help center's "Report a maintenance issue" form, wait for the map panel
//   room:<roomId>           click that room on the map: the room panel on the queue page, the pin on the portal panel
//   note:make               WRITES: resolve the open sample request in Harbour (or the first placed one), approve the drafted
//                           room note. Sample requests only. The note is deleted again by note:remove, or when the run
//                           ends (--keep-note keeps it after a clean run, for a demo site)
//   note:remove             WRITES: delete the note this session's note:make saved (by id, from the room panel)
//   note:remove:<id>@<room> WRITES: delete a note an earlier --keep-note run kept (the id it printed)
//   guide                   open the Confluence office guide page (app/proof/10-page-url.txt) and wait for the macro
//   repeat[:<n>]            queue page: open "Repeat problems"; with n, pick the nth one (a stacked pair opens Both floors)
//   kind:<category>         portal: pick a category chip (plumbing, hvac, electrical, ...) and wait for the duplicate check
//   addme                   WRITES: portal, after kind: click "Add me to <KEY>" on the duplicate (sample requests only),
//                           wait for "You're now a request participant", check with the REST API. sample:remove
//                           deletes the request, and the participant with it.
//   agent:place             WRITES (brief 43): raise "Sample: the sink upstairs is leaking again" with no map spot, wait for
//                           the agent to pin it (placedBy agent), print the time and its internal note, delete it by key.
//                           REST only, no page. Load the sample office first for the repeat-problem note
//   agent:live:<dir>        WRITES (lane 45): the same raise, with the queue page already open: shoots the page every second
//                           until the agent's pin lands on it with no reload, opens the request's card for the agent's
//                           note (om-agent-note), shoots it, deletes the request by key. <dir>/live.json has the times
//   agent:beat:<dir>        WRITES (lane 46): agent:live, then with the request still there, asks the chat "What's going on
//                           upstairs?" and shoots the tour, checks the chat's repeat-problem count is the map's, then deletes
//                           the request by key. Every shot passes snap:'s email check. <dir>/beat-*.png, live.json
//                           (e2e/agent-beat.mjs runs it under the env lock with a census before and after)
//   agent:hold              WRITES (lane 46): agent:live's raise on the open queue page, waits for the agent's pin to land on
//                           it, and keeps the request until the chain ends (pass or fail), then deletes it by key. Its key
//                           stands in for "held" in a later cue: (cue:land:l2-bath:held:once), so a Devpost loop replays a
//                           landing the agent really made, on a Sample request
//   automation              open the space's Automation list, find "Office Map agent: note on new requests", print its state
//   office:open             queue page: open "Set up your office" (the room builder), read-only until you save
//   office:setup            WRITES: draw the test office in the builder (one floor, 16 m x 10 m, five rooms, three
//                           doors, building "Sample: Office Map test office") and save it as the site's office plan.
//                           Refuses if the site already has a saved plan. Run office:reset after; a failed chain resets
//                           by itself if this session saved
//   office:reset            WRITES: "Reset to sample" in the builder: deletes the saved plan, every map shows the sample office
//   office:upload:<file>@<w> builder: "Upload a floor plan" with a picture (a name in test/fixtures/plans/, or a path) and the
//                           building's width in metres; waits for the traced draft. Saves nothing. Writes the draft to
//                           $TRACE_OUT/<name>.traced.json when TRACE_OUT is set (e2e/plan-trace-eval.mjs --provider site)
//   office:fix              builder: renames the first traced room the office didn't have to "Training room", a quiet room
//   office:correct          builder, after office:upload: fixes what the trace really got wrong. The traced room furthest from
//                           the picture's answer file (<plan>.truth.json, rooms by name, more than 0.08 of the plan off) is
//                           clicked and dragged onto the spot the faint picture draws it (and one edge handle, before or
//                           after, if its size is more than 0.5 m off), in slow eased glides a take films. No room that far off (or no
//                           answer file): the typed rename of office:fix instead. Saves nothing; says which it did
//   office:save             WRITES: "Save office" (says yes if the builder lists requests in removed rooms). office:reset after
//   office:cancel           builder: Cancel, nothing saved
//   space                   queue page: what Office Map's service space is (brief 31): the prompt "Use this space for
//                           Office Map", or "Office Map uses <Space> · Change". Admins of the space only; reads only
//   space:change            queue page: click "Change" (opens the prompt again; nothing saved)
//   space:choose[:<type>]   WRITES the app's setting (not Jira data): pick the request type (by name; default the
//                           prompt's own pick) and click "Use this space for Office Map", for the page's space
//   space:clear             WRITES the app's setting: back to "nothing chosen" (through the e2e hook), so the prompt shows
//   try                     WRITES (brief 36): the one-click start. Clicks "Try it with sample data" (an admin, nothing
//                           chosen, no sample office: space:clear and sample:remove first), which chooses this space
//                           with the best request type and loads the sample office; waits for the tour
//   tour:<1-5>[@<file.png>] click a step of "Take the tour" and wait for what it opens (both floors, the stacked
//                           pair, the room panel, the help center form in a new tab, the chat's answer). Reads only.
//                           tour:4@<file.png> also shoots the new tab before closing it
//   tour:hide / tour:show   "Hide tour", and "Take the tour" in the app's bar
//   home                    open Apps › Office Map (brief 38): prints its state and the service spaces it lists. Reads only
//   home:open:<KEY>         on that page, click "Open Office Map" on a space; lands on its queue page
//   home:create             WRITES A JIRA SPACE: clicks "Create a Facilities space for me" and waits for the new space's
//                           queue page with "Try it with sample data". Refused on the demo and dev sites: pass --url
//   shot:<file.png>         screenshot the page
//   snap:<file.png>[#<testid>] the Devpost shot (brief 40): reads the visible text of the page and every frame first and
//                           refuses (exit 1) on an email address or a site name; then the page, or just the element with
//                           that data-testid (in any frame). Exit 1 if the test id isn't on the page
//   film:<file.gif>@<ms>[#<testid>] a short looping GIF (brief 40): the same text check as snap:, then frames of the
//                           page (or that element) for ms while the next action runs; ffmpeg makes the GIF (960 px wide)
//   loop:<dir>@<ms>[#<testid>] a smooth loop's frames (brief 41): the same text check as snap:, then the page's clock is
//                           stepped 30 ms at a time and each frame is shot, while the actions after it run. Every frame is
//                           drawn, so the take is smooth however slow the machine is. Frames go to <dir>; e2e/loops.mjs
//                           (npm run loops) makes the AVIF and the GIF. Ends when ms of the page's time have passed.
//                           --loop-fps <n> steps the clock 1000/n ms instead (60 for the README loops: npm run loops -- --hq)
//   cue:<land:roomId|tour:a,b,c> queue page: play an agent cue on the map (brief 44) the way the agent's chat does:
//                           cue:land:l2-bath (the room's newest open request lands again; add :once for no glass view),
//                           cue:tour:l1-harbour,l2-bath,l1-kitchen. The page only: nothing is written anywhere
//   beat:<ms>               while loop: records, wait that long in the page's time (a plain wait otherwise)
//   orbit:<px>@<ms>         drag the map sideways by px over ms of the page's time, eased (a slow turn of the camera)
//   sway:<px>@<ms>          orbit out by px and back in one held drag, never resting (a seamless loop)
//   dolly:<px>              the mouse wheel over the map (negative: the camera moves in), then a settle
//   scroll:<px>@<ms>        scroll the page that holds the Office Map frame down by px over ms of the page's time, eased
//   fold / unfold           queue page: fold the request list away (the map gets the width), or bring it back
//   goto:<path>             open another page of the same site (e.g. /issues/?jql=...), wait for it to settle. Reads only
//   ask:<words_with_underscores> queue page: open Ask Office Map, type the question, send it, wait for the answer. Reads only
//   panel:close             queue page: close the room panel
//   tap:<name_with_underscores> click the first button with that name on the page itself (Jira's own, e.g. tap:Filter)
//   bare                    queue page: hide the map's own buttons (the repeat pill, Ask Office Map, the floor tabs) for a
//                           picture of the office alone (the Devpost cover, e2e/cover.mjs). The page only, nothing saved
//   click:<testid>          click the first element with that data-testid (in any frame), wait 1.5 s
//   wait:<ms>               wait
//   nav                     press "[": fold (or unfold) Jira's own sidebar, so the app gets the width
//   top                     scroll the page so the Office Map frame sits near the top
//
// The demo video's takes (e2e/takes.mjs) add --fps <n> (loop: at that frame rate in real time, the pointer glides
// 420-620 ms onto each target, emails and site names are blanked as they appear, live waits are jump cuts) and:
//   hover:<testid> / hover:text:<words> move the pointer onto it and rest. Reads only
//   rest:<x>,<y>            park the pointer at fractions of the window (clear of avatars and people fields)
//   rest:by:<testid>        park it just left of that element (a button shown, not pressed: the help center's Send)
//   type:<testid>=<words>   click a field (Jira's own test ids too) and type a key at a time. Reads only on Jira's filters
//   cursor:hide / cursor:show   the drawn pointer, for a take with no hand in it (the orbit)
//   repeat:close            tuck the Repeat problems list back to its pill
//   sidebar:fold / sidebar:open / sidebar:link:<name>   Jira's own sidebar; the last clicks a link in it (Office Map)
//   appwait                 after sidebar:link: wait for the Office Map frame (a jump cut until it is on the page)
//   resolve:<word>@<roomId>=<what_was_done> WRITES: the room panel's open sample request whose summary has the word:
//                           Resolve, type the fix, hold on the drafted note, Approve and save. Removed at the end like note:make
//   raise:Sample:_<summary> WRITES: a labelled Sample request through the JSM API, deleted by key when the chain ends
//   issue:raised            open that request's issue view;  notewait  jump cut until Automation's note is on it
//   rovo:open / rovo:ask:<question>  Ask Rovo with the Office Map agent; ask types it, jumps over the thinking, and
//                           lets the answer play. Reads only (never clicks a confirm)
//   testids[:<filter>]      print the data-testid values on screen, in every frame (for writing a take)
//
// Nothing is ever sent from the portal form. Exits 1 on the first failed action.
import { chromium, request } from 'playwright'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { queuePageUrl, DEFAULT_AUTH, readLocation, restoreLocation, LOCATION_PROP, privateText } from './lib.mjs'
import { GPU_ARGS, PROBE, measure } from './perf.mjs'
import { runAgentPlaces } from './agent-places-path.mjs'

const BEAT_QUESTION = "What's going on upstairs?"
const CATEGORY_LABELS = { hvac: 'Heating & cooling', plumbing: 'Plumbing', electrical: 'Electrical', cleaning: 'Cleaning', av: 'AV & screens', furniture: 'Furniture', other: 'Other' }
/**
 * loop: draws its own pointer, because a headless page has none. Every frame passes mouse moves and presses up to the
 * top page (adding its own frame's offset on the way); the top page eases an arrow towards the last spot and rings a
 * press. All on requestAnimationFrame, so it moves in the take's stepped time. Hidden until the take starts.
 */
const CURSOR = () => {
  if (window.__omCursor) return
  const top = window === window.parent
  const up = (kind, x, y) => (top ? window.__omCursor.on(kind, x, y) : window.parent.postMessage({ __omCursor: kind, x, y }, '*'))
  window.addEventListener('message', (e) => {
    const d = e.data
    if (!d || !d.__omCursor) return
    const f = [...document.querySelectorAll('iframe')].find((el) => el.contentWindow === e.source)
    if (!f) return
    const r = f.getBoundingClientRect()
    up(d.__omCursor, d.x + r.left + f.clientLeft, d.y + r.top + f.clientTop)
  })
  for (const kind of ['mousemove', 'mousedown']) window.addEventListener(kind, (e) => up(kind, e.clientX, e.clientY), true)
  const c = (window.__omCursor = { x: 0, y: 0, tx: 0, ty: 0, el: null, shown: false, last: 0, rings: [] })
  if (!top) return
  c.on = (kind, x, y) => {
    // a video take (--fps): a long move is one eased glide of 420-620 ms, as a hand moves a mouse; short ones (a drag's
    // steps) follow at once
    const d = Math.hypot(x - c.x, y - c.y)
    if (window.__omCursorEase && c.shown && d > 24) { c.from = { x: c.x, y: c.y }; c.t0 = performance.now(); c.dur = Math.min(620, Math.max(420, 300 + d * 0.35)) }
    else if (window.__omCursorEase) c.from = null
    c.tx = x; c.ty = y
    if (!c.shown) { c.x = x; c.y = y }
    if (kind === 'mousedown' && c.shown) c.rings.push({ x, y, t0: performance.now() })
    c.kick()
  }
  c.show = () => {
    const el = (c.el = document.createElement('div'))
    el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none'
    el.innerHTML = '<div data-ring style="position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2.5px solid #0c66e4;background:rgba(12,102,228,.16);opacity:0"></div>'
      + '<svg data-arrow width="26" height="26" viewBox="0 0 24 24" style="position:fixed;left:0;top:0;filter:drop-shadow(0 1px 2px rgba(9,30,66,.45))"><path d="M5 2.5v17.2l4.6-4.3 2.9 6.6 2.7-1.2-2.9-6.5h6.2z" fill="#172b4d" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    document.documentElement.appendChild(el)
    if (!c.tx && !c.ty) { c.tx = c.x = innerWidth * 0.55; c.ty = c.y = innerHeight * 0.7 }
    c.shown = true
    c.draw()
  }
  c.hide = () => { c.el?.remove(); c.el = null; c.shown = false }
  c.draw = () => {
    if (!c.el) return
    c.el.querySelector('[data-arrow]').style.transform = `translate(${c.x - 5}px, ${c.y - 2.5}px)`
    const ring = c.el.querySelector('[data-ring]')
    const r = c.rings.at(-1)
    const k = r ? (performance.now() - r.t0) / 420 : 1
    if (r && k < 1) { ring.style.opacity = String(1 - k); ring.style.transform = `translate(${r.x}px, ${r.y}px) scale(${0.35 + 0.9 * (1 - Math.pow(1 - k, 3))})` } else { ring.style.opacity = '0'; c.rings.length = 0 }
  }
  let running = false
  c.kick = () => {
    if (running || !c.shown) return
    running = true
    c.last = performance.now()
    const step = () => {
      const now = performance.now()
      const dt = Math.min(0.1, Math.max(0, (now - c.last) / 1000))
      c.last = now
      if (window.__omCursorEase) {
        const k = c.from ? Math.min(1, (now - c.t0) / c.dur) : 1
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
        c.x = c.from ? c.from.x + (c.tx - c.from.x) * e : c.tx; c.y = c.from ? c.from.y + (c.ty - c.from.y) * e : c.ty
        if (k >= 1) c.from = null
      } else {
        const a = 1 - Math.exp(-dt * 13)
        c.x += (c.tx - c.x) * a; c.y += (c.ty - c.y) * a
      }
      const near = Math.abs(c.tx - c.x) < 0.3 && Math.abs(c.ty - c.y) < 0.3
      if (near) { c.x = c.tx; c.y = c.ty }
      c.draw()
      if (!near || c.rings.length) requestAnimationFrame(step); else running = false
    }
    requestAnimationFrame(step)
  }
}

/**
 * A video take (--fps) runs for many seconds on live Jira, where text arrives after the first check (Rovo's
 * "Referencing" chip prints the page's address): every frame blanks an email address or a site name the moment it
 * shows, in text and in input values. The page only; nothing is saved.
 */
const SCRUB = (names = []) => {
  const re = /(https?:\/\/)?[a-z0-9-]+\.(atlassian\.net|jira\.com)\S*|[\w.+-]+@[\w-]+\.[a-z]{2,}/gi
  // the signed-in person's name (Jira prints it as the reporter of the Sample requests they raised): blurred in place,
  // as an editor would, never replaced with another name
  const who = names.length ? new RegExp(names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi') : null
  const blur = (t) => {
    if (!who || t.parentNode?.closest?.('[data-om-blur]')) return
    who.lastIndex = 0
    if (!who.test(t.nodeValue)) return
    const frag = document.createDocumentFragment()
    let at = 0
    who.lastIndex = 0
    for (let m; (m = who.exec(t.nodeValue)); ) {
      frag.append(t.nodeValue.slice(at, m.index))
      const b = document.createElement('span')
      b.dataset.omBlur = ''
      b.style.cssText = 'filter:blur(5px);user-select:none'
      b.textContent = m[0]
      frag.append(b)
      at = m.index + m[0].length
    }
    frag.append(t.nodeValue.slice(at))
    t.replaceWith(frag)
  }
  // only what a person reads: never the text of a script (a page's inline JSON data carries the site's address, and
  // changing it broke the help center), a style or a template
  const shown = { acceptNode: (t) => (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|TEXTAREA)$/.test(t.parentNode?.nodeName ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }
  const fix = (root) => {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(root.nodeName)) return
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, shown)
    const named = []
    for (let t; (t = walk.nextNode()); ) {
      if ((re.lastIndex = 0, re.test(t.nodeValue))) t.nodeValue = t.nodeValue.replace(re, (m) => (m.includes('@') ? '' : 'this page'))
      if (who) named.push(t)
    }
    named.forEach(blur)
    for (const el of root.querySelectorAll?.('input') ?? []) if ((re.lastIndex = 0, re.test(el.value))) el.value = el.value.replace(re, '')
  }
  const start = () => {
    fix(document.body)
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType === 3) { re.lastIndex = 0; if (re.test(n.nodeValue)) fix(n.parentNode ?? document.body) } else if (n.nodeType === 1) fix(n) } for (const m of ms) if (m.type === 'characterData' && m.target.parentNode) fix(m.target.parentNode) })
      .observe(document.body, { childList: true, subtree: true, characterData: true })
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start)
}

export const AUTOMATION_RULE = 'Office Map agent: note on new requests'
const FLOOR_TABS = { 1: 'Level 1', 2: 'Level 2', both: 'Both floors' }

/**
 * What office:setup draws, in plan metres: a small one-floor office. Each room is dragged from `from` (an
 * empty corner, so the drag never starts on a room or a handle) to the opposite corner. Ids follow the names.
 */
export const TEST_OFFICE = {
  building: 'Sample: Office Map test office',
  floorName: 'Ground floor',
  w: 16,
  d: 10,
  rooms: [
    { name: 'Kitchen', kind: 'kitchen', from: [0, 0], to: [5, 4], id: 'l1-kitchen' },
    { name: 'Open office', kind: 'open', from: [16, 0], to: [5, 6], id: 'l1-open-office' },
    { name: 'Meeting room', kind: 'meeting', from: [0, 10], to: [5, 4], id: 'l1-meeting-room' },
    { name: 'Reception', kind: 'reception', from: [16, 10], to: [9, 6], id: 'l1-reception' },
    { name: 'Bathrooms', kind: 'bath', from: [9, 10], to: [5, 6], id: 'l1-bathrooms' },
  ],
  // a click on a wall adds a door there: kitchen to open office, the front door, the meeting room, the bathrooms
  doors: [[5, 2], [12.5, 10], [5, 5], [7, 6]],
}

/**
 * office:correct's plan, worked out before anything moves on camera (exported for the unit check).
 * A traced room is matched to the answer file's room by name ("&" and "and" alike, any case); centres are compared in
 * plan fractions (x / planW, z / planD), because a trace can come back 20 x 14 m for a 20 x 12 m plan. The room
 * furthest off, if more than 0.08 off on either axis, is the one to fix. Its target is where the plan picture draws it:
 * through the faint picture's placement (draft.image) and the building's walls found in the picture (walls, image
 * pixels), or by plan fractions when there are no walls. The target is cut back off any other traced room (the spot
 * the trace left empty) and snapped inward to the builder's half metres. Then the moves: a drag of the room (its
 * top-left onto the target's) and, for a size more than 0.5 m off, a drag of one edge handle, before or after, in the
 * order that ends closest to the target and that the builder accepts at every step. Returns null when no room is off, else { room, truth, from, to, steps, err, errTo }.
 */
export function planCorrection(draft, truth, walls = null, grid = 0.5) {
  const key = (s) => String(s).toLowerCase().replace(/\band\b/g, '&').replace(/\s*&\s*/g, ' & ').replace(/\s+/g, ' ').trim()
  const W = draft.plan.planW, D = draft.plan.planD, tW = truth.planW, tD = truth.planD
  const floor = draft.plan.floors?.[0]?.id ?? 1
  const rooms = draft.plan.rooms.filter((r) => r.floor === floor)
  const off = (r, t) => {
    const dx = Math.abs((r.x0 + r.x1) / 2 / W - (t.x0 + t.x1) / 2 / tW)
    const dz = Math.abs((r.z0 + r.z1) / 2 / D - (t.z0 + t.z1) / 2 / tD)
    return { dx, dz, e: Math.hypot(dx, dz) }
  }
  let pick = null
  for (const r of rooms) {
    const t = truth.rooms.find((x) => key(x.name) === key(r.name))
    if (!t) continue
    const o = off(r, t)
    if ((o.dx > 0.08 || o.dz > 0.08) && (!pick || o.e > pick.o.e)) pick = { r, t, o }
  }
  if (!pick) return null
  const { r, t } = pick
  // truth metres -> draft metres: through the picture when its walls are known, else by plan fractions
  const im = draft.image
  const useWalls = walls && im && Math.abs((walls.x1 - walls.x0) / (walls.z1 - walls.z0) / (tW / tD) - 1) < 0.1
  const mx = (x) => (useWalls ? im.x + ((walls.x0 + (x / tW) * (walls.x1 - walls.x0)) / walls.w) * im.w : (x / tW) * W)
  const mz = (z) => (useWalls ? im.z + ((walls.z0 + (z / tD) * (walls.z1 - walls.z0)) / walls.h) * im.d : (z / tD) * D)
  const EPS = 1e-6
  const others = rooms.filter((o) => o.id !== r.id)
  const hits = (a, b) => a.x0 < b.x1 - EPS && a.x1 > b.x0 + EPS && a.z0 < b.z1 - EPS && a.z1 > b.z0 + EPS
  const fits = (q) => q.x0 >= -EPS && q.z0 >= -EPS && q.x1 <= W + EPS && q.z1 <= D + EPS && q.x1 - q.x0 >= 1 - EPS && q.z1 - q.z0 >= 1 - EPS && !others.some((o) => hits(q, o))
  const snapIn = (q) => ({ x0: Math.ceil(q.x0 / grid - EPS) * grid, z0: Math.ceil(q.z0 / grid - EPS) * grid, x1: Math.floor(q.x1 / grid + EPS) * grid, z1: Math.floor(q.z1 / grid + EPS) * grid })
  const snap = (v) => Math.round(v / grid) * grid
  // cut the target back off whatever traced room it runs into, keeping the most floor
  const clear = (q) => {
    q = { x0: Math.max(0, q.x0), z0: Math.max(0, q.z0), x1: Math.min(W, q.x1), z1: Math.min(D, q.z1) }
    for (let k = 0; k < 20; k++) {
      const o = others.find((o) => hits(q, o))
      if (!o) return q
      const cuts = [{ ...q, z0: o.z1 }, { ...q, z1: o.z0 }, { ...q, x0: o.x1 }, { ...q, x1: o.x0 }]
        .filter((c) => c.x1 - c.x0 >= 1 && c.z1 - c.z0 >= 1 && c.x0 >= q.x0 && c.x1 <= q.x1 && c.z0 >= q.z0 && c.z1 <= q.z1)
      if (!cuts.length) return null
      q = cuts.sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))[0]
    }
    return null
  }
  const from = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }
  const area = (q) => (q.x1 - q.x0) * (q.z1 - q.z0)
  const iou = (p, q) => {
    const i = Math.max(0, Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) * Math.max(0, Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0))
    return i / (area(p) + area(q) - i)
  }
  // at most two drags, as a person would: the room dragged (its top-left onto the target's, where the builder's own
  // clamp to the footprint lets it), and one edge handle, before or after. The order that ends closest to the target
  // (overlap over union) and that the builder takes at every step wins; a drag first when they tie
  const route = (T) => {
    const move = (cur) => {
      const w = cur.x1 - cur.x0, d = cur.z1 - cur.z0
      const x0 = Math.min(W - w, Math.max(0, T.x0)), z0 = Math.min(D - d, Math.max(0, T.z0))
      return { op: 'move', rect: { x0, z0, x1: x0 + w, z1: z0 + d } }
    }
    // after the drag an edge goes to the target's edge; before it, it gives the room the target's size
    const edge = (cur, e, sized) => {
      const v = sized ? snap(e === 'x1' ? cur.x0 + T.x1 - T.x0 : e === 'z1' ? cur.z0 + T.z1 - T.z0 : e === 'x0' ? cur.x1 - (T.x1 - T.x0) : cur.z1 - (T.z1 - T.z0)) : T[e]
      return { op: e, rect: { ...cur, [e]: v } }
    }
    const plans = [[move]]
    const offW = Math.abs(T.x1 - T.x0 - (from.x1 - from.x0)) > 0.5, offD = Math.abs(T.z1 - T.z0 - (from.z1 - from.z0)) > 0.5
    for (const e of ['x1', 'z1', 'x0', 'z0'].filter((e) => (e[0] === 'x' ? offW : offD))) plans.push([move, (c) => edge(c, e, false)], [(c) => edge(c, e, true), move])
    let best = null
    for (const p of plans) {
      let cur = from
      const steps = []
      for (const f of p) {
        const st = f(cur)
        if (!fits(st.rect) || ['x0', 'z0', 'x1', 'z1'].every((k) => Math.abs(st.rect[k] - cur[k]) < 1e-6)) { steps.length = 0; break }
        steps.push(st)
        cur = st.rect
      }
      if (!steps.length || steps.length < p.length) continue
      const score = iou(cur, T) - (steps[0].op === 'move' ? 0 : 0.03) - 0.01 * steps.length
      if (!best || score > best.score + 1e-9) best = { score, steps }
    }
    return best && best.score + 0.03 > 0.3 ? best.steps : null
  }
  let target = clear({ x0: mx(t.x0), z0: mz(t.z0), x1: mx(t.x1), z1: mz(t.z1) })
  // the nearest half metres, or inward when rounding out would run into a neighbour
  const near = target && { x0: snap(target.x0), z0: snap(target.z0), x1: snap(target.x1), z1: snap(target.z1) }
  target = target && (fits(near) ? near : snapIn(target))
  let steps = target && fits(target) ? route(target) : null
  if (!steps && target) {
    // a spot the builder would refuse: one grid step smaller on every side, once
    const small = { x0: target.x0 + grid, z0: target.z0 + grid, x1: target.x1 - grid, z1: target.z1 - grid }
    if (fits(small)) { target = small; steps = route(small) }
  }
  if (!steps) return { room: r, truth: t, from, to: null, steps: null, err: pick.o.e, errTo: null }
  const end = steps.at(-1).rect
  return { room: r, truth: t, from, to: end, steps, err: pick.o.e, errTo: off(end, t).e, mapped: useWalls ? 'picture' : 'fractions' }
}

/** The building's outer walls in a plan picture, in image pixels: the first and last long dark rows and columns. */
export function planWalls(gray, w, h) {
  if (!gray || gray.length < w * h) return null
  const rows = [], cols = []
  for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (gray[y * w + x] < 96) n++; if (n > 0.4 * w) rows.push(y) }
  for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) if (gray[y * w + x] < 96) n++; if (n > 0.4 * h) cols.push(x) }
  const ends = (a) => {
    if (a.length < 2) return null
    const runs = []
    for (const v of a) (runs.length && v - runs.at(-1).at(-1) <= 1 ? runs.at(-1).push(v) : runs.push([v]))
    if (runs.length < 2) return null
    const mid = (run) => (run[0] + run.at(-1)) / 2
    return [mid(runs[0]), mid(runs.at(-1))]
  }
  const xs = ends(cols), zs = ends(rows)
  return xs && zs ? { w, h, x0: xs[0], x1: xs[1], z0: zs[0], z1: zs[1] } : null
}

/** Split argv into flags and actions. Exported for the unit check. */
export function parseCli(argv) {
  const flags = { site: 'demo', project: 'FAC', headed: false, restore: false, force: false, timeout: 90_000, auth: DEFAULT_AUTH }
  const actions = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--headed') flags.headed = true
    else if (a === '--gpu') flags.gpu = true
    else if (a === '--reduced-motion') flags.reducedMotion = true
    else if (a === '--chrome') flags.chrome = true
    else if (a === '--restore') flags.restore = true
    else if (a === '--keep-note') flags.keepNote = true
    else if (a === '--no-scrub') flags.noScrub = true
    else if (a === '--force') flags.force = true
    else if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split('=', 2)
      if (!['site', 'project', 'timeout', 'auth', 'url', 'width', 'height', 'dpr', 'fps', 'loop-fps'].includes(k)) throw new Error(`unknown flag ${a}`)
      flags[k] = inline ?? argv[++i]
    } else actions.push({ ...parseAction(a), raw: a })
  }
  flags.timeout = Number(flags.timeout)
  return { flags, actions }
}

/** Apps › Office Map, from the queue page's URL: the same app and environment (brief 38). The local preview: ?home */
export function homeUrl(queueUrl) {
  const u = new URL(queueUrl)
  const m = u.pathname.match(/\/queues\/apps\/([0-9a-f-]{36})\/([0-9a-f-]{36})/)
  if (m) return `${u.origin}/jira/apps/${m[1]}/${m[2]}`
  const q = new URLSearchParams(u.search)
  return `${u.origin}${u.pathname}?home${q.get('home') ? `=${q.get('home')}` : ''}${q.has('viewer') ? '&viewer' : ''}`
}

export function parseAction(s) {
  const i = s.indexOf(':')
  const name = i === -1 ? s : s.slice(0, i)
  const arg = i === -1 ? '' : s.slice(i + 1)
  switch (name) {
    case 'agent':
      if (arg.startsWith('live:') && arg.length > 5) return { name, live: resolve(arg.slice(5)) }
      if (arg.startsWith('beat:') && arg.length > 5) return { name, live: resolve(arg.slice(5)), beat: true }
      if (arg === 'hold') return { name, hold: true }
      if (arg !== 'place') throw new Error(`agent:place, agent:live:<dir> or agent:beat:<dir>, got ${s}`)
      return { name }
    case 'queue': case 'portal': case 'list': case 'automation': case 'nav': case 'top': case 'addme': return { name }
    case 'floor':
      if (!(arg in FLOOR_TABS)) throw new Error(`floor:<1|2|both>, got ${s}`)
      return { name, floor: arg }
    case 'place': {
      const m = arg.match(/^([A-Z][A-Z0-9]*-\d+|sample)@([a-z0-9-]+)$/)
      if (!m) throw new Error(`place:<KEY>@<roomId> or place:sample@<roomId>, got ${s}`)
      return { name, key: m[1], room: m[2] }
    }
    case 'sample':
      if (arg !== 'load' && arg !== 'remove') throw new Error(`sample:load or sample:remove, got ${s}`)
      return { name, op: arg }
    case 'office': {
      const up = arg.match(/^upload:(.+)@(\d+(?:\.\d+)?)$/)
      if (up) return { name, op: 'upload', file: up[1], width: up[2] }
      if (!['open', 'setup', 'reset', 'fix', 'correct', 'save', 'cancel'].includes(arg)) throw new Error(`office:open, office:setup, office:reset, office:upload:<file>@<width>, office:fix, office:correct, office:save or office:cancel, got ${s}`)
      return { name, op: arg }
    }
    case 'room':
      if (!/^l[12]-[a-z0-9-]+$/.test(arg)) throw new Error(`room:<roomId> like l1-kitchen, got ${s}`)
      return { name, room: arg }
    case 'note':
      { const m = arg.match(/^remove:(note-[a-z0-9-]+)@(l[12]-[a-z0-9-]+)$/)
        if (m) return { name, op: 'remove', id: m[1], room: m[2] } }
      if (arg !== 'make' && arg !== 'remove') throw new Error(`note:make, note:remove or note:remove:<noteId>@<roomId>, got ${s}`)
      return { name, op: arg }
    case 'guide': return { name }
    case 'bare': return { name }
    case 'tap':
      if (!arg) throw new Error('tap:<button name, with _ for spaces>')
      return { name, text: arg.replace(/_/g, ' ') }
    case 'panel':
      if (arg !== 'close') throw new Error(`panel:close, got ${s}`)
      return { name }
    case 'space': {
      if (!arg) return { name, op: 'read' }
      const m = arg.match(/^(change|clear|choose)(?::(.+))?$/)
      if (!m || (m[2] && m[1] !== 'choose')) throw new Error(`space, space:change, space:choose[:<request type>] or space:clear, got ${s}`)
      return { name, op: m[1], ...(m[2] ? { type: m[2] } : {}) }
    }
    case 'home': {
      if (!arg) return { name, op: 'read' }
      if (arg === 'create') return { name, op: 'create' }
      const m = arg.match(/^open:([A-Z][A-Z0-9_]*)$/)
      if (!m) throw new Error(`home, home:open:<KEY> or home:create, got ${s}`)
      return { name, op: 'open', key: m[1] }
    }
    case 'try':
      if (arg) throw new Error(`try takes nothing, got ${s}`)
      return { name }
    case 'tour': {
      if (arg === 'hide' || arg === 'show') return { name, op: arg }
      const m = arg.match(/^([1-5])(?:@(.+))?$/)
      if (!m || (m[2] && m[1] !== '4')) throw new Error(`tour:<1-5>, tour:4@<file.png>, tour:hide or tour:show, got ${s}`)
      return { name, n: Number(m[1]), ...(m[2] ? { file: resolve(m[2]) } : {}) }
    }
    case 'repeat':
      if (arg === 'close') return { name, close: true }
      if (arg && !/^[1-9]$/.test(arg)) throw new Error(`repeat or repeat:<1-9> (or repeat:close), got ${s}`)
      return { name, n: arg ? Number(arg) : 0 }
    case 'kind':
      if (!(arg in CATEGORY_LABELS)) throw new Error(`kind:<${Object.keys(CATEGORY_LABELS).join('|')}>, got ${s}`)
      return { name, kind: arg }
    case 'snap': {
      const m = arg.match(/^([^#]+\.png)(?:#([\w-]+))?$/)
      if (!m) throw new Error(`snap:<file.png>[#<testid>], got ${s}`)
      return { name, file: resolve(m[1]), ...(m[2] ? { testid: m[2] } : {}) }
    }
    case 'film': {
      const m = arg.match(/^([^#@]+\.gif)@(\d+)(?:#([\w-]+))?$/)
      if (!m) throw new Error(`film:<file.gif>@<ms>[#<testid>], got ${s}`)
      return { name, file: resolve(m[1]), ms: Number(m[2]), ...(m[3] ? { testid: m[3] } : {}) }
    }
    case 'loop': {
      const m = arg.match(/^([^#@]+)@(\d+)(?:#([\w-]+))?$/)
      if (!m) throw new Error(`loop:<dir>@<ms>[#<testid>], got ${s}`)
      return { name, dir: resolve(m[1]), ms: Number(m[2]), ...(m[3] ? { testid: m[3] } : {}) }
    }
    case 'cue':
      if (!/^(land:[\w-]+(:[\w-]+)*|tour:[\w-]+(,[\w-]+)*)$/.test(arg)) throw new Error(`cue:land:<roomId>[:<KEY>][:repeat|:once] or cue:tour:<a>,<b>, got ${s}`)
      return { name, spec: arg }
    case 'beat':
      if (!/^\d+$/.test(arg)) throw new Error(`beat:<ms>, got ${s}`)
      return { name, ms: Number(arg) }
    case 'orbit': {
      const m = arg.match(/^(-?\d+)@(\d+)$/)
      if (!m) throw new Error(`orbit:<px>@<ms>, got ${s}`)
      return { name, px: Number(m[1]), ms: Number(m[2]) }
    }
    case 'scroll': {
      const m = arg.match(/^(-?\d+)@(\d+)$/)
      if (!m) throw new Error(`scroll:<px>@<ms>, got ${s}`)
      return { name, px: Number(m[1]), ms: Number(m[2]) }
    }
    case 'sway': {
      const m = arg.match(/^(-?\d+)@(\d+)$/)
      if (!m) throw new Error(`sway:<px>@<ms>, got ${s}`)
      return { name, px: Number(m[1]), ms: Number(m[2]) }
    }
    case 'dolly':
      if (!/^-?\d+$/.test(arg)) throw new Error(`dolly:<px>, got ${s}`)
      return { name, px: Number(arg) }
    case 'ask':
      if (!arg) throw new Error('ask:<question, with _ for spaces>')
      return { name, text: arg.replace(/_/g, ' ') }
    case 'fold':
    case 'unfold':
      if (arg) throw new Error(`${name} takes nothing, got ${s}`)
      return { name }
    case 'goto':
      if (!arg.startsWith('/')) throw new Error(`goto:</path on this site>, got ${s}`)
      return { name, path: arg }
    case 'click':
      if (!/^[\w-]+$/.test(arg)) throw new Error(`click:<testid>, got ${s}`)
      return { name, testid: arg }
    case 'hover':
      if (arg.startsWith('text:') && arg.length > 5) return { name, text: arg.slice(5).replace(/_/g, ' ') }
      if (!/^[\w.-]+(\[[\w-]+="[^"]*"\])?$/.test(arg)) throw new Error(`hover:<testid>[ [attr="value"] ] or hover:text:<words>, got ${s}`)
      return { name, testid: arg }
    case 'rest': {
      if (/^by:[\w.-]+$/.test(arg)) return { name, by: arg.slice(3) }
      const m = arg.match(/^(0?\.\d+|1|0),(0?\.\d+|1|0)$/)
      if (!m) throw new Error(`rest:<x>,<y> (fractions of the window) or rest:by:<testid>, got ${s}`)
      return { name, x: Number(m[1]), y: Number(m[2]) }
    }
    case 'type': {
      const m = arg.match(/^([\w.-]+)=(.+)$/)
      if (!m) throw new Error(`type:<testid>=<words_with_underscores>, got ${s}`)
      return { name, testid: m[1], text: m[2].replace(/_/g, ' ') }
    }
    case 'cursor':
      if (arg !== 'hide' && arg !== 'show') throw new Error(`cursor:hide or cursor:show, got ${s}`)
      return { name, op: arg }
    case 'testids': return { name, filter: arg }
    case 'resolve': {
      const m = arg.match(/^([\w]+)@(l[12]-[a-z0-9-]+)=(.+)$/)
      if (!m) throw new Error(`resolve:<word in the summary>@<roomId>=<what_was_done>, got ${s}`)
      return { name, word: m[1], room: m[2], text: m[3].replace(/_/g, ' ') }
    }
    case 'raise':
      if (!/^Sample:_/.test(arg)) throw new Error(`raise:Sample:_<summary_with_underscores>, got ${s}`)
      return { name, text: arg.replace(/_/g, ' ') }
    case 'issue':
      if (arg !== 'raised') throw new Error(`issue:raised, got ${s}`)
      return { name }
    case 'notewait': return { name }
    case 'resolved':
      if (arg !== 'on' && arg !== 'off') throw new Error(`resolved:on or resolved:off, got ${s}`)
      return { name, on: arg === 'on' }
    case 'details':
      if (arg !== 'fold') throw new Error(`details:fold, got ${s}`)
      return { name }
    case 'rovo': {
      if (arg === 'open') return { name, op: 'open' }
      const m = arg.match(/^ask:(.+)$/)
      if (!m) throw new Error(`rovo:open or rovo:ask:<question_with_underscores>, got ${s}`)
      return { name, op: 'ask', text: m[1].replace(/_/g, ' ') }
    }
    case 'sidebar': {
      const m = arg.match(/^(open|fold|link:.+)$/)
      if (!m) throw new Error(`sidebar:open, sidebar:fold or sidebar:link:<name_with_underscores>, got ${s}`)
      return arg === 'open' || arg === 'fold' ? { name, op: arg } : { name, op: 'link', text: arg.slice(5).replace(/_/g, ' ') }
    }
    case 'appwait': return { name }
    case 'shot':
      if (!arg) throw new Error('shot:<file.png>')
      return { name, file: resolve(arg) }
    case 'perf':
      if (!arg) throw new Error('perf:<file.json>')
      return { name, file: resolve(arg) }
    case 'wait':
      if (!/^\d+$/.test(arg)) throw new Error(`wait:<ms>, got ${s}`)
      return { name, ms: Number(arg) }
    default: throw new Error(`unknown action ${s}`)
  }
}

async function main() {
  const { flags, actions } = parseCli(process.argv.slice(2))
  if (!actions.length) { console.error('usage: drive.mjs [--site demo|dev] <action> ... (see the top of the file)'); process.exit(2) }
  const local = !!flags.url && /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(flags.url) // the preview or vite: no login
  if (!local && !existsSync(flags.auth)) { console.error(`No saved login at ${flags.auth}. Run: node app/e2e/save-session.mjs --site ${flags.site}`); process.exit(2) }
  const queueUrl = queuePageUrl(flags)
  const origin = new URL(queueUrl).origin
  const timeout = flags.timeout

  // --gpu: headless Chromium on the Mac's GPU (Metal), for shots and fps as a person's browser draws them
  // --chrome: the same in real Chrome (what perf: is measured in)
  const browser = await chromium.launch(flags.chrome
    ? { headless: !flags.headed, channel: 'chrome', args: GPU_ARGS }
    : flags.gpu
    ? { headless: !flags.headed, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
    : { headless: !flags.headed, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const context = await browser.newContext({ storageState: local && !existsSync(flags.auth) ? undefined : flags.auth, viewport: { width: Number(flags.width ?? 1440), height: Number(flags.height ?? 900) }, ...(flags.dpr ? { deviceScaleFactor: Number(flags.dpr) } : {}), ...(flags.reducedMotion ? { reducedMotion: 'reduce' } : {}) })
  if (actions.some((a) => a.name === 'perf')) await context.addInitScript(PROBE) // counts draw calls and frames, in every frame
  await context.addInitScript(() => { window.__officeMapE2E = true }) // the map's screen probe, for room clicks
  const looping = actions.some((a) => a.name === 'loop')
  // --fps: a video take (e2e/takes.mjs): real time at that frame rate, eased pointer moves, a live privacy scrub
  const video = !!flags.fps
  if (video) await context.addInitScript(() => { window.__omCursorEase = true })
  if (looping) await context.addInitScript(CURSOR)
  // --no-scrub: the help center breaks under the live scrub; its takes keep the form's top (and the "on behalf of"
  // field) out of frame instead, and the take's first check still blanks any address on the page
  if (video && !flags.noScrub) {
    // the signed-in person's display name, to blur wherever Jira prints it (read with the saved login, GET only)
    const me = await request.newContext({ baseURL: new URL(queuePageUrl(flags)).origin, storageState: flags.auth, extraHTTPHeaders: { Accept: 'application/json' } })
    const name = local ? null : await me.get('/rest/api/3/myself').then((r) => (r.ok() ? r.json() : null)).then((j) => j?.displayName ?? null).catch(() => null)
    await me.dispose()
    await context.addInitScript(SCRUB, name ? [name] : [])
  }
  const page = await context.newPage()
  // loop: steps the page's clock. The clock goes in before the page loads and runs with real time until the take, so
  // performance.now() never restarts under the scene (it did once: every pin swelled to fill the frame two seconds in)
  // Inside Jira the clock can't go in that early (the app's frame never gets its size): there it goes in at the take,
  // wound forward past the page's own count so time still only moves one way
  const earlyClock = local && actions.some((a) => a.name === 'loop')
  if (earlyClock) await page.clock.install()
  let api = null
  let where = null // 'queue' | 'portal'
  let app = null // the Office Map frame on the current screen
  const toRestore = [] // [key, saved officeMap.location], put back when the run ends
  let note = null // { id, room, key }: the room note this session saved with note:make, until note:remove
  let officeSaved = false // office:setup saved a plan in this session, and office:reset hasn't removed it yet
  let uploadedPlan = null // the picture office:upload traced (office:correct reads its answer file)

  // (while a loop records, the fixed waits inside an action are only pacing: halved, so a take isn't mostly waiting)
  const sleep = (ms) => page.waitForTimeout(rec && !rec.done ? ms * 0.5 : ms)
  async function frameWith(selector) {
    const until = Date.now() + timeout
    while (Date.now() < until) {
      for (const f of page.frames()) if (await f.locator(selector).count().catch(() => 0)) return f
      await sleep(500)
    }
    throw new Error(`nothing matching ${selector} in any frame after ${timeout} ms`)
  }
  function checkLogin() {
    const u = new URL(page.url())
    if (/(^|\.)id\.atlassian\.com$/.test(u.hostname) || /\/login/.test(u.pathname)) throw new Error('landed on a login page: the saved session expired, run save-session.mjs again')
  }
  async function apiContext() {
    // the browser's own cookies, not the saved file: on a site the login has never visited, the page's first load
    // signs in through Atlassian's SSO, and only the live context has that site's session (brief 33)
    api ??= await request.newContext({ baseURL: origin, storageState: await context.storageState(), extraHTTPHeaders: { Accept: 'application/json' } })
    return api
  }
  async function getJson(path) {
    await apiContext()
    const res = await api.get(path)
    if (!res.ok()) throw new Error(`GET ${path} -> HTTP ${res.status()}`)
    return res.json()
  }
  async function needQueue() { if (where !== 'queue') await run({ name: 'queue' }) }
  /** inside Jira's frame the request list steps aside while "Repeat problems" is open: bring it back */
  async function showList() {
    await needQueue()
    if (await app.locator('.queue.collapsed').count()) {
      await app.locator('.queue .queue-head').click()
      await app.locator('.queue:not(.collapsed)').waitFor({ timeout: 10_000 })
      await sleep(800)
    }
  }
  /**
   * Lane 45: on the queue page already open, raise the Sample request (agent:place's REST steps) and shoot the page
   * every second until the agent's pin has landed with no reload; then open its card for the agent's note, shoot
   * it, and delete the request by key. Writes <dir>/live-<s>s.png (seconds from the raise), note.png, live.json.
   */
  async function agentLive(dir, question = null) {
    await needQueue()
    mkdirSync(dir, { recursive: true })
    // agent:beat: every picture passes snap:'s check (no email, no site name), and is named for its step
    const shoot = async (name) => {
      if (question) await privacyCheck()
      await page.screenshot({ path: resolve(dir, name) })
    }
    if (question) await shoot('beat-0-queue.png')
    const list = app.locator('[data-testid="om-queue-list"]')
    const before = await list.getAttribute('data-live-last')
    let t0 = null
    let stop = false
    const shots = []
    const shooter = (async () => {
      while (!stop) {
        if (t0) {
          const name = `${question ? 'beat-1-' : ''}live-${((Date.now() - t0) / 1000).toFixed(1).padStart(4, '0')}s.png`
          await shoot(name)
          shots.push(name)
        }
        await page.waitForTimeout(t0 ? 1000 : 100)
      }
    })()
    const out = { shots }
    const r = await runAgentPlaces({
      origin,
      authFile: flags.auth,
      project: flags.project,
      log: () => {},
      onRaised: (key, at) => ((t0 = at), (out.key = key)),
      whilePlaced: async (res) => {
        out.pinnedAfter = res.seconds
        try {
          const until = Date.now() + 30_000
          let live = before
          while (Date.now() < until && !(live ?? '').startsWith(`${res.key}@`)) {
            await page.waitForTimeout(250)
            live = await list.getAttribute('data-live-last')
          }
          if (!(live ?? '').startsWith(`${res.key}@`)) throw new Error(`agent:live: the open page never landed ${res.key}`)
          out.landedAfter = Math.round((Number(live.split('@')[1]) - t0) / 100) / 10
          out.reloads = 0 // the same page from start to end: no navigation happened
          await page.waitForTimeout(5500) // the landing plays (about 4.4 s, more with the glass view)
        } finally {
          stop = true
          await shooter
        }
        await showList()
        await app.locator(`.queue li[data-key="${res.key}"]`).click()
        await app.locator('[data-testid="om-agent-note"]').waitFor({ timeout: 15_000 })
        await page.waitForTimeout(600)
        await shoot(question ? 'beat-2-note-typing.png' : 'note-typing.png')
        await app.locator('[data-testid="om-agent-note"][data-typing="no"]').waitFor({ timeout: 15_000 }).catch(() => {})
        await page.waitForTimeout(400)
        await shoot(question ? 'beat-2-note.png' : 'note.png')
        out.note = (await app.locator('[data-testid="om-agent-note"]').innerText()).replace(/\s+/g, ' ').trim()
        if (question) await beatTour(dir, question, out, shoot)
      },
    })
    Object.assign(out, { location: r.location, comments: r.comments, deleted: r.deleted, url: page.url() })
    writeFileSync(resolve(dir, 'live.json'), JSON.stringify(out, null, 2))
    if (!r.deleted) throw new Error(`agent:live: ${r.key} was NOT deleted`)
    if (out.landedAfter == null) throw new Error('agent:live: no landing on the open page')
    if (question) return `WROTE agent:beat: ${r.key} pinned after ${r.seconds} s, landed ${out.landedAfter} s after the raise; note: "${(out.note ?? '').slice(0, 80)}"; asked "${question}": ${out.tourStops} tour stops, the chat says ${out.chatCount} and the pipe ${out.pipeCount}; deleted`
    return `WROTE agent:live: ${r.key} pinned after ${r.seconds} s, landed on the open page ${out.landedAfter} s after the raise (no reload), ${shots.length} shots; note card: "${(out.note ?? '').slice(0, 100)}"; deleted`
  }
  /** agent:hold: the raise runs on in the background; the chain's end lets it go on to the delete */
  let held = null
  async function agentHold() {
    await needQueue()
    const list = app.locator('[data-testid="om-queue-list"]')
    let release
    const gate = new Promise((go) => (release = go))
    let landed
    const ready = new Promise((go, no) => (landed = { go, no }))
    held = { key: null, release, done: null }
    held.done = runAgentPlaces({
      origin,
      authFile: flags.auth,
      project: flags.project,
      log: () => {},
      onRaised: (key) => (held.key = key),
      whilePlaced: async (res) => {
        try {
          const until = Date.now() + 30_000
          while (Date.now() < until && !((await list.getAttribute('data-live-last')) ?? '').startsWith(`${res.key}@`)) await page.waitForTimeout(250)
          if (!((await list.getAttribute('data-live-last')) ?? '').startsWith(`${res.key}@`)) throw new Error(`agent:hold: the open page never landed ${res.key}`)
          await page.waitForTimeout(9000) // the live landing plays out (with the glass view, about 8.3 s)
          landed.go(res)
        } catch (e) {
          landed.no(e)
        }
        await gate
      },
    }).catch((e) => (landed.no(e), { error: e }))
    const res = await ready
    return `WROTE agent:hold: ${res.key} pinned to ${res.location?.roomId} by the agent after ${res.seconds} s, landed on the open page; held until the chain ends`
  }
  /** Ask Office Map's chat a question on the queue page and wait for the answer; returns the answer's first paragraph. */
  async function askChat(text) {
    await needQueue()
    if (!(await app.locator('[data-testid="agent-panel"]').count())) {
      await app.locator('[data-testid="agent-open"]').click()
      await app.locator('[data-testid="agent-panel"]').waitFor({ timeout: 10_000 })
      await beat(400)
    }
    const input = app.locator('[data-testid="agent-input"]')
    await input.click()
    await input.pressSequentially(text, { delay: 45 })
    await beat(250)
    await input.press('Enter')
    await app.locator('[data-testid="agent-panel"][data-busy="no"] [data-testid="agent-reply"]').first().waitFor({ timeout: 90_000 })
    return (await app.locator('[data-testid="agent-reply"]').last().locator('p').first().textContent()).trim()
  }
  /**
   * Lane 46, the rest of the beat, while the agent's request is still on the site: ask the chat, shoot the answer and
   * every tour stop, and read the chat's count and the pipe's count on the glass view (they must be one number).
   */
  async function beatTour(dir, question, out, shoot) {
    await app.locator('[data-testid="room-panel"] button.close').click().catch(() => {})
    await sleep(700)
    const answer = await askChat(question)
    out.question = question
    out.answer = answer
    const chatCount = answer.match(/Worth a look: (\d+) /)?.[1]
    await shoot('beat-3-answer.png')
    const tour = app.locator('[data-testid="om-agent-tour"]')
    const stops = []
    let pipe = null
    const until = Date.now() + 25_000
    let seenTour = false
    while (Date.now() < until) {
      const text = (await tour.isVisible().catch(() => false)) ? (await tour.innerText().catch(() => '')).replace(/\s+/g, ' ').trim() : ''
      if (text) seenTour = true
      else if (seenTour) break
      const n = Number(await app.locator('.pipe-count').first().textContent({ timeout: 300 }).catch(() => NaN))
      if (Number.isFinite(n) && n > 0) pipe = Math.max(pipe ?? 0, n)
      const stop = text.match(/ (\d+) of (\d+)/)?.[1]
      if (stop && !stops.includes(stop)) {
        stops.push(stop)
        await sleep(stops.length === 1 ? 1600 : 700) // the glass view's pipe counts up on the first stop
        const n2 = Number(await app.locator('.pipe-count').first().textContent({ timeout: 300 }).catch(() => NaN))
        if (Number.isFinite(n2) && n2 > 0) pipe = Math.max(pipe ?? 0, n2)
        await shoot(`beat-4-tour-${stop}.png`)
      }
      await sleep(150)
    }
    await sleep(1200)
    await shoot('beat-5-after.png')
    Object.assign(out, { tourStops: stops.length, chatCount: chatCount ? Number(chatCount) : null, pipeCount: pipe })
    if (!seenTour) throw new Error('agent:beat: the chat answered but the map did not tour')
    if (out.chatCount != null && pipe != null && out.chatCount !== pipe) throw new Error(`agent:beat: the chat says ${out.chatCount} requests, the map's pipe says ${pipe}`)
  }
  async function clickRoom(room, banner) {
    const canvas = app.locator('canvas').first()
    // the camera may still be flying (Place on map reframes the map): wait, in the page's time, until the room's middle
    // stays put on screen. A 4K take shoots few frames per real second, so a real-time wait isn't enough there
    const at = () => app.evaluate((r) => window.__officeMapScreenPoint?.(r, 0.5, 0.5), room)
    for (let i = 0, was = await at(); i < 40; i++) {
      await beat(250)
      const now = await at()
      if (was && now && Math.hypot(now.x - was.x, now.y - was.y) < 1.5) break
      was = now
    }
    for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.25, 0.3]]) {
      const pt = await app.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), [room, fx, fz])
      if (!pt) throw new Error(`no screen point for ${room} (unknown room, or the map has no probe)`)
      await canvas.click({ position: pt })
      await sleep(500)
      if (await banner()) return
    }
    throw new Error(`clicked ${room} four times and it didn't take`)
  }

  /** the Devpost check (brief 40): blank the account's address in Atlassian's own header, refuse on any other hit */
  async function privacyCheck() {
    let scrubbed = 0
    if (privateText(await page.mainFrame().evaluate(() => document.body?.innerText ?? '').catch(() => ''))) {
      scrubbed = await page.mainFrame().evaluate(() => {
        const re = /[\w.+-]+@[\w-]+\.[a-z]{2,}|[a-z0-9-]+\.(atlassian\.net|jira\.com)/gi
        let n = 0
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let t; (t = walk.nextNode()); ) if ((re.lastIndex = 0, re.test(t.nodeValue))) { t.nodeValue = t.nodeValue.replace(re, ''); n++ }
        return n
      })
    }
    for (const f of page.frames()) {
      const hit = privateText(await f.evaluate(() => document.body?.innerText ?? '').catch(() => ''))
      if (hit) throw new Error(`refused: ${f === page.mainFrame() ? 'the page' : 'a frame'} shows ${hit} (not saved)`)
    }
    return scrubbed ? ` (blanked ${scrubbed} account/site text node(s) in the Atlassian header)` : ''
  }
  /** the page, or the first element with that test id in any frame; exit 1 if it isn't there */
  async function shotTarget(testid) {
    if (!testid) return page
    const until = Date.now() + 15_000
    while (Date.now() < until) {
      for (const fr of page.frames()) if (await fr.locator(`[data-testid="${testid}"]`).count().catch(() => 0)) {
        const t = fr.locator(`[data-testid="${testid}"]`).first()
        await t.scrollIntoViewIfNeeded().catch(() => {})
        return t
      }
      await sleep(500)
    }
    throw new Error(`no [data-testid="${testid}"] on the page`)
  }
  let filming = null // the frames being taken while the next action runs
  let patchedClick = false
  let rested = null // rest:'s last spot, where a video take's pointer starts
  let rec = null // loop: the stepped take in progress: { t: page ms recorded, waiters, hooks }
  /** wait ms of the page's time while a loop records (its clock only moves when a frame is shot); a plain wait otherwise */
  const beat = (ms) => (rec && !rec.done ? new Promise((go) => rec.waiters.push({ at: rec.t + ms, go })) : sleep(ms))
  /**
   * A video take's jump cut: a live wait (the floor plan's trace, Rovo thinking, Automation's note) isn't filmed. The
   * recorder stops after its current frame, the page's clock runs with real time while fn waits, then the clock stops
   * again and the take goes on from the new picture: a visible jump, never a freeze. Outside a video take, just fn().
   */
  /**
   * A video take on the help center: the app's frame grows when an answer comes back, the help center then shifts the
   * page, and the software compositor draws the old frame twice for a moment. Cut the wait (jump) and, inside the cut,
   * scroll the page so the frame sits where it was, or just high enough for all of it to show. Otherwise just fn().
   */
  async function holdFrame(what, fn) {
    if (!video || !rec || rec.done || !app || app === page.mainFrame()) return fn()
    const el = await app.frameElement()
    const y0 = await el.evaluate((f) => f.getBoundingClientRect().top)
    const h0 = await el.evaluate((f) => f.getBoundingClientRect().height)
    return jump(what, async () => {
      const r = await fn()
      // the frame grows a while after the answer shows (Forge resizes it, sometimes in steps): wait until it is as tall
      // as what it holds, and stays so
      let fits = 0
      for (let i = 0; i < 80 && fits < 3; i++) {
        await page.waitForTimeout(250)
        const h = await el.evaluate((f) => f.getBoundingClientRect().height)
        const need = await app.evaluate(() => document.documentElement.scrollHeight).catch(() => 0)
        fits = h >= need - 2 && h !== h0 ? fits + 1 : 0
      }
      // where it was, or higher if the grown frame would run past the bottom of the window (the page could only scroll
      // that far once the frame had grown)
      await el.evaluate((f, y0) => { const r = f.getBoundingClientRect(); const to = Math.max(8, Math.min(y0, innerHeight - r.height - 16)); const d = r.top - to; let n = f.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n ?? document.scrollingElement).scrollBy(0, d) }, y0)
      await page.waitForTimeout(600)
      return r
    })
  }
  /** type into the focused field a key at a time; in a take each key takes 55-115 ms of the page's time, like a person */
  async function typeSlowly(text) {
    if (!rec || rec.done) return page.keyboard.type(text, { delay: 40 })
    for (const [i, ch] of [...text].entries()) {
      await page.keyboard.type(ch)
      await beat(ch === ' ' ? 115 : 55 + ((i * 37) % 45))
    }
  }
  async function jump(what, fn) {
    if (!video || !rec || rec.done) return fn()
    const mine = rec
    let stopped
    const at = new Promise((go) => (stopped = go))
    let resume
    mine.pause = { until: new Promise((go) => (resume = go)), stopped }
    await at
    const t0 = Date.now()
    await page.clock.resume().catch(() => {})
    await mine.slow?.(1)
    try {
      return await fn()
    } finally {
      let now = 0
      for (const f of page.frames()) now = Math.max(now, await f.evaluate(() => Date.now()).catch(() => 0))
      await page.clock.pauseAt(new Date(now + 40)).catch(() => {})
      mine.jumps.push({ frame: mine.i, what, seconds: Math.round((Date.now() - t0) / 100) / 10 })
      console.log(`ok   jump: ${what}, ${((Date.now() - t0) / 1000).toFixed(1)} s cut at frame ${mine.i}`)
      mine.pause = null
      resume()
    }
  }

  async function run(a) {
    switch (a.name) {
      case 'queue': {
        await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        app = await frameWith('[data-source="jira"], [data-source="sample"]')
        // a site this browser has never visited shows Atlassian's cookie banner over the page: it pushes the app down
        // and out of the shot (the fresh site, brief 37b)
        await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 1500 }).then(() => sleep(800), () => {})
        await app.locator('canvas').first().waitFor({ timeout })
        await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout })
        const tag = app.locator('[data-testid="data-source"]')
        where = 'queue'
        return `queue page: ${(await tag.textContent()).trim()}`
      }
      case 'list': {
        await showList()
        const rows = await app.locator('.queue li').evaluateAll((lis) => lis.map((li) => [
          li.getAttribute('data-key'), li.getAttribute('data-pin'), li.querySelector('.where')?.textContent.trim(),
          li.querySelector('.sample-tag') ? 'sample' : 'real', li.querySelector('button.place')?.textContent.trim() ?? '',
          li.querySelector('.summary')?.textContent.trim() ?? '',
        ].join('\t')))
        return `list: ${rows.length} rows\n${rows.join('\n')}`
      }
      case 'floor': {
        if (!app) await needQueue()
        // a saved office plan names its floors (and a one-floor office has no tabs): find the tab by its place
        const tabs = app.locator('[role=tablist]:not([hidden]) [role=tab]')
        const n = await tabs.count()
        if (n === 0) {
          if (a.floor === '1') return 'floor: one-floor office, no tabs'
          throw new Error(`floor:${a.floor}: this office has one floor`)
        }
        const byName = app.getByRole('tab', { name: FLOOR_TABS[a.floor], exact: true })
        const tab = (await byName.count()) ? byName : tabs.nth(a.floor === 'both' ? 2 : Number(a.floor) - 1)
        const label = (await tab.textContent()).trim()
        // already there: no click (a take's pointer goes straight to what the shot is about)
        if ((await tab.getAttribute('aria-selected')) === 'true') return `floor: ${label} (already showing)`
        await tab.click({ timeout: 10_000 })
        await app.waitForFunction((l) => [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === l && t.getAttribute('aria-selected') === 'true'), label, { timeout: 10_000 })
        await sleep(1500) // the floor animation
        return `floor: ${label}`
      }
      case 'place': {
        await showList()
        if (a.key === 'sample') {
          // the first sample request that still says "Place on map" (after office:setup, most of them)
          const key = await app.locator('.queue li[data-key]').evaluateAll((lis) => lis.find((li) => li.querySelector('.sample-tag') && /Place on map/.test(li.querySelector('button.place')?.textContent ?? ''))?.getAttribute('data-key') ?? null)
          if (!key) throw new Error('place:sample: no sample request without a spot (sample:load first)')
          a = { ...a, key }
        }
        const row = app.locator(`.queue li[data-key="${a.key}"]`)
        await row.waitFor({ timeout: 20_000 })
        const before = (await row.locator('.where').textContent()).trim()
        const btn = row.locator('button.place')
        if (!(await btn.count())) throw new Error(`${a.key} has no "Place on map" button (already pinned, or resolved)`)
        const isSample = (await row.locator('.sample-tag').count()) > 0 && /^Sample: /.test((await row.locator('.summary').textContent().catch(() => '')).trim())
        if (!isSample && !flags.restore && !flags.force) {
          throw new Error(`${a.key} is a real request, not a sample one; pass --restore to put its ${LOCATION_PROP} back when the run ends, or --force to leave the new spot there`)
        }
        if (flags.restore) {
          const saved = await readLocation(await apiContext(), a.key)
          if (!toRestore.some(([k]) => k === a.key)) toRestore.push([a.key, saved])
          if (!isSample) console.log(`warn ${a.key} is a real request; its ${LOCATION_PROP} (${saved.present ? JSON.stringify(saved.value) : 'none'}) goes back when the run ends`)
        } else if (!isSample) {
          console.log(`warn ${a.key} is a real request; --force leaves the new spot on it`)
        }
        await run({ name: 'floor', floor: a.room.startsWith('l2-') ? '2' : '1' })
        await btn.click()
        await app.getByRole('status').filter({ hasText: `Click where ${a.key} is` }).waitFor({ timeout: 10_000 })
        await sleep(800)
        // the list can step aside for the room panel once the pin lands, so the row may be gone from the DOM
        await clickRoom(a.room, async () => !(await app.getByRole('status').filter({ hasText: 'Click where' }).count()) || (await row.getAttribute('data-pin', { timeout: 1000 }).catch(() => null)) === 'placed')
        await showList()
        await app.waitForFunction((k) => document.querySelector(`.queue li[data-key="${k}"]`)?.getAttribute('data-pin') === 'placed', a.key, { timeout: 20_000 })
        const after = (await row.locator('.where').textContent()).trim()
        // the room panel the app opens on the new spot says which room took the pin: a click that landed in the room
        // next door fails the take (the pin is a sample request's, and goes with the next sample reload)
        const landed = await app.locator('[data-testid="room-panel"]').first().getAttribute('data-room', { timeout: 3000 }).catch(() => null)
        if (landed && landed !== a.room) throw new Error(`place: ${a.key} landed in ${landed} ("${after}"), not ${a.room}`)
        return `WROTE ${a.key} officeMap.location: "${before}" -> "${after}" (undo: DELETE /rest/api/3/issue/${a.key}/properties/officeMap.location)`
      }
      case 'sample': {
        await showList()
        const panel = app.locator('[data-testid="sample-office"]')
        await panel.waitFor({ timeout: 20_000 })
        const settle = (want) => app.waitForFunction((w) => {
          const p = document.querySelector('[data-testid="sample-office"]')
          const t = document.querySelector('[data-testid="data-source"]')
          if (!p || p.getAttribute('data-busy') !== 'idle') return false
          if (p.querySelector('.sample-msg.is-error')) return true
          return w === 'some' ? Number(t?.getAttribute('data-sample')) > 0 : Number(t?.getAttribute('data-sample')) === 0
        }, want, { timeout: Math.max(timeout, 180_000) })
        if (a.op === 'load') {
          if (Number(await panel.getAttribute('data-sample-count')) > 0) throw new Error('a sample office is already loaded; sample:remove first')
          await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
          await settle('some')
        } else {
          const n = Number(await panel.getAttribute('data-sample-count'))
          if (!n) return 'sample:remove: nothing to remove'
          await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
          await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
          await settle('none')
        }
        const err = panel.locator('.sample-msg.is-error span')
        if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
        const msg = (await panel.locator('.sample-msg span').textContent().catch(() => '')).trim()
        // the message is in the line this prints; put it away so later shots show the list, not the receipt
        await panel.getByRole('button', { name: 'Dismiss', exact: true }).click({ timeout: 3000 }).catch(() => {})
        return `WROTE sample:${a.op}: ${msg} (${(await app.locator('[data-testid="data-source"]').textContent()).trim()})`
      }
      case 'portal': {
        if (local) {
          // the preview or vite: the help center panel is the page itself, at ?portal
          const u = new URL(queueUrl); u.search = '?portal'
          await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout })
          app = await frameWith('[data-testid="portal-panel"][data-show="yes"]')
          await app.locator('canvas').first().waitFor({ timeout })
          await sleep(2500)
          where = 'portal'
          return 'portal: the help center panel (local, ?portal)'
        }
        const sds = await getJson('/rest/servicedeskapi/servicedesk?limit=100')
        const sd = sds.values.find((v) => v.projectKey === flags.project)
        if (!sd) throw new Error(`no help center for ${flags.project}`)
        const types = await getJson(`/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)
        const rt = types.values.find((t) => t.name === 'Report a maintenance issue') ?? types.values[0]
        // the help center, then the tile (as judge-path --portal does): the form's Forge panel loads that way
        await page.goto(`${origin}/servicedesk/customer/portal/${sd.id}`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 15_000 }).catch(() => {}) // cookie banner
        const tile = page.getByRole('link', { name: rt.name, exact: true }).filter({ visible: true }).first()
        await tile.waitFor({ timeout })
        await sleep(1500)
        await tile.click()
        await page.waitForURL(/\/create\/\d+/, { timeout })
        await sleep(2000)
        await page.mouse.wheel(0, 1500) // the panel sits below the fold; Forge may load it only once it's near view
        app =await frameWith('[data-testid="portal-panel"][data-show="yes"]')
        await app.locator('canvas').first().waitFor({ timeout })
        await (await app.frameElement()).scrollIntoViewIfNeeded()
        await sleep(2500)
        where = 'portal'
        const how = await app.evaluate(() => document.documentElement.dataset.officeMapSpace ?? '?')
        return `portal: "${rt.name}" form on help center ${sd.id}, map panel showing (${how === 'chosen' ? "the space Office Map uses" : how === 'rule' ? 'by the old Facilities rule' : how})`
      }
      case 'note': {
        if (a.op === 'remove') {
          if (a.id) note = { id: a.id, room: a.room, key: '(an earlier run)' } // a note an earlier --keep-note run kept
          if (!note) return 'note:remove: this session saved no note'
          // from the room panel, without a reload when the queue page is already up
          if (where !== 'queue') await run({ name: 'queue' })
          const shown = () => app.locator(`[data-testid="room-note"][data-note="${note.id}"]`).count()
          if (!(await shown())) await run({ name: 'room', room: note.room })
          for (let i = 0; i < 20 && !(await shown()); i++) await sleep(500) // notes load after the requests
          const card = app.locator(`[data-testid="room-note"][data-note="${note.id}"]`)
          await card.getByRole('button', { name: 'Delete', exact: true }).click({ timeout: 10_000 })
          await card.waitFor({ state: 'detached', timeout: 30_000 })
          const gone = note
          note = null
          return `WROTE note:remove: deleted room note ${gone.id} from ${gone.room} (${gone.key} stays resolved until sample:remove)`
        }
        await showList()
        // only ever a request "Load sample office" made, open and on the map; Harbour's first, so the note matches the prototype
        const rows = app.locator('.queue li[data-pin="placed"]:has(.sample-tag):not(.is-done)')
        const harbour = rows.filter({ has: app.locator('.where', { hasText: 'Harbour' }) }).first()
        const row = (await harbour.count()) ? harbour : rows.first()
        if (!(await row.count())) throw new Error('no open sample request on the map; sample:load first')
        const key = await row.getAttribute('data-key')
        await row.scrollIntoViewIfNeeded()
        await row.click()
        const panel = app.locator('[data-testid="room-panel"]')
        await panel.waitFor({ timeout: 10_000 })
        const room = await panel.getAttribute('data-room')
        await sleep(1500)
        await panel.locator(`.card[data-key="${key}"] .resolve-btn`).click({ timeout: 10_000 })
        const dialog = app.locator('[data-testid="resolve-dialog"]')
        await dialog.locator('textarea').first().fill('Sample: Ask building management to check the shared air zone. Harbour and Summit are on one zone, so Harbour runs cold on busy mornings; resetting the thermostat does not stick.')
        await dialog.getByRole('button', { name: 'Resolve', exact: true }).click()
        await app.locator('[data-testid="resolve-dialog"][data-step="note"], [data-testid="resolve-dialog"] [role="alert"]').first().waitFor({ timeout: 60_000 })
        const err = dialog.locator('[role="alert"]')
        if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
        await sleep(600)
        await dialog.getByRole('button', { name: 'Approve and save', exact: true }).click()
        const card = app.locator('[data-testid="room-panel"] [data-testid="room-note"][data-approved="yes"]').first()
        await card.waitFor({ timeout: 30_000 })
        note = { id: await card.getAttribute('data-note'), room, key }
        await sleep(1500)
        return `WROTE note:make: resolved ${key} and approved room note ${note.id} on ${room}`
      }
      case 'guide': {
        if (local) {
          const u = new URL(queueUrl); u.search = '?guide'
          await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout })
          app = await frameWith('[data-testid="office-guide"]')
          await app.locator('canvas').first().waitFor({ timeout })
          await sleep(4000)
          where = 'guide'
          return 'guide: the Confluence guide (local, ?guide)'
        }
        // the page on this site: the demo site's (brief 10), or the fresh site's (brief 33)
        const proof = resolve(dirname(new URL(import.meta.url).pathname), '..', 'proof')
        const file = ['10-page-url.txt', '33-guide-page-url.txt'].map((f) => resolve(proof, f)).find((f) => existsSync(f) && readFileSync(f, 'utf8').trim().startsWith(origin)) ?? resolve(proof, '10-page-url.txt')
        if (!existsSync(file)) throw new Error(`no ${file}; run node e2e/confluence-guide.mjs once to make the page`)
        const url = readFileSync(file, 'utf8').trim()
        if (new URL(url).origin !== origin) throw new Error(`the guide page in ${file} is on another site`)
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        app = await frameWith('[data-testid="office-guide"]')
        await app.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 60_000 })
        await app.locator('canvas').first().waitFor({ timeout })
        await (await app.frameElement()).scrollIntoViewIfNeeded()
        await sleep(6000) // the scene settles, the notes load
        // Confluence's own "We added features to your sidebar" tip sits over the page on a new site: close it
        await page.getByRole('button', { name: /^(Close|Dismiss|Got it)$/i }).first().click({ timeout: 1500 }).catch(() => {})
        where = 'guide'
        return `guide: ${(await app.locator('[data-testid="data-source"]').textContent()).trim()}; known issues: ${(await app.locator('[data-testid="known-issues"] .rnote').count())} room notes`
      }
      case 'repeat': {
        await needQueue()
        const box = app.locator('[data-testid="repeat-problems"]')
        if (!(await box.count())) throw new Error('no repeat problems on the map (needs 3+ requests of one kind in one room within 90 days; sample:load has some)')
        if (a.close) {
          // a wide map opens the list by itself: tuck it back to its pill (a take that clicks the pill starts here)
          if ((await box.getAttribute('data-state')) === 'open') await app.getByRole('button', { name: 'Hide repeat problems' }).click()
          await app.locator('[data-testid="repeat-problems"][data-state="pill"]').waitFor({ timeout: 10_000 })
          await sleep(1200)
          return 'repeat:close: the list is a pill'
        }
        // with a room panel open the list stays a pill (one supporting panel at a time): close the panel first
        const close = app.locator('[data-testid="room-panel"] button.close')
        if (await close.count()) { await close.click(); await sleep(600) }
        if ((await box.getAttribute('data-state')) === 'pill') await box.click()
        await app.locator('[data-testid="repeat-problems"]:not([data-state="pill"])').waitFor({ timeout: 10_000 })
        const titles = await app.locator('[data-testid="repeat-problems"] .insight .ins-h').allTextContents()
        if (!a.n) {
          await sleep(3500) // the camera pulls back to clear the list
          return `repeat: ${titles.length} listed: ${titles.join('; ')}`
        }
        const item = app.locator('[data-testid="repeat-problems"] .insight').nth(a.n - 1)
        if (!(await item.count())) throw new Error(`repeat:${a.n}: only ${titles.length} listed`)
        await item.click()
        await sleep(5000) // the floors lift, the pins land and the count ticks up
        const state = await app.locator('[data-testid="repeat-problems"]').getAttribute('data-state').catch(() => null)
        return `repeat:${a.n}: ${titles[a.n - 1]} (${state === 'focused' ? 'both floors, the stacked pair' : 'its room panel'})`
      }
      case 'room': {
        if (where === 'queue') {
          await run({ name: 'floor', floor: a.room.startsWith('l2-') ? '2' : '1' })
          const panel = app.locator(`[data-testid="room-panel"][data-room="${a.room}"]`)
          await clickRoom(a.room, async () => (await panel.count()) > 0)
          await sleep(1800) // the camera move
          // the room's notes with their ids, so one can be removed with note:remove:<id>@<room>
          const cards = await panel.locator('[data-testid="room-note"]').evaluateAll((els) => els.map((el) => `${el.getAttribute('data-note')} (${el.getAttribute('data-approved') === 'yes' ? 'approved' : 'draft'}; ${el.querySelector('.rnote-m')?.textContent.replace(/\s+/g, ' ').replace(/Delete|Approve/g, '').trim() ?? ''})`))
          return `room: ${(await panel.locator('h2').textContent()).trim()} panel open${cards.length ? `; ${cards.length} note${cards.length === 1 ? '' : 's'}: ${cards.join('; ')}` : '; no notes'}`
        }
        if (where !== 'portal') await run({ name: 'portal' })
        const whereEl = app.locator('[data-testid="portal-where"]')
        await clickRoom(a.room, async () => (await whereEl.getAttribute('data-room')) === a.room)
        return `room: ${(await whereEl.locator('b').textContent().catch(() => a.room)).trim()}`
      }
      case 'kind': {
        if (where !== 'portal') throw new Error('kind: needs portal first')
        await app.getByRole('radio', { name: CATEGORY_LABELS[a.kind] }).click({ timeout: 10_000 })
        const panel = app.locator('[data-testid="portal-panel"]')
        // the duplicate check, and the frame growing for its answer (a video take cuts it and keeps the framing)
        await holdFrame('duplicate check', async () => {
          if (await app.locator('[data-testid="portal-where"]').getAttribute('data-room')) {
            await app.locator('[data-testid="portal-panel"][data-check="done"]').waitFor({ timeout: 30_000 }).catch(() => {})
          }
          // a room note or an open request shows under the chips and the frame grows: bring the panel's end into view
          await sleep(1500)
        })
        const dup = await panel.getAttribute('data-dup')
        // "Where is it?" near the top of the picture, so the map, the kinds and the note are in one frame (a video take
        // is framed before it starts: no jump in the middle of it)
        if (!(video && rec && !rec.done)) {
          await (await app.frameElement()).evaluate((el) => el.scrollIntoView({ block: 'start' }))
          await page.mouse.wheel(0, -90)
          if (dup) await app.locator('[data-testid="portal-dup"]').scrollIntoViewIfNeeded()
        }
        await sleep(800)
        return `kind: ${CATEGORY_LABELS[a.kind]}; duplicate check: ${dup || 'none shown'}`
      }
      case 'addme': {
        if (where !== 'portal') throw new Error('addme: needs portal, room: and kind: first')
        const panel = app.locator('[data-testid="portal-panel"]')
        const key = await panel.getAttribute('data-dup')
        if (!key) throw new Error('addme: the panel shows no open request to join')
        // only ever join a sample request: read it back first
        const issue = await getJson(`/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,labels`)
        if (!issue.fields.summary?.startsWith('Sample: ') || !issue.fields.labels?.includes('office-map-sample')) throw new Error(`addme: ${key} isn't a sample request; not joining it`)
        const btn = app.getByRole('button', { name: `Add me to ${key}`, exact: true })
        if (!(await btn.count())) throw new Error(`addme: no "Add me to ${key}" button (the panel says: ${(await app.locator('[data-testid="portal-dup"] .dup-why').textContent().catch(() => '?')).trim()})`)
        await btn.click({ timeout: 10_000 })
        await holdFrame('Add me', async () => {
          await app.locator('[data-testid="portal-joined"], [data-testid="portal-panel"] .dup-err').first().waitFor({ timeout: 30_000 })
          await sleep(1200)
        })
        const err = app.locator('[data-testid="portal-panel"] .dup-err')
        if (await err.count()) throw new Error(`addme: the panel says: ${(await err.textContent()).trim()}`)
        const me = (await getJson('/rest/api/3/myself')).accountId
        const parts = await getJson(`/rest/servicedeskapi/request/${encodeURIComponent(key)}/participant?limit=50`)
        if (!(parts.values ?? []).some((u) => u.accountId === me)) throw new Error(`addme: Jira doesn't list you as a request participant on ${key}`)
        if (!(video && rec && !rec.done)) await app.locator('[data-testid="portal-joined"]').scrollIntoViewIfNeeded()
        await sleep(800)
        return `WROTE addme: ${(await app.locator('[data-testid="portal-joined"] .dup-h').textContent()).trim()} (checked: Jira lists you among ${parts.values.length} participant(s))`
      }
      case 'agent': {
        if (a.live) return agentLive(a.live, a.beat ? BEAT_QUESTION : null)
        if (a.hold) return agentHold()
        const r = await runAgentPlaces({ origin, authFile: flags.auth, project: flags.project, log: () => {} })
        if (r.location?.placedBy !== 'agent') throw new Error(`agent:place: ${r.key} wasn't placed by the agent in time${r.deleted ? ' (deleted)' : ''}`)
        return `WROTE agent:place: ${r.key} pinned to ${r.location.roomId} after ${r.seconds} s (${r.location.reason})${r.comments?.[0] ? `; note${r.comments[0].internal ? ' (internal)' : ''}: ${r.comments[0].text}` : '; no note'}; ${r.deleted ? 'deleted' : 'NOT deleted'}`
      }
      case 'automation': {
        await page.goto(`${origin}/jira/servicedesk/projects/${flags.project}/settings/automate#/rule-list?systemLabelId=project&sortKey=name&sortOrder=ASC`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        const row = page.getByText(AUTOMATION_RULE, { exact: true }).first()
        await row.waitFor({ timeout })
        await row.scrollIntoViewIfNeeded()
        // the state sits in the same table row: Draft, or the Enabled toggle
        const rowText = await row.locator('xpath=ancestor::tr[1]').innerText().catch(() => '')
        const state = /Draft/.test(rowText) ? 'draft' : /DISABLED/.test(rowText) ? 'disabled' : 'enabled'
        where = 'automation'
        return `automation: "${AUTOMATION_RULE}" in ${flags.project}, ${state}`
      }
      case 'space': {
        await needQueue()
        const prompt = app.locator('[data-testid="space-prompt"]')
        const link = app.locator('[data-testid="space-link"]')
        const start = app.locator('[data-testid="tour-start"]')
        const state = async () => {
          const until = Date.now() + 30_000
          while (Date.now() < until) {
            if (await start.count()) return `start: "${(await start.textContent()).replace(/\s+/g, ' ').trim()}"`
            if (await prompt.count()) return `prompt (${await prompt.getAttribute('data-state')}): "${(await prompt.textContent()).replace(/\s+/g, ' ').trim()}"`
            if (await link.count()) return `link: "${(await link.textContent()).replace(/\s+/g, ' ').trim()}" (space ${await link.getAttribute('data-space')}, request type ${await link.getAttribute('data-request-type')})`
            await sleep(500)
          }
          throw new Error('neither the space prompt nor "Office Map uses …" showed: only admins of this space see them')
        }
        if (a.op === 'read') return `space: ${await state()}`
        if (a.op === 'clear') {
          await state()
          await app.evaluate(() => window.__officeMapClearSpace())
          // with no sample office here the one-click start shows; with one, the prompt as before (brief 36)
          await prompt.or(start).first().waitFor({ timeout: 15_000 })
          await sleep(500)
          return `WROTE space:clear: nothing chosen; ${await state()}`
        }
        if (await start.count()) {
          // the manual path behind the one-click start
          await start.getByRole('button', { name: 'Choose a request type instead', exact: true }).click()
          await prompt.waitFor({ timeout: 10_000 })
          await sleep(400)
        }
        if (!(await prompt.count())) {
          await link.getByRole('button', { name: 'Change', exact: true }).click()
          await prompt.waitFor({ timeout: 10_000 })
          await sleep(400)
        }
        if (a.op === 'change') return `space:change: ${await state()}`
        const select = prompt.getByLabel('Request type for new requests')
        if (a.type) await select.selectOption({ label: a.type })
        const picked = await select.evaluate((el) => el.selectedOptions[0]?.textContent ?? '')
        await prompt.getByRole('button', { name: 'Use this space for Office Map', exact: true }).click()
        await link.waitFor({ timeout: 30_000 })
        await sleep(500)
        return `WROTE space:choose: "${picked}"; ${await state()}`
      }
      case 'home': {
        // home:create makes a real Jira space: only ever on a site named by --url (the owner's fresh site), never the
        // shared demo or dev site. Checked before anything is opened.
        if (a.op === 'create' && (!flags.url || /one-atlas-mxlo/.test(flags.url))) throw new Error('home:create makes a Jira space and is refused on the demo and dev sites; pass --url <queue page> for the site it is allowed on')
        const root = '[data-testid="office-map-home"]'
        if (a.op === 'read' || where !== 'home') {
          await page.goto(homeUrl(queueUrl), { waitUntil: 'domcontentloaded', timeout })
          checkLogin()
          app = await frameWith(`${root}:not([data-state="loading"])`)
          await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 1500 }).then(() => sleep(800), () => {})
          await app.locator('canvas').first().waitFor({ timeout })
          await sleep(3000) // the model settles
          where = 'home'
        }
        const home = app.locator(root)
        const state = await home.getAttribute('data-state')
        const spaces = await app.locator('.home-spaces li').evaluateAll((lis) => lis.map((li) => `${li.querySelector('.home-space b')?.textContent.trim()} (${li.getAttribute('data-space')})${li.getAttribute('data-chosen') === 'yes' ? ' [Office Map uses this space]' : ''}`))
        const landed = async (extra) => {
          app = await frameWith('[data-source="jira"]')
          await app.locator('canvas').first().waitFor({ timeout })
          if (extra) await app.locator(extra).waitFor({ timeout: 60_000 })
          await sleep(2500)
          where = 'queue'
          return `${new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/g, '…')}: ${(await app.locator('[data-testid="data-source"]').textContent()).trim()}`
        }
        if (a.op === 'read') {
          const create = await app.locator('[data-testid="home-create"]').count()
          const line = state === 'viewer' ? `: "${(await app.locator('[data-testid="home-viewer"]').textContent()).trim()}"` : state === 'error' ? `: "${(await app.locator('[data-testid="home-error"]').textContent()).trim()}"` : ''
          return `home: Apps › Office Map, ${state}${line}${spaces.length ? `; ${spaces.length} service space${spaces.length === 1 ? '' : 's'}: ${spaces.join(', ')}` : ''}${create ? '; "Create a Facilities space for me" offered' : ''}`
        }
        if (a.op === 'open') {
          const row = app.locator(`.home-spaces li[data-space="${a.key}"]`)
          if (!(await row.count())) throw new Error(`home:open:${a.key}: not in the list (${spaces.join(', ') || 'no spaces'})`)
          await row.getByRole('button', { name: 'Open Office Map', exact: true }).click()
          return `home:open:${a.key}: landed on ${await landed()}`
        }
        await app.locator('[data-testid="home-create"]').click({ timeout: 10_000 })
        await app.locator(`${root}[data-create="busy"]`).waitFor({ timeout: 10_000 })
        if (process.env.DRIVE_CREATE_SHOT) { await sleep(600); await page.screenshot({ path: resolve(process.env.DRIVE_CREATE_SHOT) }) } // the create, mid-way
        await app.locator(`${root}[data-create="made"], ${root}[data-create="failed"]`).first().waitFor({ timeout: Math.max(timeout, 180_000) })
        if ((await home.getAttribute('data-create')) === 'failed') throw new Error(`the app says: ${(await app.locator('[data-testid="home-error"]').textContent()).trim()}`)
        const said = (await app.locator('[data-testid="home-status"]').textContent()).replace(/\s+/g, ' ').trim()
        if (process.env.DRIVE_MADE_SHOT) await page.screenshot({ path: resolve(process.env.DRIVE_MADE_SHOT) }).catch(() => {})
        return `WROTE home:create: "${said}"; landed on ${await landed('[data-testid="tour-start"]')}; "Try it with sample data" is showing`
      }
      case 'try': {
        await needQueue()
        const start = app.locator('[data-testid="tour-start"]')
        await start.waitFor({ timeout: 30_000 }).catch(() => {
          throw new Error('no "Try it with sample data": it shows for an admin of a space with nothing chosen and no sample office (space:clear and sample:remove first)')
        })
        const pitch = (await start.locator('.tour-pitch').textContent()).replace(/\s+/g, ' ').trim()
        await start.getByRole('button', { name: 'Try it with sample data', exact: true }).click()
        await app.locator('[data-testid="tour"][data-phase="loading"]').waitFor({ timeout: 15_000 })
        if (process.env.DRIVE_TRY_SHOT) { await sleep(1500); await page.screenshot({ path: resolve(process.env.DRIVE_TRY_SHOT) }) } // the load, mid-way
        await app.locator('[data-testid="tour"][data-phase="ready"], [data-testid="tour-start"][data-phase="failed"]').first().waitFor({ timeout: Math.max(timeout, 240_000) })
        if (await start.count()) throw new Error(`the app says: ${(await start.locator('.tour-error').textContent()).trim()}`)
        const link = app.locator('[data-testid="space-link"]')
        await link.waitFor({ timeout: 15_000 })
        await sleep(3000) // the pins land
        return `WROTE try: one click chose space ${await link.getAttribute('data-space')} (request type ${await link.getAttribute('data-request-type')}, "${(await link.getAttribute('title') ?? '').replace('New requests: ', '')}") and loaded the sample office (${(await app.locator('[data-testid="data-source"]').textContent()).trim()}); the tour is showing. The start said: "${pitch}"`
      }
      case 'tour': {
        await needQueue()
        const row = app.locator('[data-testid="tour"]')
        const opener = app.locator('[data-testid="tour-open"]')
        if (a.op === 'hide') {
          await row.getByRole('button', { name: 'Hide tour', exact: true }).click({ timeout: 10_000 })
          // the opener where the build has it; the row gone, either way
          await row.waitFor({ state: 'detached', timeout: 10_000 })
          return 'tour:hide: hidden; "Take the tour" is in the app\'s bar'
        }
        if (!(await row.count()) && (await opener.count())) await opener.click()
        await row.waitFor({ timeout: 20_000 }).catch(() => {
          throw new Error('no tour: it shows while the sample office is loaded (sample:load or try first)')
        })
        if (a.op === 'show') return `tour:show: showing, done: ${(await row.getAttribute('data-done')) || 'none'}`
        const btn = row.locator(`[data-tour-step="${a.n}"]`)
        const label = (await btn.textContent()).replace(' (done)', '').trim()
        let opened = ''
        if (a.n === 4) {
          // the help center's report form, in a new tab
          const [tab] = await Promise.all([context.waitForEvent('page', { timeout: 30_000 }), btn.click()])
          await tab.waitForLoadState('domcontentloaded', { timeout }).catch(() => {})
          await tab.getByRole('button', { name: 'Only necessary' }).click({ timeout: 8000 }).catch(() => {}) // cookie banner
          await tab.waitForTimeout(2500)
          await tab.mouse.wheel(0, 1500) // the panel sits below the fold
          let panel = null
          for (const until = Date.now() + 60_000; Date.now() < until && !panel; ) {
            for (const f of tab.frames()) if (await f.locator('[data-testid="portal-panel"][data-show="yes"]').count().catch(() => 0)) panel = f
            if (!panel) await tab.waitForTimeout(500)
          }
          const path = new URL(tab.url()).pathname
          if (panel) { await panel.frameElement().then((el) => el.scrollIntoViewIfNeeded()).catch(() => {}); await tab.waitForTimeout(2500) }
          if (a.file) { mkdirSync(dirname(a.file), { recursive: true }); await tab.screenshot({ path: a.file }) }
          await tab.close()
          if (!panel) throw new Error(`the new tab (${path}) never showed the map panel`)
          opened = `a new tab at ${path}, map panel showing${a.file ? `, shot ${a.file}` : ''}`
        } else {
          await btn.click({ timeout: 10_000 })
          if (a.n === 1) { await app.locator('[role=tablist]:not([hidden]) [role=tab][aria-selected="true"]').nth(0).waitFor({ timeout: 10_000 }); opened = `floor tab "${(await app.locator('[role=tab][aria-selected="true"]').textContent()).trim()}"` }
          if (a.n === 2) {
            // the step reads Jira again for a while when the search hasn't returned the new requests yet
            await app.locator('[data-testid="repeat-problems"][data-state="focused"], [data-testid="room-panel"]').first().waitFor({ timeout: 60_000 }).catch(async () => {
              throw new Error(`no repeat problem opened; the tour says: ${(await row.locator('[data-testid="tour-line"]').textContent()).trim()}`)
            })
            opened = `repeat problem ${await app.locator('[data-testid="repeat-problems"]').getAttribute('data-insight').catch(() => '?')}: "${(await app.locator('[data-testid="repeat-problems"] .ins-d').textContent().catch(() => '')).trim()}"`
          }
          if (a.n === 3) {
            const panel = app.locator('[data-testid="room-panel"]')
            await panel.waitFor({ timeout: 15_000 })
            const cards = panel.locator('[data-testid="room-note"][data-approved="yes"]')
            await cards.first().waitFor({ timeout: 20_000 }).catch(() => {}) // the notes are read just after the requests
            opened = `room panel ${await panel.getAttribute('data-room')}, ${await cards.count()} approved note(s)${(await cards.count()) ? `: "${(await cards.first().locator('.rnote-lead').textContent()).trim()}"${(await cards.first().locator('.rnote-sample').count()) ? ' (tagged Sample)' : ''}` : ''}`
          }
          if (a.n === 5) {
            await app.locator('[data-testid="agent-panel"][data-busy="no"] [data-testid="agent-reply"]').first().waitFor({ timeout: 90_000 })
            opened = `the chat, asked "${(await app.locator('.ag-user').first().textContent()).trim()}"; it answered: "${(await app.locator('[data-testid="agent-reply"] p').first().textContent()).trim().slice(0, 160)}"`
          }
        }
        await app.locator(`[data-tour-step="${a.n}"][data-done="yes"]`).waitFor({ timeout: 15_000 })
        await sleep(a.n === 2 ? 5000 : 3000) // the camera settles, the pins land
        return `tour:${a.n}: "${label}" ticked (${(await row.getAttribute('data-done'))} done); opened ${opened}; the line: "${(await row.locator('[data-testid="tour-line"]').textContent()).replace(/\s+/g, ' ').trim()}"`
      }
      case 'office': {
        await needQueue()
        const builder = app.locator('[data-testid="office-builder"]')
        if (!(await builder.count())) {
          const btn = app.locator('[data-testid="setup-office"]')
          await btn.waitFor({ timeout: 30_000 }).catch(() => {
            throw new Error('no "Set up your office" button: only Jira admins and project admins see it')
          })
          await btn.click()
          await builder.waitFor({ timeout: 15_000 })
        }
        await sleep(1200)
        const hasSaved = (await app.getByRole('button', { name: 'Reset to sample', exact: true }).count()) > 0
        if (a.op === 'open') return `office:open: builder open, ${hasSaved ? 'a saved plan' : 'nothing saved yet (the sample office shows)'}; ${await builder.getAttribute('data-rooms')} rooms on the grid`
        if (a.op === 'upload') {
          const file = existsSync(a.file) ? resolve(a.file) : resolve(dirname(new URL(import.meta.url).pathname), '../test/fixtures/plans', a.file)
          if (!existsSync(file)) throw new Error(`no such floor plan: ${a.file}`)
          await app.getByTestId('upload-plan').click()
          const dialog = app.locator('[data-testid="builder-upload"]')
          await dialog.waitFor({ timeout: 10_000 })
          await app.getByTestId('upload-file').setInputFiles(file)
          await app.getByTestId('upload-thumb').waitFor({ timeout: 30_000 })
          await app.getByLabel('Building width in metres', { exact: true }).fill(a.width)
          await app.getByLabel('Building depth in metres', { exact: true }).fill('')
          uploadedPlan = file
          const t0 = Date.now()
          await dialog.getByRole('button', { name: 'Trace rooms', exact: true }).click()
          const traced = app.locator('[data-testid="builder-traced"]')
          const failed = dialog.locator('.b-upload-status.is-error')
          // a video take cuts the reader's wait with a jump; the first second of "Tracing…" stays on camera
          await beat(1200)
          await jump('floor plan trace', () => Promise.race([traced.waitFor({ timeout: 220_000 }), failed.waitFor({ timeout: 220_000 })]))
          if (await failed.count()) throw new Error(`the reader said: ${(await failed.textContent()).trim()}`)
          const seconds = Math.round((Date.now() - t0) / 100) / 10
          await sleep(1500)
          const draft = await app.evaluate(() => window.__officeMapDraft?.())
          if (process.env.TRACE_OUT && draft) {
            mkdirSync(process.env.TRACE_OUT, { recursive: true })
            const id = file.split('/').pop().replace(/\.\w+$/, '')
            const f = draft.plan.floors[0].id
            const traced = { planW: draft.plan.planW, planD: draft.plan.planD, rooms: draft.plan.rooms.filter((r) => r.floor === f), openings: draft.plan.openings.filter((o) => o.floor === f), image: draft.image, dropped: draft.traced?.dropped ?? [] }
            writeFileSync(resolve(process.env.TRACE_OUT, `${id}.traced.json`), JSON.stringify({ tries: null, seconds, traced }, null, 1))
          }
          const names = draft ? draft.plan.rooms.map((r) => r.name).join(', ') : ''
          return `office:upload: ${await traced.getAttribute('data-rooms')} rooms, ${await traced.getAttribute('data-doors')} doors traced from ${file.split('/').pop()} in ${seconds}s (unsaved draft): ${names}`
        }
        if (a.op === 'fix') {
          const draft = await app.evaluate(() => window.__officeMapDraft?.())
          const before = new Set(['l1-kitchen', 'l1-hall', 'l1-reception', 'l1-open', 'l1-harbour', 'l1-summit', 'l1-booths', 'l1-bath', 'l1-it', 'l1-open-office', 'l1-corridor', 'l1-bathrooms'])
          const pick = draft?.plan.rooms.find((r) => !before.has(r.id)) ?? draft?.plan.rooms[0]
          if (!pick) throw new Error('no room on the draft to fix')
          await app.getByRole('radio', { name: 'Rooms', exact: true }).click()
          await app.locator(`[data-room-id="${pick.id}"] .b-room-rect`).click()
          const fields = app.locator('[data-testid="builder-room"]')
          await fields.waitFor({ timeout: 5000 })
          await fields.getByLabel('Name', { exact: true }).fill('Training room')
          await fields.getByLabel('Kind of room', { exact: true }).selectOption('library')
          await sleep(800)
          return `office:fix: ${pick.name} (${pick.id}) is now "Training room" (${await fields.getAttribute('data-room')}), a quiet room`
        }
        if (a.op === 'correct') {
          const draft = await app.evaluate(() => window.__officeMapDraft?.())
          if (!draft) throw new Error('office:correct: no draft in the builder (office:upload first)')
          const truthFile = uploadedPlan?.replace(/\.\w+$/, '.truth.json')
          const truth = truthFile && existsSync(truthFile) ? JSON.parse(readFileSync(truthFile, 'utf8')) : null
          let walls = null
          if (truth && /\.(png|jpe?g)$/i.test(uploadedPlan)) {
            const px = spawnSync('ffmpeg', ['-v', 'error', '-i', uploadedPlan, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 })
            if (px.status === 0) walls = planWalls(px.stdout, truth.width, truth.height)
          }
          const fix = truth ? planCorrection(draft, truth, walls) : null
          const radio = app.getByRole('radio', { name: 'Rooms', exact: true })
          if ((await radio.getAttribute('aria-checked')) !== 'true') await radio.click()
          const fields = app.locator('[data-testid="builder-room"]')
          const m2 = (v) => String(Math.round(v * 100) / 100)
          const box4 = (q) => `(${[q.x0, q.z0, q.x1, q.z1].map(m2).join(',')})`
          if (fix?.steps) {
            const grid = app.locator('[data-testid="builder-grid"]')
            const at = async (x, z) => {
              const box = await grid.boundingBox()
              const s = Number(await grid.getAttribute('data-px-per-m'))
              return { x: box.x + Number(await grid.getAttribute('data-origin-x')) + x * s, y: box.y + Number(await grid.getAttribute('data-origin-y')) + z * s }
            }
            const now = async () => (await app.evaluate((id) => window.__officeMapDraft?.().plan.rooms.find((r) => r.id === id), fix.room.id)) ?? null
            // one eased glide with the button held: its steps ride the take's frames, each small enough that the drawn
            // pointer follows at once (no glide of its own), so the room and the pointer move together
            let here = null // where the pointer is
            const drag = async (p0, p1, ms = 900) => {
              const ease = (k) => 0.5 - Math.cos(Math.PI * k) / 2
              // the drawn pointer glides to the press first (it measures each move from where it is drawn: a press
              // before it arrives would keep restarting its glide, and it would trail the room)
              if (!here || Math.hypot(here.x - p0.x, here.y - p0.y) > 3) { await page.mouse.move(p0.x, p0.y); await beat(720) }
              const n = Math.max(2, Math.round(ms / ((rec && !rec.done && rec.step) || 33.34)), Math.ceil((Math.hypot(p1.x - p0.x, p1.y - p0.y) * Math.PI) / 2 / 18))
              const to = (k) => page.mouse.move(p0.x + (p1.x - p0.x) * ease(k), p0.y + (p1.y - p0.y) * ease(k))
              await page.mouse.move(p0.x, p0.y)
              await page.mouse.down()
              if (rec && !rec.done) {
                rec.presses?.push(rec.i) // the frame of the press, for take.json
                let i = 0
                await new Promise((go) => {
                  const h = async () => {
                    await to(++i / n)
                    if (i >= n) { rec.hooks.splice(rec.hooks.indexOf(h), 1); go() }
                  }
                  rec.hooks.push(h)
                  rec.waiters.push({ at: Infinity, go }) // the take ended first
                })
              } else for (let i = 1; i <= n; i++) { await to(i / n); await sleep(30) }
              await page.mouse.up()
              here = p1
              await beat(300)
            }
            const same = (q, w) => q && ['x0', 'z0', 'x1', 'z1'].every((k) => Math.abs(q[k] - w[k]) < 0.01)
            const run = async (steps) => {
              for (const st of steps) {
                const cur = await now()
                if (st.op === 'move') {
                  const p0 = await at((cur.x0 + cur.x1) / 2, (cur.z0 + cur.z1) / 2)
                  const p1 = await at((cur.x0 + cur.x1) / 2 + st.rect.x0 - cur.x0, (cur.z0 + cur.z1) / 2 + st.rect.z0 - cur.z0)
                  await drag(p0, p1)
                } else {
                  // the far edge's handle: the pointer goes to it first, as to a click
                  const h = await app.locator(`[data-edge="${st.op}"] .b-handle`).first().boundingBox()
                  if (!h) throw new Error(`office:correct: no ${st.op} handle on ${fix.room.name}`)
                  const p0 = { x: h.x + h.width / 2, y: h.y + h.height / 2 }
                  const isX = st.op[0] === 'x'
                  const e = await at(isX ? st.rect[st.op] : 0, isX ? 0 : st.rect[st.op])
                  await drag(p0, isX ? { x: e.x, y: p0.y } : { x: p0.x, y: e.y })
                }
                const got = await now()
                if (!same(got, st.rect)) {
                  const hint = (await app.locator('.b-hint').textContent().catch(() => '')).trim()
                  return `the builder kept ${got ? box4(got) : 'nothing'} for ${st.op} to ${box4(st.rect)}: ${hint}`
                }
              }
              return null
            }
            const rect = app.locator(`[data-room-id="${fix.room.id}"] .b-room-rect`)
            await rect.click()
            const rb = await rect.boundingBox()
            here = rb && { x: rb.x + rb.width / 2, y: rb.y + rb.height / 2 } // a click lands in the middle
            await fields.waitFor({ timeout: 5000 })
            await beat(600) // the app's selection handles show
            let refused = await run(fix.steps)
            let plan = fix
            if (refused) {
              // refused (an overlap the plan didn't see): one grid step smaller on every side, from where it is now, once
              const d2 = await app.evaluate(() => window.__officeMapDraft?.())
              const t = plan.truth, g = 0.5
              const smaller = { ...t, x0: t.x0 + g, z0: t.z0 + g, x1: t.x1 - g, z1: t.z1 - g }
              plan = planCorrection(d2, { ...truth, rooms: truth.rooms.map((x) => (x === t ? smaller : x)) }, walls)
              if (!plan?.steps || plan.room.id !== fix.room.id) throw new Error(`office:correct: ${refused}, and no smaller spot fits`)
              refused = await run(plan.steps)
              if (refused) throw new Error(`office:correct: ${refused} (twice)`)
            }
            const end = await now()
            const t = fix.truth
            const W = draft.plan.planW, D = draft.plan.planD
            const errTo = Math.hypot((end.x0 + end.x1) / 2 / W - (t.x0 + t.x1) / 2 / truth.planW, (end.z0 + end.z1) / 2 / D - (t.z0 + t.z1) / 2 / truth.planD)
            await sleep(400)
            return `office:correct: moved ${fix.room.name} from ${box4(fix.from)} to ${box4(end)} m; centre error ${fix.err.toFixed(2)} -> ${errTo.toFixed(2)} (${plan.steps.map((s) => (s.op === 'move' ? 'drag' : `${s.op} edge`)).join(', ')}; target by the ${fix.mapped}; draft ${m2(W)} x ${m2(D)} m)`
          }
          // the trace was right (or there is no answer file, or no spot fits): office:fix's rename, typed on camera
          const before = new Set(['l1-kitchen', 'l1-hall', 'l1-reception', 'l1-open', 'l1-harbour', 'l1-summit', 'l1-booths', 'l1-bath', 'l1-it', 'l1-open-office', 'l1-corridor', 'l1-bathrooms'])
          const pick = draft.plan.rooms.find((r) => !before.has(r.id)) ?? draft.plan.rooms[0]
          if (!pick) throw new Error('no room on the draft to fix')
          await app.locator(`[data-room-id="${pick.id}"] .b-room-rect`).click()
          await fields.waitFor({ timeout: 5000 })
          const name = fields.getByLabel('Name', { exact: true })
          await name.click()
          await beat(900) // the old name, held
          await page.keyboard.press('ControlOrMeta+A')
          await typeSlowly('Training room')
          await fields.getByLabel('Kind of room', { exact: true }).selectOption('library')
          await sleep(800)
          const why = !truth ? 'no answer file' : fix ? `no spot fits ${fix.room.name}` : 'trace right'
          return `office:correct: ${why}, renamed ${pick.name} to Training room (${await fields.getAttribute('data-room')})`
        }
        if (a.op === 'cancel') {
          await app.getByRole('button', { name: /^(Close|Cancel)$/ }).first().click()
          await builder.waitFor({ state: 'detached', timeout: 15_000 })
          return 'office:cancel: builder closed, nothing saved'
        }
        if (a.op === 'save') {
          const rooms = await builder.getAttribute('data-rooms')
          await app.getByRole('button', { name: 'Save office', exact: true }).click()
          const ask = app.locator('[data-testid="builder-confirm"][data-kind="save"]')
          const closed = app.locator('.app[data-office="saved"]')
          await Promise.race([ask.waitFor({ timeout: 20_000 }), closed.waitFor({ timeout: 20_000 })]).catch(() => {})
          if (await ask.count()) await ask.getByRole('button', { name: 'Save anyway', exact: true }).click()
          await closed.waitFor({ timeout: 30_000 })
          officeSaved = true
          await app.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout }).catch(() => {})
          await sleep(3000)
          return `WROTE office:save: saved the office plan (${rooms} rooms); the map shows ${await app.locator('.app').getAttribute('data-office-rooms')} rooms`
        }
        if (a.op === 'reset') {
          if (!hasSaved) {
            await app.getByRole('button', { name: /^(Close|Cancel)$/ }).click()
            await builder.waitFor({ state: 'detached', timeout: 15_000 })
            return 'office:reset: no saved plan, the sample office already shows'
          }
          await app.getByRole('button', { name: 'Reset to sample', exact: true }).click()
          await app.locator('[data-testid="builder-confirm"][data-kind="reset"]').getByRole('button', { name: 'Reset to sample', exact: true }).click()
          await app.locator('.app[data-office="sample"]').waitFor({ timeout: 30_000 })
          await app.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout }).catch(() => {})
          officeSaved = false
          await sleep(2500)
          return `WROTE office:reset: deleted the saved office plan; the map shows the sample office (${await app.locator('.app').getAttribute('data-office-rooms')} rooms)`
        }
        // setup
        if (hasSaved) throw new Error('this site already has a saved office plan; office:reset first (only if it is a test plan)')
        const T = TEST_OFFICE
        await app.getByLabel('Name', { exact: true }).first().fill(T.building)
        const one = app.getByRole('radio', { name: 'One floor', exact: true })
        if ((await one.getAttribute('aria-checked')) !== 'true') await one.click()
        await app.getByLabel('Floor name', { exact: true }).fill(T.floorName)
        for (const [label, v] of [['Width', T.w], ['Depth', T.d]]) {
          const input = app.getByLabel(`${label} in metres`, { exact: true })
          await input.fill(String(v))
          await input.press('Enter')
        }
        await app.getByRole('radio', { name: 'Rooms', exact: true }).click()
        await sleep(600)
        const grid = app.locator('[data-testid="builder-grid"]')
        const at = async (x, z) => {
          const box = await grid.boundingBox()
          const s = Number(await grid.getAttribute('data-px-per-m'))
          const ox = Number(await grid.getAttribute('data-origin-x'))
          const oy = Number(await grid.getAttribute('data-origin-y'))
          if (Number(await grid.getAttribute('data-px-per-m')) <= 0) throw new Error('the grid has no size')
          return { x: box.x + ox + x * s, y: box.y + oy + z * s }
        }
        // a start corner on the footprint's edge is nudged just outside it, so the press lands on empty grid
        const nudge = (v, max) => (v <= 0 ? -0.15 : v >= max ? max + 0.15 : v)
        for (const r of T.rooms) {
          await page.keyboard.press('Escape')
          const p0 = await at(nudge(r.from[0], T.w), nudge(r.from[1], T.d))
          const p1 = await at(r.to[0], r.to[1])
          await page.mouse.move(p0.x, p0.y)
          await page.mouse.down()
          await page.mouse.move(p1.x, p1.y, { steps: 8 })
          await page.mouse.up()
          const fields = app.locator('[data-testid="builder-room"]')
          await fields.waitFor({ timeout: 5000 }).catch(async () => {
            throw new Error(`drawing ${r.name} didn't make a room: ${(await app.locator('.b-hint').textContent()).trim()}`)
          })
          await fields.getByLabel('Name', { exact: true }).fill(r.name)
          await fields.getByLabel('Kind of room', { exact: true }).selectOption(r.kind)
          await fields.getByLabel('Name', { exact: true }).press('Enter')
          const id = await fields.getAttribute('data-room')
          if (id !== r.id) throw new Error(`${r.name} got the id ${id}, expected ${r.id}`)
        }
        await page.keyboard.press('Escape')
        await app.getByRole('radio', { name: 'Doors', exact: true }).click()
        for (const [x, z] of T.doors) {
          const before = Number(await app.locator('[data-testid="office-builder"]').getAttribute('data-doors'))
          const p = await at(x, z)
          await page.mouse.click(p.x, p.y)
          await app.locator(`[data-testid="office-builder"][data-doors="${before + 1}"]`).waitFor({ timeout: 5000 }).catch(() => {
            throw new Error(`no door at ${x}, ${z}`)
          })
        }
        await app.getByRole('radio', { name: 'Rooms', exact: true }).click()
        await sleep(1500) // the preview settles
        const rooms = await builder.getAttribute('data-rooms')
        const doors = await builder.getAttribute('data-doors')
        await app.getByRole('button', { name: 'Save office', exact: true }).click()
        // rooms that requests point at and the new plan doesn't have: the builder lists them and asks first
        const ask = app.locator('[data-testid="builder-confirm"][data-kind="save"]')
        let warned = ''
        const closed = app.locator('.app[data-office="saved"]')
        await Promise.race([ask.waitFor({ timeout: 20_000 }), closed.waitFor({ timeout: 20_000 })]).catch(() => {})
        if (await ask.count()) {
          warned = (await ask.locator('h2').textContent()).trim() + ': ' + (await ask.locator('.b-hits li').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()).join(' | ')
          await ask.getByRole('button', { name: 'Save anyway', exact: true }).click()
        }
        await closed.waitFor({ timeout: 30_000 })
        officeSaved = true
        await app.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout }).catch(() => {})
        await sleep(3000) // the requests are read again against the new plan, the pins land
        return `WROTE office:setup: saved "${T.building}" (${rooms} rooms, ${doors} doors: ${T.rooms.map((r) => r.id).join(', ')})${warned ? `; the builder warned first: ${warned}` : ''}`
      }
      case 'hover': {
        // a video take: the pointer glides to the element and rests there (no click)
        if (a.text) {
          let hit = null
          for (const f of page.frames()) {
            const l = f.getByText(a.text, { exact: false }).filter({ visible: true }).first()
            if (await l.count().catch(() => 0)) { hit = l; break }
          }
          if (!hit) throw new Error(`hover: no "${a.text}" on screen`)
          await hit.hover({ timeout: 10_000 })
        } else {
          const sel = a.testid.includes('[') ? `[data-testid="${a.testid.split('[')[0]}"][${a.testid.split('[')[1]}` : `[data-testid="${a.testid}"]`
          const f = await frameWith(sel)
          await f.locator(sel).first().hover({ timeout: 10_000 })
        }
        await beat(720)
        return `hover: ${a.text ?? a.testid}`
      }
      case 'rest': {
        const vp = page.viewportSize()
        if (a.by) {
          // beside a button, never on it: the pointer's tip 56 px left of its left edge, level with its middle (the
          // help center's Send: shown, not pressed)
          const f = await frameWith(`[data-testid="${a.by}"]`)
          const b = await f.locator(`[data-testid="${a.by}"]`).first().boundingBox()
          if (!b) throw new Error(`rest:by:${a.by}: not on screen`)
          rested = [Math.max(8, b.x - 56), b.y + b.height / 2]
          await page.mouse.move(...rested)
          await beat(720)
          return `rest: pointer beside ${a.by} (at ${Math.round(rested[0])}, ${Math.round(rested[1])} of ${vp.width} x ${vp.height}; it sits at ${Math.round(b.x)}, ${Math.round(b.y)})`
        }
        rested = [vp.width * a.x, vp.height * a.y]
        await page.mouse.move(...rested)
        await beat(720)
        return `rest: pointer at ${a.x}, ${a.y} of the window`
      }
      case 'type': {
        // click the field (the pointer goes there first in a take), then type a key at a time in the page's time
        const f = await frameWith(`[data-testid="${a.testid}"]`)
        const el = f.locator(`[data-testid="${a.testid}"]`).first()
        await el.click({ timeout: 10_000 })
        await typeSlowly(a.text)
        return `type: "${a.text}" into ${a.testid}`
      }
      case 'cursor':
        await page.evaluate((op) => (op === 'hide' ? window.__omCursor?.hide?.() : window.__omCursor?.show?.()), a.op).catch(() => {})
        return `cursor: ${a.op}`
      case 'testids': {
        // a probe for writing a take: the data-testid values on screen (in every frame), optionally only those containing filter
        const out = []
        for (const f of page.frames()) {
          const ids = await f.evaluate((flt) => [...new Set([...document.querySelectorAll('[data-testid]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => `${e.getAttribute('data-testid')} "${(e.innerText ?? e.value ?? '').replace(/\s+/g, ' ').slice(0, 40)}"`).filter((t) => !flt || t.toLowerCase().includes(flt.toLowerCase())))], a.filter).catch(() => [])
          if (ids.length) out.push(`[${f === page.mainFrame() ? 'page' : 'frame'}] ${ids.slice(0, 60).join('\n  ')}`)
        }
        return `testids:\n  ${out.join('\n  ')}`
      }
      case 'resolve': {
        // WRITES: the room panel, the open sample request whose summary has the word: Resolve, type what fixed it, hold on
        // the drafted note, Approve and save. Sample requests only. The note is removed when the run ends (--keep-note keeps it)
        if (where !== 'queue') await run({ name: 'queue' })
        const panel = app.locator(`[data-testid="room-panel"][data-room="${a.room}"]`)
        if (!(await panel.count())) await run({ name: 'room', room: a.room })
        const card = panel.locator('.card[data-key]', { hasText: new RegExp(a.word, 'i') }).first()
        await card.waitFor({ timeout: 15_000 })
        const key = await card.getAttribute('data-key')
        const issue = await getJson(`/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,labels`)
        if (!issue.fields.summary?.startsWith('Sample: ') || !issue.fields.labels?.includes('office-map-sample')) throw new Error(`resolve: ${key} isn't a sample request; not resolving it`)
        if (!(await card.locator('.resolve-btn').count())) { await card.click(); await beat(900) }
        await card.locator('.resolve-btn').click({ timeout: 10_000 })
        const dialog = app.locator('[data-testid="resolve-dialog"]')
        await dialog.locator('textarea').first().waitFor({ timeout: 10_000 })
        await beat(500)
        await dialog.locator('textarea').first().click()
        await typeSlowly(a.text)
        await beat(700)
        await dialog.getByRole('button', { name: 'Resolve', exact: true }).click()
        await app.locator('[data-testid="resolve-dialog"][data-step="note"], [data-testid="resolve-dialog"] [role="alert"]').first().waitFor({ timeout: 60_000 })
        const err = dialog.locator('[role="alert"]')
        if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
        // the pointer to Approve and save first, off the drafted note, then hold on the note and its repeat line
        await dialog.getByRole('button', { name: 'Approve and save', exact: true }).hover()
        await beat(3600)
        await dialog.getByRole('button', { name: 'Approve and save', exact: true }).click()
        const saved = app.locator(`[data-testid="room-panel"] [data-testid="room-note"][data-approved="yes"]`).first()
        await saved.waitFor({ timeout: 30_000 })
        note = { id: await saved.getAttribute('data-note'), room: a.room, key }
        return `WROTE resolve: ${key} resolved ("${a.text}"), approved room note ${note.id} on ${a.room}`
      }
      case 'raise': {
        // WRITES: a Sample request (labelled office-map-sample) through the JSM request API, kept until the chain ends,
        // then deleted by key (agent:hold's way, without waiting for the agent's pin)
        let release
        const gate = new Promise((go) => (release = go))
        let raised
        const got = new Promise((go) => (raised = go))
        held = { key: null, release, done: null }
        held.done = runAgentPlaces({
          origin, authFile: flags.auth, project: flags.project, text: a.text, log: () => {}, waitMs: 1000,
          description: `${a.text.replace(/^Sample: /, '')}. (A labelled sample request for the Office Map demo.)`,
          onRaised: (key) => { held.key = key; raised(key) },
          whilePlaced: () => gate,
        }).catch((e) => (raised(null), { error: e }))
        const key = await got
        if (!key) throw new Error(`raise: the request wasn't raised (${(await held.done)?.error?.message ?? '?'})`)
        return `WROTE raise: ${key} "${a.text}", held until the chain ends, then deleted by key`
      }
      case 'issue': {
        if (!held?.key) throw new Error('issue:raised needs raise: earlier in the chain')
        // /browse/<KEY> in a fresh browser lands on Jira's onboarding question ("What kind of work do you do?"): open
        // the request in the space's queue instead (the agent view), as a person working the queue would
        await page.goto(`${origin}/jira/servicedesk/projects/${flags.project}/queues`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        await page.waitForURL(/\/queues\/custom\/\d+/, { timeout: 30_000 })
        const queue = page.url().match(/^(.*\/queues\/custom\/\d+)/)[1]
        await page.goto(`${queue}/${held.key}`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        await page.getByText(/Add internal note/).first().waitFor({ timeout: 60_000 })
        await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 1500 }).then(() => sleep(800), () => {}) // cookie banner
        await sleep(2500)
        where = 'issue'
        return `issue: ${held.key} open`
      }
      case 'notewait': {
        // a video take's jump: Automation's internal note takes a while; wait for it off camera (reloading the request
        // until it shows), then the take goes on with the note in view
        if (!held?.key) throw new Error('notewait needs raise: earlier in the chain')
        const r = await jump('Automation note', async () => {
          const until = Date.now() + 360_000
          let by = null, seen = []
          while (Date.now() < until && !by) {
            const c = await getJson(`/rest/api/3/issue/${held.key}/comment`)
            seen = (c.comments ?? []).map((x) => x.author?.displayName ?? '?')
            by = (c.comments ?? []).find((x) => /automation/i.test(x.author?.displayName ?? ''))?.author?.displayName ?? null
            if (!by) await page.waitForTimeout(3000)
          }
          if (!by) throw new Error(`notewait: no note from Automation on ${held.key} after 6 minutes (comments by: ${seen.join(', ') || 'nobody'})`)
          const n = page.getByText(by, { exact: true }).last()
          // a note Jira already shows needs no reload (a reload brings back the cookie banner and Jira's own folds)
          if (!(await n.isVisible().catch(() => false))) {
            await page.reload({ waitUntil: 'domcontentloaded' })
            await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 4000 }).then(() => page.waitForTimeout(800), () => {})
            await n.waitFor({ timeout: 60_000 })
          }
          // the whole note in view, scrolled no further than that (the title stays on screen when both fit)
          const box = await n.boundingBox()
          const vh = page.viewportSize().height
          if (box && box.y + 140 > vh) await page.mouse.wheel(0, box.y + 160 - vh)
          await page.waitForTimeout(2500)
          return by
        })
        return `notewait: a note from ${r} on ${held.key}`
      }
      case 'rovo': {
        if (a.op === 'open') {
          // Ask Rovo in Jira's bar, then the Office Map agent (rovo-path.mjs's steps)
          await page.getByRole('button', { name: 'Ask Rovo' }).first().waitFor({ timeout: 45_000 })
          await sleep(2000)
          if (!(await page.getByRole('button', { name: /Change agent/ }).count())) await page.getByRole('button', { name: 'Ask Rovo' }).first().click()
          await page.getByRole('button', { name: /Change agent/ }).click({ timeout: 30_000 })
          await page.getByPlaceholder('Search agents').fill('Office Map')
          await page.getByRole('button', { name: /^Office Map agent/ }).first().click({ timeout: 30_000 })
          await sleep(2500)
          where = where ?? 'page'
          return 'rovo: chat open with Office Map agent'
        }
        const box = page.locator('[contenteditable=true]').last()
        await box.click()
        await typeSlowly(a.text)
        await beat(500)
        const before = await page.evaluate(() => document.body.innerText.length)
        // Rovo's suggested follow-ups ("Is the tap fully working now?") are Rovo's, not the agent's answer: kept out of
        // the picture as a crop would (hidden in place, so nothing moves). They have no test id: buttons in the chat
        // column whose text is a question
        await page.evaluate(() => {
          const hide = () => document.querySelectorAll('button').forEach((b) => { if (/\?\s*$/.test(b.innerText ?? '') && b.getBoundingClientRect().left > innerWidth * 0.7) b.style.visibility = 'hidden' })
          new MutationObserver(hide).observe(document.body, { childList: true, subtree: true })
        })
        await page.keyboard.press('Enter')
        await beat(900)
        // off camera until the answer starts; it then plays out on camera
        await jump('Rovo thinking', async () => {
          const until = Date.now() + 120_000
          let last = before
          while (Date.now() < until) {
            await page.waitForTimeout(700)
            const n = await page.evaluate(() => document.body.innerText.length)
            if (n > last + 200) break
            last = Math.max(last, n - 200)
          }
        })
        // the rest streams on camera: wait (in the take) until the panel stops changing
        let prev = '', still = 0
        for (let i = 0; i < 60 && still < 3; i++) {
          await beat(600)
          const now = await page.evaluate(() => document.body.innerText)
          still = now === prev && !(await page.getByRole('button', { name: /stop/i }).count()) ? still + 1 : 0
          prev = now
        }
        return `rovo: asked "${a.text}"`
      }
      case 'sidebar': {
        if (a.op === 'fold') {
          // Jira remembers the sidebar per person: fold it only if it shows
          const btn = page.getByRole('button', { name: /Collapse sidebar/i })
          if (await btn.count()) { await btn.first().click().catch(() => {}); await sleep(1500) }
          await page.mouse.move(900, 500)
          return 'sidebar: Jira sidebar folded'
        }
        if (a.op === 'open') {
          const btn = page.getByRole('button', { name: /Expand sidebar/i })
          if (await btn.count()) { await btn.first().click(); await sleep(1500) }
          else if (!(await page.getByRole('link', { name: 'Office Map' }).count())) await run({ name: 'nav' })
          await page.mouse.move(900, 500)
          return 'sidebar: Jira sidebar open'
        }
        await page.getByRole('link', { name: a.text, exact: true }).first().click({ timeout: 15_000 })
        return `sidebar: clicked "${a.text}"`
      }
      case 'appwait': {
        // the Office Map frame on the page just opened: off camera until its map has drawn (a jump in a video take)
        // the jump ends as soon as the app's frame is on the page, so its own load (the office drawing in, the pins
        // landing) plays on camera
        await jump('Office Map loading', async () => {
          await page.waitForSelector('iframe[src*="forge"], iframe[src*="cdn.prod.atlassian-dev.net"], iframe[id*="forge"]', { timeout }).catch(() => {})
          for (let i = 0; i < 40 && !page.frames().some((f) => /atlassian-dev\.net|forge/.test(f.url())); i++) await page.waitForTimeout(250)
        })
        app = await frameWith('[data-source="jira"], [data-source="sample"]')
        await app.locator('canvas').first().waitFor({ timeout })
        where = 'queue'
        return 'appwait: Office Map is up'
      }
      case 'click': {
        const f = await frameWith(`[data-testid="${a.testid}"]`)
        await f.locator(`[data-testid="${a.testid}"]`).first().click({ timeout: 10_000 })
        await sleep(1500)
        return `click: ${a.testid}`
      }
      case 'snap': {
        const said = await privacyCheck()
        const target = await shotTarget(a.testid)
        mkdirSync(dirname(a.file), { recursive: true })
        await target.screenshot({ path: a.file })
        return `snap: ${a.file}${a.testid ? ` (${a.testid})` : ''}${said}`
      }
      case 'film': {
        const said = await privacyCheck()
        const target = await shotTarget(a.testid)
        const box = a.testid ? await target.boundingBox() : { x: 0, y: 0, ...page.viewportSize() }
        if (!box) throw new Error(`film: ${a.testid} has no box on screen`)
        const dir = mkdtempSync(join(tmpdir(), 'film-'))
        const frames = []
        let size = null
        const t0 = Date.now()
        // Chrome's screencast: the frames as the page paints them (element screenshots of a WebGL map take ~1 s each)
        const cdp = await context.newCDPSession(page)
        cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
          const file = join(dir, `${String(frames.length).padStart(5, '0')}.jpg`)
          writeFileSync(file, Buffer.from(data, 'base64'))
          frames.push({ file, at: Date.now() - t0 })
          size ??= metadata.deviceWidth
          cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
        })
        await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1440 * 2, maxHeight: 900 * 2 })
        filming = (async () => {
          const left = a.ms - (Date.now() - t0)
          if (left > 0) await sleep(left)
          await cdp.send('Page.stopScreencast').catch(() => {})
          await cdp.detach().catch(() => {})
          if (frames.length < 5) throw new Error(`film: only ${frames.length} frames`)
          // each frame lasts until the next one: the GIF plays at the speed the page moved
          const list = frames.map((f, i) => `file '${f.file}'\nduration ${(((frames[i + 1]?.at ?? a.ms) - f.at) / 1000).toFixed(3)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`
          writeFileSync(join(dir, 'list.txt'), list)
          mkdirSync(dirname(a.file), { recursive: true })
          // the frame's pixels per CSS pixel, from the first frame's own width
          const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width', '-of', 'csv=p=0', frames[0].file], { encoding: 'utf8' })
          const k = Number(probe.stdout.trim()) / size
          const crop = `crop=${Math.round(box.width * k)}:${Math.round(box.height * k)}:${Math.round(box.x * k)}:${Math.round(box.y * k)}`
          const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'),
            '-vf', `${crop},fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', a.file], { encoding: 'utf8' })
          rmSync(dir, { recursive: true, force: true })
          if (ff.status !== 0) throw new Error(`ffmpeg: ${(ff.stderr || '').trim().split('\n').at(-1)}`)
          return `film: ${a.file} (${frames.length} frames over ${(a.ms / 1000).toFixed(1)} s)${said}`
        })()
        await sleep(1000) // a still second first, so the GIF shows the page before the change
        return `film: recording ${a.ms} ms (1 s before the next action, the rest while it runs)`
      }
      case 'loop': {
        const said = await privacyCheck()
        const target = await shotTarget(a.testid)
        const box = a.testid ? await target.boundingBox() : { x: 0, y: 0, ...page.viewportSize() }
        if (!box) throw new Error(`loop: ${a.testid} has no box on screen`)
        const vp = page.viewportSize()
        const clip = { x: Math.max(0, Math.round(box.x)), y: Math.max(0, Math.round(box.y)) }
        // the map's stage grows to the left edge when the folded list steps aside (Repeat problems, the chat): take
        // the frame from the edge, so nothing slides out of it
        if (a.testid === 'om-queue-stage') { box.width += box.x; clip.x = 0 }
        clip.width = Math.min(Math.round(box.width), vp.width - clip.x)
        clip.height = Math.min(Math.round(box.height), vp.height - clip.y)
        rmSync(a.dir, { recursive: true, force: true })
        mkdirSync(a.dir, { recursive: true })
        // ms of page time per frame: 33.3 fps, and exactly 3 hundredths of a second, a GIF's own unit; a video take's own
        // rate with --fps (33.33 ms at 30 fps, stepped 33/33/34 so the clock never drifts). --loop-fps <n>: the same
        // stepped take at n frames a second (60 for the README loops: 16/17/17 ms), with none of a video take's extras
        const STEP = video ? 1000 / Number(flags.fps) : flags['loop-fps'] ? 1000 / Number(flags['loop-fps']) : 30
        const total = Math.round(a.ms / STEP)
        // CSS transitions run on the real clock, which is several times slower than the stepped one: slow them to match
        const cdp = await context.newCDPSession(page)
        await cdp.send('Animation.enable').catch(() => {})
        const slow = (rate) => cdp.send('Animation.setPlaybackRate', { playbackRate: rate }).catch(() => {})
        await slow(0.2)
        if (earlyClock) await page.clock.pauseAt(new Date(Date.now() + 250))
        else {
          let was = 0
          for (const f of page.frames()) was = Math.max(was, await f.evaluate(() => performance.now()).catch(() => 0))
          await page.clock.install()
          await page.clock.pauseAt(new Date(Date.now() + 250))
          await page.clock.fastForward(Math.ceil(was) + 1500)
        }
        // step: --loop-fps's frame length, so a drag or scroll that moves once a frame still lasts its ms (older takes keep 30)
        rec = { t: 0, i: 0, step: flags['loop-fps'] ? STEP : 0, waiters: [], hooks: [], jumps: [], marks: [], presses: [], pause: null, slow: null, done: false }
        const mine = rec
        // the pointer starts on clear ground (the lower right of the frame), not on whatever the last step clicked; a video
        // take starts where rest: parked it (clear of avatars and people fields)
        await page.mouse.move(...(video && rested ? rested : [clip.x + clip.width * 0.72, clip.y + clip.height * 0.8]))
        // (a take whose first act is cursor:hide never shows it: no pointer in the first frames)
        const next = actions[actions.indexOf(a) + 1]
        if (!(next?.name === 'cursor' && next.op === 'hide')) await page.evaluate(() => window.__omCursor?.show?.()).catch(() => {})
        if (!patchedClick) {
          // every click in a take: the pointer goes to the target first and gets a third of a second to arrive
          patchedClick = true
          const proto = Object.getPrototypeOf(page.locator('html'))
          const click = proto.click
          proto.click = async function (opts = {}) {
            if (rec && !rec.done) {
              await this.hover({ ...(opts.position ? { position: opts.position } : {}), timeout: opts.timeout ?? 15_000 }).catch(() => {})
              await beat(video ? 720 : 380) // a video take: the glide (up to 620 ms), then a breath before the press
              rec?.presses.push(rec.i) // the frame of the press, for take.json
            }
            return click.call(this, opts)
          }
        }
        filming = (async () => {
          const t0 = Date.now()
          let rate = 0.2
          try {
            mine.slow = slow
            for (let i = 0; i < total; i++) {
              mine.i = i
              if (mine.pause) { mine.pause.stopped(); await mine.pause.until; await slow(rate) }
              for (const h of [...mine.hooks]) await h()
              await page.clock.runFor(Math.round((i + 1) * STEP) - Math.round(i * STEP))
              writeFileSync(join(a.dir, `${String(i).padStart(4, '0')}.jpg`), await page.screenshot({ clip, type: 'jpeg', quality: 96 }))
              mine.t = (i + 1) * STEP
              if (i === 5) await slow((rate = STEP / ((Date.now() - t0) / 6)))
              mine.waiters = mine.waiters.filter((w) => (w.at <= mine.t ? (w.go(), false) : true))
            }
          } finally {
            mine.done = true
            mine.pause?.stopped() // a jump asked for after the last frame: let it run
            for (const w of mine.waiters) w.go()
            await slow(1)
            await page.evaluate(() => window.__omCursor?.hide?.()).catch(() => {})
            await page.clock.resume().catch(() => {})
            await cdp.detach().catch(() => {})
          }
          writeFileSync(join(a.dir, 'take.json'), JSON.stringify({ step: STEP, frames: total, width: clip.width, height: clip.height, dpr: Number(flags.dpr ?? 1), jumps: mine.jumps, marks: mine.marks, presses: mine.presses }))
          return `loop: ${total} frames in ${a.dir} (${((Date.now() - t0) / total).toFixed(0)} ms a frame)${said}`
        })()
        filming.catch(() => {})
        await beat(300) // a still third of a second first, so the loop shows the page before the change
        return `loop: recording ${a.ms} ms of the page's time, ${total} frames`
      }
      case 'cue': {
        await needQueue()
        if (/(^|:)held(:|$)/.test(a.spec) && !held?.key) throw new Error('cue: "held" needs agent:hold earlier in the chain')
        const spec = a.spec.replace(/(^|:)held(?=:|$)/, `$1${held?.key}`)
        const ok = await app.evaluate((spec) => window.__officeMapCue?.(spec), spec)
        if (!ok) throw new Error(`cue: the map didn't take ${a.spec} (an unknown room, or a build without brief 44)`)
        return `cue: ${a.spec}`
      }
      case 'beat':
        await beat(a.ms)
        return `beat: ${a.ms} ms`
      case 'dolly': {
        // the mouse wheel over the map: negative moves the camera in (the README banner's framing); then it settles
        const b = await app.locator('canvas').first().boundingBox()
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        await page.mouse.wheel(0, a.px)
        await sleep(1500)
        return `dolly: ${a.px} px of wheel`
      }
      case 'orbit':
      case 'sway': {
        // a slow, eased turn: the drag's steps ride the loop's frames when one records, the real clock otherwise.
        // sway: out by px and back in one held drag (1 - cos), so the camera never rests at the turn (a rest redraws
        // the shadows in one go, a visible pop): the README banner's seamless loop
        const canvas = app.locator('canvas').first()
        const b = await canvas.boundingBox()
        const x0 = b.x + b.width * 0.5, y0 = b.y + b.height * 0.82
        const n = Math.max(2, Math.round(a.ms / ((rec && !rec.done && rec.step) || 30))) // one step a frame
        const ease = a.name === 'sway' ? (k) => (1 - Math.cos(2 * Math.PI * k)) / 2 : (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
        await page.mouse.move(x0, y0)
        if (rec && !rec.done) await beat(380)
        await page.mouse.down()
        if (rec && !rec.done) {
          let i = 0
          await new Promise((go) => {
            const h = async () => {
              i++
              await page.mouse.move(x0 + a.px * ease(i / n), y0)
              if (i >= n) { rec.hooks.splice(rec.hooks.indexOf(h), 1); go() }
            }
            rec.hooks.push(h)
            rec.waiters.push({ at: Infinity, go }) // the take ended first
          })
        } else for (let i = 1; i <= n; i++) { await page.mouse.move(x0 + a.px * ease(i / n), y0); await sleep(30) }
        await page.mouse.up()
        return `${a.name}: ${a.px} px over ${a.ms} ms`
      }
      case 'scroll': {
        // the page's own scroller (the nearest one above the Office Map frame), moved a little every frame
        const el = app && app !== page.mainFrame() ? await app.frameElement() : null
        const by = (d) => (el
          ? el.evaluate((f, d) => { let n = f.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n ?? document.scrollingElement).scrollBy(0, d) }, d)
          : page.evaluate((d) => document.scrollingElement.scrollBy(0, d), d))
        const n = Math.max(2, Math.round(a.ms / ((rec && !rec.done && rec.step) || 30))) // one step a frame
        const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
        let done = 0
        const step = async (i) => { const to = Math.round(a.px * ease(i / n)); await by(to - done); done = to }
        if (rec && !rec.done) {
          let i = 0
          await new Promise((go) => {
            const h = async () => { i++; await step(i); if (i >= n) { rec.hooks.splice(rec.hooks.indexOf(h), 1); go() } }
            rec.hooks.push(h)
            rec.waiters.push({ at: Infinity, go })
          })
        } else for (let i = 1; i <= n; i++) { await step(i); await sleep(30) }
        return `scroll: ${a.px} px over ${a.ms} ms`
      }
      case 'ask':
        return `ask: "${a.text}"; it answered: "${(await askChat(a.text)).slice(0, 120)}"`
      case 'bare':
        await needQueue()
        await app.addStyleTag({ content: '[data-testid="repeat-problems"],[data-testid="agent-open"],[data-testid="om-floor-tabs"],.floorbar,.queue{visibility:hidden!important}' })
        await sleep(400)
        return 'bare: the map without its buttons'
      case 'fold':
      case 'unfold': {
        await needQueue()
        const folded = await app.locator('.queue.collapsed').count()
        if ((a.name === 'fold') !== !!folded) {
          await app.locator('.queue .queue-head').click()
          await app.locator(a.name === 'fold' ? '.queue.collapsed' : '.queue:not(.collapsed)').waitFor({ timeout: 10_000 })
          await sleep(1200) // the map takes its new width
        }
        return `${a.name}: the request list is ${a.name === 'fold' ? 'folded away' : 'showing'}`
      }
      case 'tap':
        // a button by its name; failing that, the first thing with exactly that text (a tab, a radio)
        await page.getByRole('button', { name: new RegExp(a.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first().click({ timeout: 5000 })
          .catch(() => page.getByText(a.text, { exact: true }).first().click({ timeout: 10_000 }))
        await sleep(1500)
        return `tap: "${a.text}"`
      case 'resolved': {
        // the map bar's "Show resolved" (a view setting in the page: nothing is saved anywhere)
        await needQueue()
        const box = app.locator('.history-toggle input')
        await box.waitFor({ state: 'attached', timeout: 10_000 })
        if ((await box.isChecked()) !== a.on) {
          await app.locator('.history-toggle').click()
          await app.waitForFunction((on) => document.querySelector('.history-toggle input')?.checked === on, a.on, { timeout: 10_000 })
          await sleep(1200)
        }
        return `resolved: Show resolved ${a.on ? 'on' : 'off'}`
      }
      case 'details': {
        // a request's issue view: fold Jira's own "Summary" (the AI summary) and "Key details" sections with their
        // chevrons, so the title and the comments sit close together. Only how this browser shows the page: reads only
        const folded = []
        for (const [id, label] of [['JSM_AI_SUMMARY_PANEL_SERVICEDESK', 'Summary'], ['DESCRIPTION', 'Key details']]) {
          const t = page.locator(`[data-testid="issue.views.common.collapsible-section.${id}.toggle"]`).first()
          if (!(await t.count()) || (await t.getAttribute('aria-expanded')) !== 'true') continue
          await t.click({ timeout: 10_000 })
          await sleep(700)
          folded.push(label)
        }
        return `details: folded ${folded.length ? folded.join(' and ') : 'nothing (none open)'}`
      }
      case 'panel': {
        const close = app.locator('[data-testid="room-panel"] button.close')
        if (await close.count()) { await close.click(); await sleep(600) }
        return 'panel: room panel closed'
      }
      case 'goto':
        await page.goto(origin + a.path, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {})
        await sleep(3000)
        where = 'page'
        return `goto: ${a.path.split('?')[0]}`
      case 'shot':
        mkdirSync(dirname(a.file), { recursive: true })
        await page.screenshot({ path: a.file })
        return `shot: ${a.file}`
      case 'perf': {
        // idle frames, floor-switch stalls, orbit fps, click to settled: see e2e/perf.mjs. Reads only.
        await needQueue()
        const lines = []
        // PERF_ONLY=rested,settle: just those parts (a short hold of the environment lock)
        const out = await measure(page, app, { browser, only: process.env.PERF_ONLY ?? '', log: (l) => { lines.push(l); console.log(l) } })
        out.at = new Date().toISOString()
        out.page = page.url().replace(/\/\/[^/]+/, '//<site>')
        out.chrome = browser.version()
        mkdirSync(dirname(a.file), { recursive: true })
        writeFileSync(a.file, JSON.stringify(out, null, 2))
        return `perf: wrote ${a.file}`
      }
      case 'nav':
        await page.locator('body').click({ position: { x: 700, y: 95 } }).catch(() => {}) // focus the page, not the frame
        await page.keyboard.press('[')
        await sleep(2500)
        // where the key does nothing (the fresh site, brief 41), the sidebar's own button
        if (await page.getByRole('button', { name: 'Collapse sidebar' }).count()) { await page.getByRole('button', { name: 'Collapse sidebar' }).first().click().catch(() => {}); await page.mouse.move(700, 400); await sleep(1500) }
        return 'nav: pressed [ (Jira sidebar toggled)'
      case 'top': {
        const el = await app.frameElement()
        await el.evaluate((f) => { const y = f.getBoundingClientRect().top; let n = f.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n ?? document.scrollingElement).scrollBy(0, y - 48) })
        await sleep(800)
        return 'top: Office Map frame near the top of the page'
      }
      case 'wait':
        await sleep(a.ms)
        return `waited ${a.ms} ms`
    }
  }

  let code = 0
  for (const a of actions) {
    try {
      // a take: each action's first and last frame go into take.json's marks, for the camera and the report
      const mark = rec && !rec.done ? { act: a.raw, from: rec.i } : null
      const said = await run(a)
      if (mark && rec && !rec.done) rec.marks.push({ ...mark, to: rec.i })
      console.log(`ok   ${said}`)
      if (filming && !rec && a.name !== 'film') { const f = filming; filming = null; console.log(`ok   ${await f}`) }
    } catch (e) {
      console.error(`FAIL ${a.name}: ${e.message.split('\n')[0]}`)
      const failShot = resolve(process.env.TMPDIR ?? '/tmp', `drive-fail-${a.name}.png`)
      if (await page.screenshot({ path: failShot }).then(() => true, () => false)) console.error(`     page at the failure: ${failShot}`)
      code = 1
      break
    }
  }
  // a loop: runs on to its last frame after the last action
  if (rec) {
    try { const f = filming; filming = null; const said = await f; if (code === 0) console.log(`ok   ${said}`) } catch (e) { console.error(`FAIL loop: ${e.message.split('\n')[0]}`); code = 1 }
    rec = null
  }
  // agent:hold's request goes, by key, whatever stopped the chain
  if (held) {
    held.release()
    const r = await held.done
    if (r?.deleted) console.log(`ok   deleted the held request ${r.key}`)
    else {
      console.error(`FAIL agent:hold: ${held.key ?? 'the request'} was NOT deleted${r?.error ? ` (${r.error.message})` : ''}; delete it by key`)
      code = 1
    }
  }
  // put back what place: changed under --restore, last first, even after a failed action
  for (const [key, saved] of toRestore.reverse()) {
    try { console.log(`ok   ${await restoreLocation(await apiContext(), key, saved)}`) } catch (e) {
      console.error(`FAIL restore ${key}: ${e.message}`)
      code = 1
    }
  }
  // never leave this session's room note behind, whatever stopped the chain; --keep-note keeps it only on a clean run
  // (a demo site meant to show one, brief 34)
  if (note && flags.keepNote && code === 0) console.log(`ok   kept room note ${note.id} on ${note.room} (--keep-note); delete it from the room panel`)
  else if (note) {
    try {
      console.log(`ok   ${await run({ name: 'note', op: 'remove' })}`)
    } catch (e) {
      console.error(`FAIL note:remove: ${e.message.split('\n')[0]}. STILL THERE: room note ${note.id} on ${note.room}; delete it from the room panel`)
      code = 1
    }
  }
  // a chain that failed after office:setup saved puts the sample office back; a passing one says it's still there
  if (officeSaved && code !== 0) {
    try { console.log(`ok   ${await run({ name: 'office', op: 'reset' })}`) } catch (e) {
      console.error(`FAIL office:reset: ${e.message.split('\n')[0]}. STILL SAVED: the test office plan; run office:reset`)
    }
  } else if (officeSaved) console.log('note the test office is still the saved plan: run office:reset when you are done')
  await api?.dispose()
  await browser.close()
  process.exit(code)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
