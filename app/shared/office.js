// The office plan and the words people use for it, in plain JS for the backend (the Rovo actions in
// src/rovo.js). The page has the same rooms in static/office-map/src/data/office.ts; test/rovo.test.mjs
// checks the two lists match, so a room added on one side and not the other fails the tests.

export const FLOOR_NAMES = { 1: 'Level 1', 2: 'Level 2' }

const r = (id, floor, name, kind, x0, z0, x1, z1) => ({ id, floor, name, kind, x0, z0, x1, z1 })

export const ROOMS = [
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
]

export const roomById = (id) => ROOMS.find((room) => room.id === id)
export const roomName = (room) => `${FLOOR_NAMES[room.floor]} ${room.name}`

/** rooms on the other floor whose footprint overlaps this one: what is directly above or below */
export function stackedRooms(room) {
  return ROOMS.filter((o) => o.floor !== room.floor && o.x0 < room.x1 && o.x1 > room.x0 && o.z0 < room.z1 && o.z1 > room.z0)
}

/** the middle of a room, for a request raised by name with no exact spot */
export const roomCentre = (room) => ({ roomId: room.id, x: Math.round(((room.x0 + room.x1) / 2) * 100) / 100, z: Math.round(((room.z0 + room.z1) / 2) * 100) / 100 })

export const CATEGORY_LABEL = { hvac: 'Heating & cooling', plumbing: 'Plumbing', electrical: 'Electrical', cleaning: 'Cleaning', av: 'AV & screens', furniture: 'Furniture', other: 'Other' }
export const CATEGORY_NOUN = { hvac: 'heating & cooling', plumbing: 'plumbing', electrical: 'electrical', cleaning: 'cleaning', av: 'AV', furniture: 'furniture', other: 'other' }

export function floorOf(text) {
  const t = String(text ?? '')
  if (/^\s*2\s*$|\b(level|floor|l)\s*2\b|upstairs|second floor/i.test(t)) return 2
  if (/^\s*1\s*$|\b(level|floor|l)\s*1\b|downstairs|ground floor|first floor/i.test(t)) return 1
  return undefined
}

const ALIAS = {
  Bathrooms: ['bathroom', 'toilet', 'toilets', 'loo', 'restroom', 'washroom'],
  'Open office': ['open office', 'desks', 'pod'],
  'Breakout lounge': ['lounge', 'breakout'],
  'Quiet library': ['library', 'quiet room'],
  'Wellness room': ['wellness'],
  'Print & storage': ['print', 'printer', 'printers', 'storage'],
  'Copy & IT': ['copy', 'it room', 'server'],
  'Phone booths': ['phone booth', 'booth', 'booths'],
  Stairs: ['stairs', 'lift', 'elevator'],
}

/** Rooms a sentence or a room input names: an id, a name or an alias. Several when a name is on both floors and none is given. */
export function roomsIn(text) {
  const raw = String(text ?? '').trim()
  const byId = roomById(raw.toLowerCase())
  if (byId) return [byId]
  const floor = floorOf(raw)
  const t = raw.toLowerCase()
  // whole words only, so "upstairs" isn't the Stairs and "it" isn't the IT room
  const has = (w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')}($|[^a-z])`).test(t)
  let hits = ROOMS.filter((room) => has(room.name.toLowerCase()) || (ALIAS[room.name] ?? []).some(has))
  if (hits.some((room) => room.kind !== 'hall')) hits = hits.filter((room) => room.kind !== 'hall')
  const scoped = floor ? hits.filter((room) => room.floor === floor) : hits
  return scoped.length ? scoped : hits
}

const CATEGORY_WORDS = [
  ['hvac', /\b(cold|freez\w*|hot|warm|stuffy|aircon|air ?con\w*|a\/c|heating|heater|temperature|thermostat|hvac)\b/i],
  ['plumbing', /\b(leak\w*|drip\w*|toilets?|blocked|tap|water|drain\w*|flood\w*|sink|overflow\w*|plumb\w*)\b/i],
  ['electrical', /\b(light\w*|flicker\w*|power|socket|outlet|burnt|burning|smell\w*|badge|reader|fuse|electric\w*)\b/i],
  ['av', /\b(screen|hdmi|projector|tv|display|monitor|zoom|speaker|mic)\b/i],
  ['cleaning', /\b(dirty|bin|bins|stain\w*|clean\w*|spill\w*|mess\w*|rubbish|trash)\b/i],
  ['furniture', /\b(chair|desk|table|wobbl\w*|sofa|cupboard|drawer|furniture)\b/i],
]

/** The kind of problem in someone's words, or one of the category ids itself. Null when it can't tell. */
export function categoryOf(text) {
  const t = String(text ?? '').trim().toLowerCase()
  if (CATEGORY_LABEL[t]) return t
  for (const [c, re] of CATEGORY_WORDS) if (re.test(t)) return c
  return null
}
