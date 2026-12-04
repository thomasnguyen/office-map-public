// The office plan: the building, its floors, its rooms and the doors between them. Plain JS, shared by
// the page (static/office-map/src/data/office.ts, the room builder) and the backend (src/officePlan.js,
// the Rovo actions through shared/office.js), so both check a plan the same way. Types: plan.d.ts.
//
// A company's own plan is saved in Forge KVS under PLAN_KEY. With none saved, everything shows SAMPLE_PLAN,
// the invented two-floor office the demo runs on. Plan metres: x to the right, z down the page (front).

export const PLAN_KEY = 'office:plan'

export const ROOM_KINDS = ['open', 'meeting', 'kitchen', 'bath', 'reception', 'hall', 'booth', 'utility', 'lounge', 'wellness', 'library']
const KIND_SET = new Set(ROOM_KINDS)
/** what the builder calls each kind (the kind sets the floor tint and the furniture) */
export const KIND_LABEL = {
  open: 'Open office',
  meeting: 'Meeting room',
  kitchen: 'Kitchen',
  bath: 'Bathrooms',
  reception: 'Reception',
  hall: 'Stairs or hallway',
  booth: 'Phone booths',
  utility: 'Storage, print or IT',
  lounge: 'Lounge',
  wellness: 'Wellness room',
  library: 'Quiet room',
}

export const LIMITS = {
  /** footprint, metres */
  minSide: 6,
  maxSide: 80,
  /** a room's shortest side, metres */
  minRoom: 1,
  maxRooms: 120,
  maxOpenings: 300,
  minDoor: 0.6,
  maxDoor: 4,
  name: 40,
  building: 60,
  floorName: 30,
}

/**
 * Room ids look like "l1-kitchen" or "l2-meeting-room-2": the floor, then lowercase letters, digits and
 * single hyphens. They go into JQL (officeMapRoom = "…") and KVS keys (notes:<roomId>), so nothing else.
 */
export const ROOM_ID = /^(?=.{4,40}$)l[12]-[a-z0-9]+(?:-[a-z0-9]+)*$/

const r = (id, floor, name, kind, x0, z0, x1, z1) => ({ id, floor, name, kind, x0, z0, x1, z1 })
const o = (floor, axis, x, z, width) => ({ floor, axis, x, z, width })

/** The invented office every new site starts on: two floors on the same 20 m x 12 m footprint. */
export const SAMPLE_PLAN = Object.freeze({
  building: 'Harbourside HQ',
  planW: 20,
  planD: 12,
  floors: [
    { id: 1, name: 'Level 1' },
    { id: 2, name: 'Level 2' },
  ],
  rooms: [
    r('l1-kitchen', 1, 'Kitchen', 'kitchen', 0, 0, 6, 5),
    r('l1-hall', 1, 'Stairs', 'hall', 0, 5, 6, 8),
    r('l1-reception', 1, 'Reception', 'reception', 0, 8, 6, 12),
    r('l1-open', 1, 'Open office', 'open', 6, 0, 15, 8),
    r('l1-harbour', 1, 'Harbour', 'meeting', 15, 0, 20, 4),
    r('l1-summit', 1, 'Summit', 'meeting', 15, 4, 20, 8),
    r('l1-booths', 1, 'Phone booths', 'booth', 6, 8, 10, 12),
    r('l1-bath', 1, 'Bathrooms', 'bath', 10, 8, 13.5, 12),
    r('l1-it', 1, 'Copy & IT', 'utility', 13.5, 8, 20, 12),

    r('l2-lounge', 2, 'Breakout lounge', 'lounge', 0, 0, 6, 5),
    r('l2-hall', 2, 'Stairs', 'hall', 0, 5, 6, 8),
    r('l2-library', 2, 'Quiet library', 'library', 0, 8, 6, 12),
    r('l2-open', 2, 'Open office', 'open', 6, 0, 15, 8),
    r('l2-board', 2, 'Boardroom', 'meeting', 15, 0, 20, 8),
    r('l2-print', 2, 'Print & storage', 'utility', 6, 8, 10, 12),
    r('l2-bath', 2, 'Bathrooms', 'bath', 10, 8, 13.5, 12),
    r('l2-wellness', 2, 'Wellness room', 'wellness', 13.5, 8, 20, 12),
  ],
  openings: [
    o(1, 'x', 3, 12, 1.8), // front door
    o(1, 'x', 3, 5, 1.6),
    o(1, 'x', 3, 8, 1.6),
    o(1, 'z', 6, 6.5, 1.6),
    o(1, 'z', 15, 2, 1.0),
    o(1, 'z', 15, 6, 1.0),
    o(1, 'x', 8, 8, 1.0),
    o(1, 'x', 11.7, 8, 1.0),
    o(1, 'x', 14.3, 8, 0.9),

    o(2, 'x', 3, 5, 1.6),
    o(2, 'x', 3, 8, 1.6),
    o(2, 'z', 6, 6.5, 1.6),
    o(2, 'z', 15, 4, 1.2),
    o(2, 'x', 8, 8, 1.0),
    o(2, 'x', 11.7, 8, 1.0),
    o(2, 'x', 14.3, 8, 0.9),
  ],
})

/** a fresh, editable copy of a plan */
export const copyPlan = (plan) => JSON.parse(JSON.stringify(plan))

const EPS = 1e-6
const cm = (n) => Math.round(n * 100) / 100
const text = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '').slice(0, max)
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN)

