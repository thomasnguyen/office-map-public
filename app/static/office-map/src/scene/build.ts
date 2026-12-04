// Plan data to a building. Walls come from room edges (each room owns the inner half of a shared wall, so two
// neighbours make one full wall); openings cut gaps and get a door leaf with its swing drawn on the floor, the way
// a plan shows it. An edge with nothing on the other side is an outside wall: thicker, and glazed between piers.
// A meeting room's wall onto shared space is a glass front. Everything is by rule from the rooms and their kinds,
// so any office drawn in the same data gets the same care.
import { OPENINGS, ROOMS, WALL_H, type FloorId, type Room, type RoomKind } from '../data/office'
import { box, type Part } from './parts'

/** outside walls and the partitions between rooms, in metres */
const T_EXT = 0.19
const T_INT = 0.1

export const WALL = '#ffffff'
export const CAP = '#8a97ab'
const GLASS = '#a9c6d6'
const FRAME = '#c3cad5'
const SILL_BOARD = '#f4f5f6'
const DOOR = '#e4d5bd'

/** rooms whose outside walls stay solid: nobody glazes a bathroom or a comms room down to the sill */
const SOLID_OUTSIDE = new Set<RoomKind>(['bath', 'utility'])
/** a meeting room is glazed where it faces shared space */
const GLAZED = new Set<RoomKind>(['meeting'])
const SHARED = new Set<RoomKind>(['open', 'hall', 'reception', 'lounge'])
/** a door swings into the more private of the two rooms it joins */
const PRIVACY: RoomKind[] = ['bath', 'meeting', 'utility', 'wellness', 'booth', 'library', 'kitchen', 'lounge', 'reception', 'hall', 'open']

export interface Arc {
  /** hinge, plan metres */
  x: number
  z: number
  r: number
  /** unit vectors: along the closed leaf, and into the room it opens to */
  ax: number
  az: number
  bx: number
  bz: number
}

/** the four sides of a room, as edgesOf lists them */
export type Side = 'n' | 's' | 'w' | 'e'
export const SIDES: Side[] = ['n', 's', 'w', 'e']

/** the part of one side's wall above the sill: what opens up when it stands between the camera and the room */
export interface Upper {
  walls: Part[]
  trim: Part[]
  glass: Part[]
  /** an outside wall (nothing on the other side) */
  outside: boolean
}

export interface Shell {
  /** every wall up to sill height, painted: this much always stands */
  walls: Part[]
  /** the cut line on top of every wall: the plan, drawn on the model. It stays even where the wall under it opens up */
  caps: Part[]
  /** sills, door leaves, mats, the rail under a glass front */
  trim: Part[]
  /** glass that is not part of a wall: door leaves */
  glass: Part[]
  upper: Record<Side, Upper>
  arcs: Arc[]
}

/** up to here a wall always stands; above it, a wall facing the camera opens up */
export const SILL = 0.42

const EPS = 1e-3
const near = (a: number, b: number) => Math.abs(a - b) < EPS

interface Edge {
  side: Side
  axis: 'x' | 'z'
  /** the line the edge lies on, and its run along the other axis */
  c: number
  a: number
  b: number
  /** +1 when the room is on the high side of the line */
  inward: 1 | -1
}

function edgesOf(room: Room): Edge[] {
  return [
    { side: 'n', axis: 'x', c: room.z0, a: room.x0, b: room.x1, inward: 1 },
    { side: 's', axis: 'x', c: room.z1, a: room.x0, b: room.x1, inward: -1 },
    { side: 'w', axis: 'z', c: room.x0, a: room.z0, b: room.z1, inward: 1 },
    { side: 'e', axis: 'z', c: room.x1, a: room.z0, b: room.z1, inward: -1 },
  ]
}

/** the rooms on the other side of an edge, with the stretch of it each one covers */
function across(room: Room, e: Edge): { room: Room; a: number; b: number }[] {
  const out: { room: Room; a: number; b: number }[] = []
  for (const n of ROOMS) {
    if (n === room || n.floor !== room.floor) continue
    const touches = e.axis === 'x' ? near(e.inward === 1 ? n.z1 : n.z0, e.c) : near(e.inward === 1 ? n.x1 : n.x0, e.c)
    if (!touches) continue
    const a = Math.max(e.a, e.axis === 'x' ? n.x0 : n.z0)
    const b = Math.min(e.b, e.axis === 'x' ? n.x1 : n.z1)
    if (b - a > EPS) out.push({ room: n, a, b })
  }
  return out
}

