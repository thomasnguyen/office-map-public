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

export const WALL = '#fdfdfb'
export const CAP = '#8a97ab'
const GLASS = '#9cc3d6'
const FRAME = '#c3cad5'
const SILL = '#f4f5f6'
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

export interface Shell {
  /** full-height wall and pier, painted */
  walls: Part[]
  /** the cut face on top of every wall: the plan, drawn on the model */
  caps: Part[]
  /** frames, sills, door leaves, mats */
  trim: Part[]
  glass: Part[]
  arcs: Arc[]
}

const EPS = 1e-3
const near = (a: number, b: number) => Math.abs(a - b) < EPS

interface Edge {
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
    { axis: 'x', c: room.z0, a: room.x0, b: room.x1, inward: 1 },
    { axis: 'x', c: room.z1, a: room.x0, b: room.x1, inward: -1 },
    { axis: 'z', c: room.x0, a: room.z0, b: room.z1, inward: 1 },
    { axis: 'z', c: room.x1, a: room.z0, b: room.z1, inward: -1 },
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

function solid(out: Shell, e: Edge, s0: number, s1: number, th: number) {
  out.walls.push(run(e, s0, s1, th / 2, th, 0, WALL_H, WALL, 'paint'))
  out.caps.push(run(e, s0, s1, th / 2, th, WALL_H, 0.04, CAP, 'matte'))
}

/** an outside wall with daylight: a sill wall, piers, and panes between them */
function windowed(out: Shell, e: Edge, s0: number, s1: number) {
  const len = s1 - s0
  const PIER = 0.28
  const SILL_H = 0.42
  const HEAD = 0.09
  if (len < PIER * 2 + 0.7) return solid(out, e, s0, s1, T_EXT)
  const bays = Math.max(1, Math.round((len - PIER) / 1.9))
  const bay = (len - PIER) / bays
  out.walls.push(run(e, s0, s1, T_EXT / 2, T_EXT, 0, SILL_H, WALL, 'paint'))
  for (let i = 0; i <= bays; i++) {
    const p0 = s0 + i * bay
    out.walls.push(run(e, p0, p0 + PIER, T_EXT / 2, T_EXT, SILL_H, WALL_H - SILL_H, WALL, 'paint'))
    out.caps.push(run(e, p0, p0 + PIER, T_EXT / 2, T_EXT, WALL_H, 0.04, CAP, 'matte'))
    if (i === bays) break
    const w0 = p0 + PIER
    const w1 = p0 + bay
    // the pane sits a little outside the wall's middle, with a sill board under it and the cut drawn as a fine line
    out.glass.push(run(e, w0, w1, T_EXT * 0.42, 0.024, SILL_H, WALL_H - SILL_H - HEAD, GLASS, 'glass'))
    out.trim.push(run(e, w0, w1, T_EXT / 2, T_EXT + 0.03, SILL_H, 0.022, SILL, 'matte'))
    // the head of the window carries the wall's line across the opening, so the wall keeps one top edge
    out.walls.push(run(e, w0, w1, T_EXT / 2, T_EXT, WALL_H - HEAD, HEAD, WALL, 'paint'))
    out.caps.push(run(e, w0, w1, T_EXT / 2, T_EXT, WALL_H, 0.04, CAP, 'matte'))
    // a slim mullion halves a wide pane
    if (w1 - w0 > 1.25) out.trim.push(run(e, (w0 + w1) / 2 - 0.016, (w0 + w1) / 2 + 0.016, T_EXT * 0.42, 0.045, SILL_H, WALL_H - SILL_H - HEAD, FRAME, 'metal'))
  }
}

/** a glass front: a low rail, full-height panes on the wall line, slim posts */
function glazed(out: Shell, e: Edge, s0: number, s1: number) {
  const len = s1 - s0
  const POST = 0.04
  out.trim.push(run(e, s0, s1, 0, T_INT * 0.7, 0, 0.07, FRAME, 'metal'))
  out.glass.push(run(e, s0, s1, 0, 0.022, 0.07, WALL_H - 0.07, GLASS, 'glass'))
  out.caps.push(run(e, s0, s1, 0, 0.04, WALL_H, 0.02, CAP, 'matte'))
  const n = Math.max(1, Math.round(len / 1.3))
  for (let i = 0; i <= n; i++) {
    const p = s0 + (len * i) / n
    const p0 = Math.min(Math.max(p - POST / 2, s0), s1 - POST)
    out.trim.push(run(e, p0, p0 + POST, 0, 0.06, 0, WALL_H + 0.02, FRAME, 'metal'))
  }
}

/** everything standing on a room's edges */
export function buildShell(room: Room): Shell {
  const out: Shell = { walls: [], caps: [], trim: [], glass: [], arcs: [] }
  const ops = OPENINGS.filter((o) => o.floor === room.floor)
  for (const e of edgesOf(room)) {
    const others = across(room, e)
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
          if (SOLID_OUTSIDE.has(room.kind)) solid(out, e, p0, p1, T_EXT)
          else windowed(out, e, p0, p1)
        } else if (GLAZED.has(room.kind) && SHARED.has(other.kind)) glazed(out, e, p0, p1)
        else if (GLAZED.has(other.kind) && SHARED.has(room.kind)) continue // the meeting room draws the glass for both
        else solid(out, e, p0, p1, T_INT / 2)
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

// Floors are calm, cool and close to one another in tone, a step darker than the white walls and desks standing
// on them, so the furniture reads. Wood floors are whitewashed: the grain shows, the colour does not. So a warm
// floor only ever means one thing: the room has open requests (the stain FloorModel lays over it).
export const FLOOR_COLOR: Record<RoomKind, string> = {
  open: '#dde3ec',
  meeting: '#d6dde8',
  kitchen: '#e4e3e0',
  bath: '#dfe8ee',
  reception: '#e4e3e0',
  hall: '#e4e7eb',
  booth: '#d9dfea',
  utility: '#e0e4ea',
  lounge: '#e4e3e0',
  wellness: '#dde4e2',
  library: '#dfe1e6',
}
