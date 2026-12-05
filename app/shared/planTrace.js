// Brief 20: a floor-plan picture traced into rooms. Plain JS, shared by the backend (src/planTrace.js runs it
// against the vision model behind the owner's ai-proxy), the page's preview stand-in (a mock model) and the
// eval (e2e/plan-trace-eval.mjs), so all three run the same prompt, the same repair try and the same clean-up.
//
// The model gets a small job, as in PartySim's reader: name each room, guess its kind, box it on a 0-1000 grid
// over the picture, and say which rooms a door joins. traceRooms() turns that into Office Map rooms in metres
// on the footprint the admin typed, snapped to the builder's half-metre grid, with no overlaps, so the result
// passes checkPlan() and opens in the room builder as a draft. Nothing here saves anything.
import { LIMITS, ROOM_KINDS, overlaps, roomIdFor } from './plan.js'

export const TRACE_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct'
/** a 20-room answer is about 1,500 tokens; Workers AI stops at 256 unless told */
export const TRACE_MAX_TOKENS = 4096
/** the picture as sent: a data: URL under this many characters keeps the async event under Forge's 100 KB
 *  (102,400 B) queue payload limit, with room for the job's other fields. Over it, Forge drops the event. */
export const MAX_IMAGE_CHARS = 92_000

export const TRACE_PROMPT = `This picture should be an office floor plan: one floor of a building, drawn from above. Read its rooms into one JSON object. A person checks and fixes your answer by hand afterwards, so be roughly right about every room rather than exact about a few.

COORDINATES: a 0 to 1000 grid stretched over the whole picture. x: 0 is the left edge, 1000 the right edge. y: 0 is the top edge, 1000 the bottom edge.

ROOMS: one entry for every enclosed room or marked area inside the building: open office and desk areas, meeting rooms, offices, kitchen, bathrooms, reception, corridors, stairs and lifts, storage, phone booths.
- name: the room's name as printed, like "Meeting room 2" or "Kitchen". A space with no name gets a plain one by its use, like "Corridor". Two rooms never share a name.
- kind: the closest of open, meeting, kitchen, bath, reception, hall, booth, utility, lounge, wellness, library. hall is corridors, stairs and lifts; utility is storage, print, IT and plant rooms; booth is phone booths and focus pods; library is quiet rooms; a small private office is meeting.
- box: [left, top, right, bottom] on the grid, along the middle of the room's walls.
- Rooms that share a wall use the same number for it. Boxes do not overlap.
- Leave out the outline of the whole building, balconies, terraces, and anything outside the building.
- Several floors drawn side by side: read only the largest one.

DOORS:
- doors: pairs of room names joined by a door or an open doorway, like ["Corridor", "Meeting room 2"].
- front_door: the room the main entrance opens into, and the side of that room's box the door is on: "top", "bottom", "left" or "right". Use {"room": "", "side": ""} if you cannot see one.

is_floor_plan: false if the picture is not a floor plan; then say why in not_a_plan_reason and leave rooms empty.

Reply with only the JSON object and no other text, in this shape:
{"is_floor_plan": true, "not_a_plan_reason": "", "rooms": [{"name": "Kitchen", "kind": "kitchen", "box": [120, 80, 430, 390]}], "front_door": {"room": "Reception", "side": "bottom"}, "doors": [["Reception", "Corridor"]]}`

const str = { type: 'string' }
/** for guided JSON: flat, no anyOf, no null, no length limits (Workers AI's JSON mode is best-effort) */
export const TRACE_SCHEMA = {
  type: 'object',
  properties: {
    is_floor_plan: { type: 'boolean' },
    not_a_plan_reason: str,
    rooms: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: str, kind: str, box: { type: 'array', items: { type: 'integer' } } },
        required: ['name', 'kind', 'box'],
      },
    },
    front_door: { type: 'object', properties: { room: str, side: str }, required: ['room', 'side'] },
    doors: { type: 'array', items: { type: 'array', items: str } },
  },
  required: ['is_floor_plan', 'not_a_plan_reason', 'rooms', 'front_door', 'doors'],
}