/** a box lying along an edge: `along` is its run, `off` how far its centre sits from the line (into the room is +) */
function run(e: Edge, s0: number, s1: number, off: number, th: number, y: number, h: number, c: string, f: Part['f'], r = 0): Part {
  const mid = (s0 + s1) / 2
  const at = e.c + e.inward * off
  return e.axis === 'x' ? box(mid, at, y, s1 - s0, h, th, c, f, { r }) : box(at, mid, y, th, h, s1 - s0, c, f, { r })
}

/** how much of a wall's top the drawn line takes: the rest is a white rim either side that catches the light */
const LINE = 0.5
/** the rim of an outside wall: where a line stops short of a corner, so two walls' lines meet and do not cross */
const RIM = (T_EXT * (1 - LINE)) / 2

/**
 * The cut line on top of a wall. An outside wall carries it down its middle; a partition is two half walls, one
 * from each room, and each draws its half of the line against the shared edge, so together they make one.
 */
function line(out: Shell, e: Edge, s0: number, s1: number, th: number, trim: [number, number]) {
  const a = s0 + trim[0]
  const b = s1 - trim[1]
  if (b - a < 0.02) return
  if (th === T_EXT) out.caps.push(run(e, a, b, th / 2, th * LINE, WALL_H, 0.028, CAP, 'matte'))
  else out.caps.push(run(e, a, b, (th * LINE) / 2, th * LINE, WALL_H, 0.028, CAP, 'matte'))
}

function solid(out: Shell, e: Edge, s0: number, s1: number, th: number, trim: [number, number]) {
  out.walls.push(run(e, s0, s1, th / 2, th, 0, SILL, WALL, 'paint'))
  out.upper[e.side].walls.push(run(e, s0, s1, th / 2, th, SILL, WALL_H - SILL, WALL, 'paint'))
  line(out, e, s0, s1, th, trim)
}

/** an outside wall with daylight: a sill wall, piers, and panes between them */
function windowed(out: Shell, e: Edge, s0: number, s1: number, trim: [number, number]) {
  const len = s1 - s0
  const PIER = 0.28
  const HEAD = 0.09
  if (len < PIER * 2 + 0.7) return solid(out, e, s0, s1, T_EXT, trim)
  const up = out.upper[e.side]
  const bays = Math.max(1, Math.round((len - PIER) / 1.9))
  const bay = (len - PIER) / bays
  out.walls.push(run(e, s0, s1, T_EXT / 2, T_EXT, 0, SILL, WALL, 'paint'))
  // the head of each window carries the wall across the opening, so the wall keeps one top edge and one line
  line(out, e, s0, s1, T_EXT, trim)
  for (let i = 0; i <= bays; i++) {
    const p0 = s0 + i * bay
    up.walls.push(run(e, p0, p0 + PIER, T_EXT / 2, T_EXT, SILL, WALL_H - SILL, WALL, 'paint'))
    if (i === bays) break
    const w0 = p0 + PIER
    const w1 = p0 + bay
    // the pane sits a little outside the wall's middle, with a sill board under it
    up.glass.push(run(e, w0, w1, T_EXT * 0.42, 0.02, SILL, WALL_H - SILL - HEAD, GLASS, 'glass'))
    out.trim.push(run(e, w0, w1, T_EXT / 2, T_EXT + 0.03, SILL, 0.02, SILL_BOARD, 'matte'))
    up.walls.push(run(e, w0, w1, T_EXT / 2, T_EXT, WALL_H - HEAD, HEAD, WALL, 'paint'))
    // a slim mullion halves a wide pane
    if (w1 - w0 > 1.25) up.trim.push(run(e, (w0 + w1) / 2 - 0.012, (w0 + w1) / 2 + 0.012, T_EXT * 0.42, 0.034, SILL, WALL_H - SILL - HEAD, FRAME, 'metal'))
  }
}