/** Two rooms on one floor overlap (touching along a wall is fine). */
export const overlaps = (a, b) => a.floor === b.floor && a.x0 < b.x1 - EPS && a.x1 > b.x0 + EPS && a.z0 < b.z1 - EPS && a.z1 > b.z0 + EPS

/** A room id made from a room's name: "Meeting room 2" on Level 1 -> "l1-meeting-room-2", kept unique. */
export function roomIdFor(name, floor, taken) {
  const slug =
    String(name ?? '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28)
      .replace(/-+$/, '') || 'room'
  const base = `l${floor}-${slug}`
  const used = taken instanceof Set ? taken : new Set(taken ?? [])
  if (!used.has(base)) return base
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`
}

/** Every room edge an opening could sit on: axis 'x' is a wall along x (constant z). */
export function onSomeWall(rooms, op) {
  return rooms.some((room) => {
    if (room.floor !== op.floor) return false
    if (op.axis === 'x') return (Math.abs(op.z - room.z0) < 1e-3 || Math.abs(op.z - room.z1) < 1e-3) && op.x > room.x0 && op.x < room.x1
    return (Math.abs(op.x - room.x0) < 1e-3 || Math.abs(op.x - room.x1) < 1e-3) && op.z > room.z0 && op.z < room.z1
  })
}

/**
 * Check a plan someone sent (the builder's save, a KVS read, a traced floor plan): returns
 * { plan } with names trimmed and numbers rounded to centimetres, or { error } in words a facilities
 * admin can act on. Never throws.
 */
export function checkPlan(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'There is no plan to save.' }
  const building = text(raw.building, LIMITS.building)
  if (!building) return { error: 'Give the building a name.' }
  const planW = cm(num(raw.planW))
  const planD = cm(num(raw.planD))
  if (!(planW >= LIMITS.minSide && planW <= LIMITS.maxSide && planD >= LIMITS.minSide && planD <= LIMITS.maxSide)) {
    return { error: `The footprint has to be between ${LIMITS.minSide} and ${LIMITS.maxSide} metres each way.` }
  }
  if (!Array.isArray(raw.floors) || raw.floors.length < 1 || raw.floors.length > 2) return { error: 'A plan has one or two floors.' }
  const floors = []
  for (const [i, f] of raw.floors.entries()) {
    if (!f || f.id !== i + 1) return { error: 'Floors are numbered 1, then 2.' }
    const name = text(f.name, LIMITS.floorName)
    if (!name) return { error: `Give floor ${i + 1} a name.` }
    floors.push({ id: f.id, name })
  }
  const floorIds = new Set(floors.map((f) => f.id))

  if (!Array.isArray(raw.rooms) || raw.rooms.length === 0) return { error: 'Draw at least one room.' }
  if (raw.rooms.length > LIMITS.maxRooms) return { error: `A plan can have up to ${LIMITS.maxRooms} rooms.` }
  const rooms = []
  const ids = new Set()
  for (const x of raw.rooms) {
    if (!x || typeof x !== 'object') return { error: 'A room in the plan is broken.' }
    const name = text(x.name, LIMITS.name)
    const label = name || 'A room'
    if (!floorIds.has(x.floor)) return { error: `${label} is on a floor the plan doesn't have.` }
    if (typeof x.id !== 'string' || !ROOM_ID.test(x.id) || !x.id.startsWith(`l${x.floor}-`)) return { error: `${label} has a room id Office Map can't use.` }
    if (ids.has(x.id)) return { error: `Two rooms share the id ${x.id}.` }
    if (!name) return { error: 'Every room needs a name.' }
    if (!KIND_SET.has(x.kind)) return { error: `Pick what kind of room ${name} is.` }
    const [x0, z0, x1, z1] = [x.x0, x.z0, x.x1, x.z1].map((v) => cm(num(v)))
    if (![x0, z0, x1, z1].every(Number.isFinite)) return { error: `${name} has no size.` }
    if (x0 < 0 || z0 < 0 || x1 > planW + EPS || z1 > planD + EPS) return { error: `${name} reaches outside the footprint.` }
    if (x1 - x0 < LIMITS.minRoom - EPS || z1 - z0 < LIMITS.minRoom - EPS) return { error: `${name} is smaller than ${LIMITS.minRoom} m across.` }
    const room = { id: x.id, floor: x.floor, name, kind: x.kind, x0, z0, x1, z1 }
    const clash = rooms.find((other) => overlaps(other, room))
    if (clash) return { error: `${name} overlaps ${clash.name}.` }
    ids.add(x.id)
    rooms.push(room)
  }

  const rawOps = Array.isArray(raw.openings) ? raw.openings : []
  if (rawOps.length > LIMITS.maxOpenings) return { error: `A plan can have up to ${LIMITS.maxOpenings} doors.` }
  const openings = []
  for (const x of rawOps) {
    if (!x || !floorIds.has(x.floor) || (x.axis !== 'x' && x.axis !== 'z')) return { error: 'A door in the plan is broken.' }
    const op = { floor: x.floor, axis: x.axis, x: cm(num(x.x)), z: cm(num(x.z)), width: cm(num(x.width)) }
    if (!Number.isFinite(op.x) || !Number.isFinite(op.z) || !(op.width >= LIMITS.minDoor && op.width <= LIMITS.maxDoor)) return { error: 'A door in the plan is broken.' }
    // a door left behind by a deleted or moved room has no wall to sit in: drop it quietly
    if (onSomeWall(rooms, op)) openings.push(op)
  }
  return { plan: { building, planW, planD, floors, rooms, openings } }
}