export const repairAsk = (why) =>
  `That reply could not be used: ${why}. Send the whole answer again as one JSON object in the shape described, with every room, and nothing else: no words before or after it, no code fences.`

/** the chat messages for one picture (OpenAI-compatible: the image as a data: URL part) */
export const traceMessages = (dataUrl) => [
  {
    role: 'user',
    content: [
      { type: 'image_url', image_url: { url: dataUrl } },
      { type: 'text', text: TRACE_PROMPT },
    ],
  },
]

/* ---------------------------------------------------------------- reading the reply */

const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const numberOf = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN)

/** the JSON object in a reply: code fences, words around it and trailing commas are forgiven */
export function jsonIn(reply) {
  const unfenced = String(reply ?? '')
    .replace(/```(?:json)?/gi, '')
    .trim()
  const a = unfenced.indexOf('{')
  const b = unfenced.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('there was no JSON object in it')
  const body = unfenced.slice(a, b + 1)
  try {
    return JSON.parse(body)
  } catch {
    try {
      return JSON.parse(body.replace(/,\s*([}\]])/g, '$1'))
    } catch {
      throw new Error('the JSON did not parse (cut short, or a stray character)')
    }
  }
}

const SIDE_WORDS = { top: 'n', north: 'n', n: 'n', up: 'n', bottom: 's', south: 's', s: 's', down: 's', left: 'w', west: 'w', w: 'w', right: 'e', east: 'e', e: 'e' }

function boxOf(v) {
  const src = Array.isArray(v.box) ? v.box : Array.isArray(v.bbox) ? v.bbox : [v.x0, v.y0, v.x1, v.y1]
  if (src.length !== 4) return null
  const n = src.map(numberOf)
  if (!n.every(Number.isFinite)) return null
  const [a, b, c, d] = n
  return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]
}

/**
 * A model reply checked and coerced: { ok: true, read } or { ok: false, why } with a reason the model can act
 * on in the repair try. read = { isPlan, why, rooms: [{ name, kind, box }], front: { room, side } | null, doors }
 */
export function readReply(reply) {
  if (!String(reply ?? '').trim()) return { ok: false, why: 'it was empty' }
  let v
  try {
    v = jsonIn(reply)
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message : 'it did not parse' }
  }
  // some runtimes wrap the answer once more
  if (isRecord(v) && !Array.isArray(v.rooms)) v = Object.values(v).find((x) => isRecord(x) && Array.isArray(x.rooms)) ?? v
  if (!isRecord(v)) return { ok: false, why: 'it was not a JSON object' }
  if (!Array.isArray(v.rooms)) return { ok: false, why: 'it had no "rooms" list' }
  const rooms = []
  for (const r of v.rooms) {
    if (!isRecord(r)) continue
    const box = boxOf(r)
    if (!box) continue
    rooms.push({ name: text(r.name), kind: text(r.kind).toLowerCase(), box })
  }
  const isPlan = typeof v.is_floor_plan === 'boolean' ? v.is_floor_plan : rooms.length > 0
  if (isPlan && !rooms.length) return { ok: false, why: v.rooms.length ? 'no room had a "box" of four numbers' : 'it said this is a floor plan but listed no rooms' }
  const doors = []
  if (Array.isArray(v.doors))
    for (const d of v.doors) {
      const pair = Array.isArray(d) ? d.map(text) : isRecord(d) ? [text(d.from ?? d.a), text(d.to ?? d.b)] : []
      if (pair.length >= 2 && pair[0] && pair[1] && pair[0] !== pair[1]) doors.push([pair[0], pair[1]])
    }
  let front = null
  if (isRecord(v.front_door)) {
    const room = text(v.front_door.room)
    const side = SIDE_WORDS[text(v.front_door.side).toLowerCase()]
    if (room) front = { room, side: side ?? null }
  }
  return { ok: true, read: { isPlan, why: text(v.not_a_plan_reason), rooms, front, doors } }
}

/* ---------------------------------------------------------------- the model call, with one repair try */

/**
 * adapter.complete({ messages, guided, name }) -> { status, text, error }. status 200 is a reply; 401/403 is a
 * refused token; 429 busy; anything else a failure worth one more try. The adapter is the only part that
 * talks to a network (src/planTrace.js has the proxy one; mockAdapter below serves tests and the preview).
 * Returns { ok: true, read, tries } or { ok: false, status: 'unavailable'|'unreadable'|'failed', message, detail, tries }.
 */
export async function traceImage(adapter, image) {
  const ask = traceMessages(image.dataUrl)
  const replies = []
  let why = ''
  for (let tries = 1; tries <= 2; tries++) {
    const last = replies.at(-1)
    const messages = tries === 1 || !last ? ask : [...ask, { role: 'assistant', content: last.slice(0, 8000) }, { role: 'user', content: repairAsk(why) }]
    const r = await adapter.complete({ messages, guided: tries === 1, name: image.name ?? '' })
    if (r.status === 401 || r.status === 403) return { ok: false, status: 'unavailable', message: "The floor plan reader isn't available right now.", detail: `the proxy refused the token (${r.status})`, tries }
    if (r.status === 400 && /unknown model/i.test(r.error ?? '')) return { ok: false, status: 'unavailable', message: "The floor plan reader isn't available right now.", detail: 'the proxy does not allow the model', tries }
    if (r.status === 429) return { ok: false, status: 'failed', message: 'The floor plan reader is busy. Try again in a minute.', detail: 'rate limited', tries }
    if (r.status !== 200) {
      why = r.error === 'timeout' ? 'timeout' : `HTTP ${r.status}: ${String(r.error ?? '').slice(0, 120)}`
      continue
    }
    replies.push(r.text)
    const parsed = readReply(r.text)
    if (!parsed.ok) {
      why = parsed.why
      continue
    }
    if (!parsed.read.isPlan) return { ok: false, status: 'unreadable', message: parsed.read.why || "That doesn't look like a floor plan.", detail: 'not a floor plan', tries }
    return { ok: true, read: parsed.read, tries }
  }
  if (why === 'timeout') return { ok: false, status: 'failed', message: 'Tracing took too long. Try again, or a clearer picture.', detail: why, tries: 2 }
  return { ok: false, status: 'failed', message: "The rooms couldn't be traced from this picture. Try a clearer one, or draw the rooms by hand.", detail: why, tries: 2 }
}

/** A model that answers from a list of recorded replies, by picture name (or the default). For tests and the preview. */
export function mockAdapter(replies, fallback) {
  const calls = []
  return {
    calls,
    complete: async ({ messages, guided, name }) => {
      calls.push({ guided, name, turns: messages.length })
      const list = replies[name] ?? fallback
      if (!list) return { status: 200, text: '{"is_floor_plan": false, "not_a_plan_reason": "The preview has no tracing recorded for this picture.", "rooms": []}' }
      const r = Array.isArray(list) ? list[Math.min(calls.filter((c) => c.name === name).length - 1, list.length - 1)] : list
      return typeof r === 'string' ? { status: 200, text: r } : r
    },
  }
}

/* ---------------------------------------------------------------- into rooms in metres */

const OUTDOOR = /\b(balcon(y|ies)|terrace|patio|deck|garden|courtyard|car ?park|parking|roof)\b/i
const BUILDING = /\b(building|floor ?plan|level \d|whole|overall|footprint|outline)\b/i

/** a kind named here wins wherever it is in the name */
const FIRST = [
  ['bath', /\b(bath|wc|toilet|restroom|washroom|shower|lavatory|loo|amenities|accessible)/i],
  ['booth', /\b(phone|booth|pod|call room)/i],
  ['hall', /\b(stair|lift|elevator|corridor|hallway|passage|landing)/i],
]
/** otherwise the earliest match in the name */
const REST = [
  ['kitchen', /\b(kitchen|kitchenette|pantry|caf[eé]|canteen|tea ?point|break ?room)/i],
  ['reception', /\b(reception|lobby|entry|entrance|foyer|waiting)/i],
  ['lounge', /\b(lounge|breakout|break-out|social|sofa)/i],
  ['wellness', /\b(wellness|first aid|parent|mother|prayer|sick)/i],
  ['library', /\b(library|quiet|reading)/i],
  ['utility', /\b(storage|store|print|copy|it\b|server|comms|plant|mechanical|electrical|cleaner|janitor|utility|mail|riser|cupboard|closet)/i],
  ['open', /\b(open|desks?|workspace|work area|studio|hot ?desk|team)/i],
  ['meeting', /\b(meeting|conference|board|training|interview|huddle|office|room \d)/i],
  ['hall', /\bhall\b/i],
]

/** the builder's kind for a traced room: its name first, then what the model said, then its size */
export function kindFor(name, said, areaM2) {
  for (const [k, re] of FIRST) if (re.test(name)) return k
  let best = null
  let at = Infinity
  for (const [k, re] of REST) {
    const m = re.exec(name)
    if (m && m.index < at) {
      best = k
      at = m.index
    }
  }
  if (best) return best
  if (ROOM_KINDS.includes(said)) return said
  return areaM2 >= 40 ? 'open' : 'meeting'
}

const GRID = 0.5
const snap = (v) => Math.round(v / GRID) * GRID
const round = (v) => Math.round(v * 100) / 100
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const inside = (b, x, y) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1

/** trim a rectangle off another the way that loses least of it; null when nothing useful is left */
function trimOff(r, o) {
  const cuts = [
    { ...r, x0: o.x1 },
    { ...r, x1: o.x0 },
    { ...r, z0: o.z1 },
    { ...r, z1: o.z0 },
  ].filter((c) => c.x1 - c.x0 >= LIMITS.minRoom && c.z1 - c.z0 >= LIMITS.minRoom)
  if (!cuts.length) return null
  return cuts.reduce((a, b) => ((b.x1 - b.x0) * (b.z1 - b.z0) > (a.x1 - a.x0) * (a.z1 - a.z0) ? b : a))
}

/**
 * The model's read as Office Map rooms on one floor. opts: { floor, planW, planD?, width, height, taken? }
 * planW (metres) is the building's width as the admin typed it; planD likewise, or left out to follow the
 * drawing's proportions. width/height are the picture's pixels (only needed for the proportions and for a
 * reply in pixels). taken: room ids already used on the other floor.
 * Returns { planW, planD, rooms, openings, image: { x, z, w, d } (where the picture sits, metres), dropped: [names] }.
 */
export function traceRooms(read, opts) {
  const floor = opts.floor === 2 ? 2 : 1
  const width = opts.width > 0 ? opts.width : 1000
  const height = opts.height > 0 ? opts.height : 1000
  const dropped = []
  // the grid is 0-1000 per axis as asked; a reply in 0-1 fractions, or in pixels, is read as what it is
  const vals = read.rooms.flatMap((r) => r.box)
  const most = Math.max(...vals)
  const gx = most <= 1.001 ? 1000 : most > 1005 ? 1000 / width : 1
  const gy = most <= 1.001 ? 1000 : most > 1005 ? 1000 / height : 1
  let kept = read.rooms
    .map((r) => ({ name: r.name, kind: r.kind, x0: r.box[0] * gx, y0: r.box[1] * gy, x1: r.box[2] * gx, y1: r.box[3] * gy }))
    .map((r) => ({ ...r, x0: clamp(r.x0, 0, 1000), x1: clamp(r.x1, 0, 1000), y0: clamp(r.y0, 0, 1000), y1: clamp(r.y1, 0, 1000) }))
    .filter((r) => {
      const out = OUTDOOR.test(r.name)
      if (out) dropped.push(r.name)
      return !out && r.x1 - r.x0 > 8 && r.y1 - r.y0 > 8
    })
  // the same room twice (small models repeat themselves)
  kept = kept.filter((r, i) => !kept.slice(0, i).some((q) => q.name.toLowerCase() === r.name.toLowerCase() && Math.abs(q.x0 - r.x0) + Math.abs(q.y0 - r.y0) + Math.abs(q.x1 - r.x1) + Math.abs(q.y1 - r.y1) < 40))
  // a box around two or more other rooms is the building (or a wing), not a room
  kept = kept.filter((r) => {
    const holds = kept.filter((q) => q !== r && inside(r, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)).length
    const big = holds >= 2 || (BUILDING.test(r.name) && holds >= 1)
    if (big) dropped.push(r.name || 'the outline of the building')
    return !big
  })
  kept = kept.slice(0, 60)
  if (!kept.length) return { planW: opts.planW, planD: opts.planD ?? opts.planW, rooms: [], openings: [], image: { x: 0, z: 0, w: opts.planW, d: opts.planD ?? opts.planW }, dropped }

  // the building is what the rooms cover; it maps onto the footprint the admin typed
  const bx0 = Math.min(...kept.map((r) => r.x0))
  const bx1 = Math.max(...kept.map((r) => r.x1))
  const by0 = Math.min(...kept.map((r) => r.y0))
  const by1 = Math.max(...kept.map((r) => r.y1))
  const planW = clamp(snap(opts.planW), LIMITS.minSide, LIMITS.maxSide)
  const drawnD = (planW * ((by1 - by0) * height)) / ((bx1 - bx0) * width)
  const planD = clamp(snap(opts.planD > 0 ? opts.planD : drawnD), LIMITS.minSide, LIMITS.maxSide)
  const kx = planW / (bx1 - bx0)
  const kz = planD / (by1 - by0)
  const mx = (x) => clamp(snap((x - bx0) * kx), 0, planW)
  const mz = (y) => clamp(snap((y - by0) * kz), 0, planD)

  // smallest first: small rooms (bathrooms, booths) are drawn most carefully; big ones give way to them
  const cand = kept
    .map((r) => ({ name: r.name, said: r.kind, x0: mx(r.x0), z0: mz(r.y0), x1: mx(r.x1), z1: mz(r.y1) }))
    .sort((a, b) => (a.x1 - a.x0) * (a.z1 - a.z0) - (b.x1 - b.x0) * (b.z1 - b.z0))
  const placed = []
  for (const c of cand) {
    let r = { ...c, floor }
    if (r.x1 - r.x0 < LIMITS.minRoom || r.z1 - r.z0 < LIMITS.minRoom) {
      dropped.push(c.name || 'a very small room')
      continue
    }
    for (let i = 0; i < 12 && r; i++) {
      const clash = placed.find((p) => overlaps(p, r))
      if (!clash) break
      const t = trimOff(r, clash)
      r = t ? { ...r, ...t } : null
    }
    if (!r || placed.some((p) => overlaps(p, r))) {
      dropped.push(c.name || 'a room that overlapped others')
      continue
    }
    placed.push(r)
  }

  // names: as printed, unique on the floor; ids from the names, as the builder makes them
  const used = new Set()
  const ids = new Set(opts.taken ?? [])
  const rooms = placed
    .sort((a, b) => a.z0 - b.z0 || a.x0 - b.x0)
    .map((r, i) => {
      let name = (r.name || `Room ${i + 1}`).replace(/\s+/g, ' ').slice(0, LIMITS.name)
      for (let n = 2; used.has(name.toLowerCase()); n++) name = `${(r.name || 'Room').slice(0, LIMITS.name - 3)} ${n}`
      used.add(name.toLowerCase())
      const id = roomIdFor(name, floor, ids)
      ids.add(id)
      const area = (r.x1 - r.x0) * (r.z1 - r.z0)
      return { id, floor, name, kind: kindFor(name, r.said, area), x0: round(r.x0), z0: round(r.z0), x1: round(r.x1), z1: round(r.z1), said: r.name }
    })

  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const find = (name) => {
    const n = norm(name)
    if (!n) return undefined
    return rooms.find((r) => norm(r.said || r.name) === n) ?? rooms.find((r) => norm(r.name) === n) ?? rooms.find((r) => norm(r.name).startsWith(n) || n.startsWith(norm(r.name)))
  }

  const openings = []
  const seen = new Set()
  const door = (axis, x, z, w) => openings.push({ floor, axis, x: round(x), z: round(z), width: round(clamp(w, LIMITS.minDoor, 1.2)) })
  // a door between two named rooms sits in the middle of the wall they share, if they share one
  for (const [an, bn] of read.doors) {
    const a = find(an)
    const b = find(bn)
    if (!a || !b || a === b) continue
    const key = [a.id, b.id].sort().join('|')
    if (seen.has(key)) continue
    seen.add(key)
    const lox = Math.max(a.x0, b.x0)
    const hix = Math.min(a.x1, b.x1)
    const loz = Math.max(a.z0, b.z0)
    const hiz = Math.min(a.z1, b.z1)
    const shared = [
      hix - lox >= 0.8 && Math.abs(a.z0 - b.z1) < 0.01 && { axis: 'x', at: (lox + hix) / 2, c: a.z0, len: hix - lox },
      hix - lox >= 0.8 && Math.abs(a.z1 - b.z0) < 0.01 && { axis: 'x', at: (lox + hix) / 2, c: a.z1, len: hix - lox },
      hiz - loz >= 0.8 && Math.abs(a.x0 - b.x1) < 0.01 && { axis: 'z', at: (loz + hiz) / 2, c: a.x0, len: hiz - loz },
      hiz - loz >= 0.8 && Math.abs(a.x1 - b.x0) < 0.01 && { axis: 'z', at: (loz + hiz) / 2, c: a.x1, len: hiz - loz },
    ].find(Boolean)
    if (!shared) continue
    const at = Math.round(shared.at * 10) / 10
    const w = Math.min(1, shared.len - 0.2)
    if (shared.axis === 'x') door('x', at, shared.c, w)
    else door('z', shared.c, at, w)
  }
  // the front door: on the side the model named, else the room's side nearest the outside
  const f = read.front && find(read.front.room)
  if (f) {
    const gaps = { n: f.z0, s: planD - f.z1, w: f.x0, e: planW - f.x1 }
    const side = read.front.side ?? Object.entries(gaps).sort((p, q) => p[1] - q[1])[0][0]
    const horiz = side === 'n' || side === 's'
    const len = horiz ? f.x1 - f.x0 : f.z1 - f.z0
    if (len >= 0.8) {
      const w = Math.min(1.2, len - 0.2)
      if (horiz) door('x', Math.round(((f.x0 + f.x1) / 2) * 10) / 10, side === 'n' ? f.z0 : f.z1, w)
      else door('z', side === 'w' ? f.x0 : f.x1, Math.round(((f.z0 + f.z1) / 2) * 10) / 10, w)
    }
  }

  // where the whole picture sits on the footprint, so the builder can show it faintly under the grid
  const image = { x: round(-bx0 * kx), z: round(-by0 * kz), w: round(1000 * kx), d: round(1000 * kz) }
  return { planW, planD, rooms: rooms.map(({ said: _s, ...r }) => r), openings, image, dropped }
}