/** a glass front: a low rail, full-height panes on the wall line, slim posts */
function glazed(out: Shell, e: Edge, s0: number, s1: number) {
  const len = s1 - s0
  const POST = 0.03
  const up = out.upper[e.side]
  out.trim.push(run(e, s0, s1, 0, T_INT * 0.7, 0, 0.06, FRAME, 'metal'))
  up.glass.push(run(e, s0, s1, 0, 0.02, 0.06, WALL_H - 0.06, GLASS, 'glass'))
  out.caps.push(run(e, s0, s1, 0, 0.034, WALL_H, 0.02, CAP, 'matte'))
  const n = Math.max(1, Math.round(len / 1.3))
  for (let i = 0; i <= n; i++) {
    const p = s0 + (len * i) / n
    const p0 = Math.min(Math.max(p - POST / 2, s0), s1 - POST)
    up.trim.push(run(e, p0, p0 + POST, 0, 0.045, 0.06, WALL_H - 0.04, FRAME, 'metal'))
  }
}

/** everything standing on a room's edges */
export function buildShell(room: Room): Shell {
  const edges = edgesOf(room)
  // which of the room's four sides are outside walls (north, south, west, east, as edgesOf lists them)
  const [extN, extS, extW, extE] = edges.map((e) => across(room, e).length === 0)
  const side = (outside: boolean): Upper => ({ walls: [], trim: [], glass: [], outside })
  const out: Shell = { walls: [], caps: [], trim: [], glass: [], arcs: [], upper: { n: side(extN), s: side(extS), w: side(extW), e: side(extE) } }
  const ops = OPENINGS.filter((o) => o.floor === room.floor)
  for (const e of edges) {
    const others = across(room, e)
    /** a wall's line stops a rim short of a corner where the wall it meets is an outside wall */
    const trim = (p0: number, p1: number): [number, number] => [near(p0, e.a) && (e.axis === 'x' ? extW : extN) ? RIM : 0, near(p1, e.b) && (e.axis === 'x' ? extE : extS) ? RIM : 0]
    const gaps = ops
      .filter((o) => o.axis === e.axis && near(e.axis === 'x' ? o.z : o.x, e.c))
      .map((o) => {
        const at = e.axis === 'x' ? o.x : o.z
        return [at - o.width / 2, at + o.width / 2] as const
      })
      .filter(([g0, g1]) => g1 > e.a && g0 < e.b)
      .sort((p, q) => p[0] - q[0])
    let cursor = e.a
    const segs: [number, number][] = []
    for (const [g0, g1] of gaps) {
      if (g0 > cursor) segs.push([cursor, g0])
      cursor = Math.max(cursor, g1)
    }
    if (cursor < e.b) segs.push([cursor, e.b])
    for (const [s0, s1] of segs) {
      // cut the stretch wherever what is on the other side changes
      const cuts = [s0, s1, ...others.flatMap((n) => [n.a, n.b]).filter((v) => v > s0 + EPS && v < s1 - EPS)].sort((p, q) => p - q)
      for (let i = 0; i + 1 < cuts.length; i++) {
        const p0 = cuts[i]
        const p1 = cuts[i + 1]
        if (p1 - p0 < 0.05) continue
        const mid = (p0 + p1) / 2
        const other = others.find((n) => mid > n.a && mid < n.b)?.room
        if (!other) {
          if (SOLID_OUTSIDE.has(room.kind)) solid(out, e, p0, p1, T_EXT, trim(p0, p1))
          else windowed(out, e, p0, p1, trim(p0, p1))
        } else if (GLAZED.has(room.kind) && SHARED.has(other.kind)) glazed(out, e, p0, p1)
        else if (GLAZED.has(other.kind) && SHARED.has(room.kind)) continue // the meeting room draws the glass for both
        else solid(out, e, p0, p1, T_INT / 2, trim(p0, p1))
      }
    }
  }
  doors(out, room)
  return out
}

function doors(out: Shell, room: Room) {
  for (const o of OPENINGS) {
    if (o.floor !== room.floor) continue
    // the rooms this opening joins
    const joined = ROOMS.filter((r) => {
      if (r.floor !== o.floor) return false
      if (o.axis === 'x') return (near(r.z0, o.z) || near(r.z1, o.z)) && o.x > r.x0 && o.x < r.x1
      return (near(r.x0, o.x) || near(r.x1, o.x)) && o.z > r.z0 && o.z < r.z1
    })
    if (!joined.includes(room)) continue
    const owner = [...joined].sort((p, q) => PRIVACY.indexOf(p.kind) - PRIVACY.indexOf(q.kind))[0]
    if (owner !== room) continue
    const outside = joined.length === 1
    // into the room: which side of the wall line the owner is on
    const side = o.axis === 'x' ? (near(room.z0, o.z) ? 1 : -1) : near(room.x0, o.x) ? 1 : -1
    const glassy = joined.some((r) => GLAZED.has(r.kind)) && joined.some((r) => SHARED.has(r.kind))
    if (outside) {
      // the way in: a mat inside the door, and a pair of glass leaves standing open
      const mx = o.axis === 'x' ? o.x : o.x + side * 0.75
      const mz = o.axis === 'x' ? o.z + side * 0.75 : o.z
      out.trim.push(box(mx, mz, 0.012, o.axis === 'x' ? o.width - 0.2 : 0.9, 0.016, o.axis === 'x' ? 0.9 : o.width - 0.2, '#aab4c3', 'fabric', { r: 0.008 }))
    }
    // a wide gap between rooms is an open passage: no leaf
    if (!outside && o.width > 1.3) continue
    const leaves = outside && o.width >= 1.4 ? 2 : 1
    const L = o.width / leaves - 0.03
    for (let k = 0; k < leaves; k++) {
      // hinge at one jamb (the second leaf of a pair hangs from the other), swung 78 degrees; the way in opens outwards
      const end = k === 0 ? -1 : 1
      const hx = o.axis === 'x' ? o.x + (end * o.width) / 2 : o.x
      const hz = o.axis === 'x' ? o.z : o.z + (end * o.width) / 2
      const ax = o.axis === 'x' ? -end : 0
      const az = o.axis === 'x' ? 0 : -end
      const into = outside ? -side : side
      const bx = o.axis === 'x' ? 0 : into
      const bz = o.axis === 'x' ? into : 0
      const t = (78 * Math.PI) / 180
      const ux = ax * Math.cos(t) + bx * Math.sin(t)
      const uz = az * Math.cos(t) + bz * Math.sin(t)
      const leaf = box(hx + (ux * L) / 2, hz + (uz * L) / 2, 0.02, L, WALL_H - 0.06, glassy || outside ? 0.026 : 0.045, glassy || outside ? GLASS : DOOR, glassy || outside ? 'glass' : 'wood', { rot: Math.atan2(-uz, ux), r: 0.006 })
      if (glassy || outside) {
        out.glass.push(leaf)
        // a glass leaf gets a slim rail along its foot and a pull, or it disappears
        out.trim.push(box(hx + (ux * L) / 2, hz + (uz * L) / 2, 0.02, L, 0.06, 0.034, FRAME, 'metal', { rot: Math.atan2(-uz, ux) }))
        out.trim.push(box(hx + ux * L * 0.86, hz + uz * L * 0.86, 0.62, 0.03, 0.3, 0.06, FRAME, 'metal', { rot: Math.atan2(-uz, ux) }))
      } else out.trim.push(leaf)
      out.arcs.push({ x: hx, z: hz, r: L, ax, az, bx, bz })
    }
  }
}

/** every room of one floor */
export const floorRooms = (floor: FloorId) => ROOMS.filter((r) => r.floor === floor)

// Floors are calm, cool and close to one another in tone, and a clear step darker than the white walls and the
// furniture standing on them: the model's depth comes from its materials first and from shadow second. Wood floors are whitewashed: the grain shows, the colour does not. So a warm
// floor only ever means one thing: the room has open requests (the stain FloorModel lays over it).
export const FLOOR_COLOR: Record<RoomKind, string> = {
  open: '#c4c7cc',
  meeting: '#bfc3c9',
  kitchen: '#c9c9c8',
  bath: '#c8cdd1',
  reception: '#c9c9c8',
  hall: '#cdcfd2',
  booth: '#c1c4ca',
  utility: '#c9ccd0',
  lounge: '#c9c9c8',
  wellness: '#c4c9c8',
  library: '#c5c6ca',
}
