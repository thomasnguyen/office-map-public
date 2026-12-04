// Furniture for a room, chosen by what kind of room it is and laid out from the room's own rectangle.
// Nothing here knows a room by its id or expects a particular size: a customer's own office goes through the
// same rules. Every piece is a handful of small parts (see parts.ts), which are merged into a few meshes per
// room, so a chair can have a base, a stem, a seat and a leaning back without costing a draw call each.
import { OPENINGS, PLAN_D, PLAN_W, type Room } from '../data/office'
import { ball, box, cyl, turn, type Finish, type Part } from './parts'

// ---------- the palette: a white card model with birch, steel and blue-grey cloth ----------

const WHITE = '#fbfbf9'
const BIRCH = '#e4d5bd'
const OAK = '#d6c4a6'
const STEEL = '#c6ccd4'
const GRAPHITE = '#78849a'
/** desk tops: a pale white oak, so a bank of desks reads as furniture and not as white bars on the floor */
const DESK = '#eadfcb'
/** the one dark thing in an office: server racks */
const RACK = '#6d798e'
/** chair cloth, the darker and the lighter */
const SLATE = '#8a95a8'
const MIST = '#b0bbca'
const SOFA = '#c9d2dd'
const GREENS = ['#7db07a', '#6a9f6c', '#93bf8a']
const POT = '#efece6'
const PORCELAIN = '#fbfbfa'
const STONE = '#a3adba'
const RUG = '#d5dde8'
const PALE = '#dfe3e9'
const GLASS = '#cfe3ee'
const MAT_GREEN = '#b9cdbf'
/** book spines: dusty, never bright */
const BOOKS = ['#aab6c6', '#c3ccb9', '#d9c9b8', '#c9b4b0', '#e8e4dc', '#9aa7b8', '#bfc9d6', '#d8d2c4']

type Face = 'n' | 's' | 'e' | 'w'
const QUARTERS: Record<Face, number> = { s: 0, e: 1, n: 2, w: 3 }
/** pieces are drawn facing south (towards the viewer) and then turned to face where they should */
const facing = (parts: Part[], x: number, z: number, face: Face) => turn(parts, x, z, QUARTERS[face])

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** turn parts about a point by any angle (radians, anticlockwise seen from above) */
function spin(parts: Part[], cx: number, cz: number, a: number): Part[] {
  if (!a) return parts
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return parts.map((p) => {
    const dx = p.x - cx
    const dz = p.z - cz
    return { ...p, x: cx + dx * cos + dz * sin, z: cz - dx * sin + dz * cos, rot: (p.rot ?? 0) + a }
  })
}
/** how far a chair was left turned and pushed: a little, and never the same twice, so a row of them reads as used and not as stamped out */
const left = (x: number, z: number, most: number) => {
  // most are left nearly straight; a minority are left turned
  const turned = rnd(x * 3.1 + z * 5.9) > 0.58
  return (rnd(x * 7.3 + z * 13.7) - 0.5) * 2 * most * (turned ? 1 : 0.18)
}
/** the same "random" number every time for the same seed: furniture must not move between renders */
function rnd(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return s - Math.floor(s)
}

/**
 * Where a piece that stands against a wall starts, on each side of the room. Walls sit inside the room's
 * rectangle: an outside wall takes about 26 cm of it, a partition about 7 cm from each of its two rooms.
 */
interface Inner {
  W: number
  E: number
  N: number
  S: number
}
const OUTER = 0.24
const PARTITION = 0.11
const inner = (room: Room): Inner => ({
  W: room.x0 + (room.x0 <= 0.01 ? OUTER : PARTITION),
  E: room.x1 - (room.x1 >= PLAN_W - 0.01 ? OUTER : PARTITION),
  N: room.z0 + (room.z0 <= 0.01 ? OUTER : PARTITION),
  S: room.z1 - (room.z1 >= PLAN_D - 0.01 ? OUTER : PARTITION),
})

/**
 * Would something of this radius standing at (x, z) be in the way of one of the room's doors? Loose pieces
 * (a plant, a bin, a chair at the head of a table) are left out rather than stood in a doorway.
 */
function inDoorway(room: Room, x: number, z: number, r: number): boolean {
  for (const o of OPENINGS) {
    if (o.floor !== room.floor) continue
    const half = o.width / 2 + r
    if (o.axis === 'x') {
      if ((Math.abs(o.z - room.z0) < 0.01 || Math.abs(o.z - room.z1) < 0.01) && Math.abs(x - o.x) < half && Math.abs(z - o.z) < 1.1 + r) return true
    } else if ((Math.abs(o.x - room.x0) < 0.01 || Math.abs(o.x - room.x1) < 0.01) && Math.abs(z - o.z) < half && Math.abs(x - o.x) < 1.1 + r) return true
  }
  return false
}

// ---------- pieces ----------

/** an office chair: a five-star base, a gas stem, a seat, and a back that stands clear of the seat on its own post */
function taskChair(out: Part[], x: number, z: number, face: Face, c = MIST) {
  const parts: Part[] = []
  // the base sits just above any colour laid on the floor, so it stays steel and never reads as a dark blot
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5 + 0.3
    parts.push(box(x + Math.cos(a) * 0.13, z - Math.sin(a) * 0.13, 0.03, 0.27, 0.028, 0.04, STEEL, 'metal', { rot: a, r: 0.008 }))
  }
  parts.push(
    cyl(x, z, 0.04, 0.05, 0.36, STEEL, 'metal'),
    box(x, z, 0.39, 0.3, 0.025, 0.3, STEEL, 'metal', { r: 0.008 }),
    box(x, z + 0.01, 0.41, 0.47, 0.075, 0.45, c, 'fabric', { r: 0.035 }),
    box(x, z - 0.25, 0.42, 0.045, 0.3, 0.022, STEEL, 'metal'),
    box(x, z - 0.26, 0.62, 0.43, 0.42, 0.05, c, 'fabric', { r: 0.024, tilt: -0.15 }),
  )
  // armrests: a post and a pad each side
  for (const dx of [-0.25, 0.25]) parts.push(box(x + dx, z - 0.02, 0.45, 0.02, 0.17, 0.02, STEEL, 'metal'), box(x + dx, z - 0.02, 0.62, 0.05, 0.018, 0.24, STEEL, 'matte', { r: 0.008 }))
  out.push(...spin(facing(parts, x, z, face), x, z, left(x, z, 0.3)))
}

/** a chair for a meeting or a dining table: four thin legs, a seat, and a back held clear of it on two posts */
function sideChair(out: Part[], x: number, z: number, face: Face, c = SLATE, f: Finish = 'fabric') {
  const parts: Part[] = []
  for (const dx of [-0.18, 0.18]) for (const dz of [-0.17, 0.18]) parts.push(cyl(x + dx, z + dz, 0, 0.026, 0.42, STEEL, 'metal'))
  parts.push(box(x, z, 0.41, 0.44, 0.055, 0.43, c, f, { r: 0.026 }))
  for (const dx of [-0.17, 0.17]) parts.push(box(x + dx, z - 0.21, 0.46, 0.022, 0.2, 0.022, STEEL, 'metal'))
  parts.push(box(x, z - 0.215, 0.6, 0.42, 0.26, 0.04, c, f, { r: 0.02, tilt: -0.1 }))
  out.push(...spin(facing(parts, x, z, face), x, z, left(x, z, 0.13)))
}

/** a round stool on a stem */
function stool(out: Part[], x: number, z: number, h = 0.66, c = BIRCH, f: Finish = 'wood') {
  out.push(cyl(x, z, 0, 0.3, 0.015, STEEL, 'metal'), cyl(x, z, 0.015, 0.04, h - 0.055, STEEL, 'metal'), cyl(x, z, h - 0.045, 0.34, 0.045, c, f))
}

/** a screen on a stem, standing on a surface at height y, its picture facing south */
const monitor = (x: number, z: number, y: number): Part[] => [
  box(x, z - 0.04, y, 0.24, 0.012, 0.17, STEEL, 'metal', { r: 0.005 }),
  box(x, z - 0.07, y + 0.01, 0.035, 0.2, 0.025, STEEL, 'metal'),
  box(x, z - 0.035, y + 0.13, 0.57, 0.33, 0.014, GRAPHITE, 'satin', { r: 0.005, tilt: -0.08 }),
]

/** one desk with its screen, keyboard and chair. `seat` is the side the person sits on */
function desk(out: Part[], x: number, z: number, seat: Face, chair = MIST) {
  // drawn with the seat to the south, then turned
  const parts: Part[] = [
    box(x, z, 0.705, 1.38, 0.035, 0.72, DESK, 'wood', { r: 0.012 }),
    // legs set in from the edge, a foot and a rail each side
    ...[-0.56, 0.56].flatMap((dx) => [
      box(x + dx, z - 0.24, 0.02, 0.04, 0.685, 0.04, STEEL, 'metal'),
      box(x + dx, z + 0.24, 0.02, 0.04, 0.685, 0.04, STEEL, 'metal'),
      box(x + dx, z, 0, 0.05, 0.022, 0.62, STEEL, 'metal', { r: 0.006 }),
      box(x + dx, z, 0.66, 0.03, 0.04, 0.5, STEEL, 'metal'),
    ]),
  ]
  // what is on the desk differs from seat to seat: one screen, two, or a laptop; now and then a lamp or a small plant
  const kind = rnd(x * 2.7 + z * 9.1)
  if (kind < 0.2) {
    parts.push(box(x - 0.04, z - 0.08, 0.74, 0.34, 0.016, 0.24, STEEL, 'metal', { r: 0.006 }), box(x - 0.04, z - 0.2, 0.75, 0.34, 0.22, 0.012, GRAPHITE, 'satin', { r: 0.005, tilt: -0.3 }))
  } else if (kind < 0.42) {
    parts.push(...spin(monitor(x - 0.3, z - 0.2, 0.74), x - 0.3, z - 0.2, 0.16), ...spin(monitor(x + 0.3, z - 0.2, 0.74), x + 0.3, z - 0.2, -0.16), box(x, z + 0.13, 0.74, 0.4, 0.012, 0.13, STEEL, 'matte', { r: 0.005 }))
  } else {
    parts.push(...spin(monitor(x, z - 0.2, 0.74), x, z - 0.2, left(x + 3, z, 0.14)), box(x + left(x, z + 5, 0.05), z + 0.13, 0.74, 0.4, 0.012, 0.13, STEEL, 'matte', { r: 0.005 }))
  }
  const extra = rnd(x * 5.3 + z * 1.9)
  if (extra > 0.86) lamp(parts, x + 0.52, z - 0.2, 0.74, 0.36, 0.16)
  else if (extra < 0.1) parts.push(cyl(x - 0.52, z - 0.18, 0.74, 0.11, 0.1, POT, 'matte', { taper: 1.2 }), ball(x - 0.52, z - 0.18, 0.82, 0.2, 0.18, 0.2, GREENS[0], 'leaf'))
  taskChair(parts, x, z + 0.62, 'n', chair)
  out.push(...facing(parts, x, z, seat))
}

/** four desks, two facing two, with a low cloth screen between them */
function pod(out: Part[], cx: number, cz: number, chair = MIST) {
  for (const dx of [-0.7, 0.7]) {
    desk(out, cx + dx, cz - 0.39, 'n', chair)
    desk(out, cx + dx, cz + 0.39, 's', chair)
  }
  out.push(box(cx, cz, 0.42, 2.78, 0.66, 0.04, MIST, 'fabric', { r: 0.012 }))
}

/** a table on four slim legs */
function table(out: Part[], x: number, z: number, sx: number, sz: number, h = 0.74, c = BIRCH, f: Finish = 'wood') {
  out.push(box(x, z, h - 0.04, sx, 0.04, sz, c, f, { r: 0.015 }))
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) out.push(cyl(x + dx * (sx / 2 - 0.09), z + dz * (sz / 2 - 0.09), 0, 0.05, h - 0.04, STEEL, 'metal'))
}

/** a round table on a stem and a foot */
function roundTable(out: Part[], x: number, z: number, d: number, h: number, c = BIRCH, f: Finish = 'wood') {
  out.push(cyl(x, z, 0, d * 0.55, 0.015, STEEL, 'metal'), cyl(x, z, 0.015, 0.05, h - 0.045, STEEL, 'metal'), cyl(x, z, h - 0.03, d, 0.03, c, f))
}

/** a sofa (or, under 1.3 m, an armchair): short legs, a base, arms, and a seat and back cushion per place */
function sofa(out: Part[], x: number, z: number, len: number, face: Face) {
  const places = len < 1.3 ? 1 : len < 2.3 ? 2 : 3
  const arm = 0.16
  const span = len - arm * 2
  const cw = span / places
  const parts: Part[] = [
    box(x, z, 0.07, len, 0.2, 0.86, SOFA, 'fabric', { r: 0.05 }),
    box(x, z - 0.35, 0.07, len, 0.6, 0.16, SOFA, 'fabric', { r: 0.06 }),
    box(x - len / 2 + arm / 2, z, 0.07, arm, 0.48, 0.86, SOFA, 'fabric', { r: 0.06 }),
    box(x + len / 2 - arm / 2, z, 0.07, arm, 0.48, 0.86, SOFA, 'fabric', { r: 0.06 }),
  ]
  for (let i = 0; i < places; i++) {
    const px = x - span / 2 + cw * (i + 0.5)
    parts.push(box(px, z + 0.08, 0.26, cw - 0.02, 0.16, 0.66, SOFA, 'fabric', { r: 0.06 }))
    parts.push(box(px, z - 0.2, 0.4, cw - 0.03, 0.34, 0.16, SOFA, 'fabric', { r: 0.07, tilt: -0.16 }))
  }
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) parts.push(cyl(x + dx * (len / 2 - 0.1), z + dz * 0.33, 0, 0.04, 0.07, GRAPHITE, 'satin'))
  out.push(...facing(parts, x, z, face))
}

/** a lamp: a foot, a thin stem and a shade that narrows to the top. `y` is what it stands on, `h` its height */
function lamp(out: Part[], x: number, z: number, y: number, h: number, shade = 0.34) {
  const sh = shade * 0.65
  out.push(cyl(x, z, y, shade * 0.75, 0.02, STEEL, 'metal'), cyl(x, z, y + 0.02, 0.025, h - sh - 0.02, STEEL, 'metal'), cyl(x, z, y + h - sh, shade, sh, POT, 'matte', { taper: 0.7 }))
}

/** a rug: a thin sheet of cloth just above the floor */
const rug = (x: number, z: number, sx: number, sz: number, c = RUG): Part => box(x, z, 0.005, sx, 0.015, sz, c, 'fabric', { r: 0.01 })

/**
 * A plant the way a model-maker builds one: a tapered pot and a cluster of smooth balls in three greens.
 * `tall` puts the cluster on a thin trunk. Each plant is turned by an amount that depends on where it
 * stands, so two plants never look stamped from one mould.
 */
function plant(out: Part[], x: number, z: number, s = 1, tall = false) {
  const a = rnd(x * 3.1 + z * 7.7) * Math.PI * 2
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  out.push(cyl(x, z, 0, 0.26 * s, 0.3 * s, POT, 'matte', { taper: 1.3 }))
  if (tall) out.push(cyl(x, z, 0.28 * s, 0.035, 0.44 * s, OAK, 'wood'))
  const base = (tall ? 0.64 : 0.24) * s
  // sideways, up, forwards, size, which green
  const cluster: [number, number, number, number, number][] = tall
    ? [
        [0, 0, 0, 0.4, 0],
        [0.14, 0.06, 0.04, 0.28, 1],
        [-0.12, 0.09, 0.08, 0.3, 2],
        [0.02, 0.1, -0.14, 0.28, 1],
        [-0.02, 0.22, 0.01, 0.3, 0],
      ]
    : [
        [0, 0, 0, 0.44, 0],
        [0.15, 0.08, 0.05, 0.3, 1],
        [-0.13, 0.1, 0.09, 0.32, 2],
        [0.03, 0.12, -0.15, 0.3, 1],
        [-0.06, 0.24, -0.02, 0.3, 2],
        [0.09, 0.22, 0.08, 0.24, 0],
      ]
  for (const [dx, dy, dz, size, g] of cluster) {
    out.push(ball(x + (dx * cos - dz * sin) * s, z + (dx * sin + dz * cos) * s, base + dy * s, size * s, size * 0.9 * s, size * s, GREENS[g], 'leaf'))
  }
}

/** a plant in a corner, unless a door opens there */
function cornerPlant(out: Part[], room: Room, x: number, z: number, s = 1, tall = false) {
  if (!inDoorway(room, x, z, 0.3 * s)) plant(out, x, z, s, tall)
}

/** a row of books standing along z from z0 to z1 on a shelf at height y: uneven heights, the odd gap */
function books(out: Part[], x: number, z0: number, z1: number, y: number, seed: number) {
  let z = z0
  for (let k = 0; k < 120 && z < z1 - 0.04; k++) {
    // sizes step in whole centimetres, so the same few shapes are shared between hundreds of books
    const th = 0.035 + Math.floor(rnd(seed * 3.3 + k) * 5) * 0.01
    const h = 0.18 + Math.floor(rnd(seed + k * 1.7) * 7) * 0.02
    if (rnd(seed * 7.1 + k * 2.3) > 0.9) {
      z += 0.12
      continue
    }
    if (z + th > z1) break
    const deep = rnd(seed * 1.3 + k * 4.1) > 0.5 ? 0.22 : 0.18
    out.push(box(x + 0.12 - deep / 2, z + th / 2, y, deep, h, th - 0.004, BOOKS[Math.floor(rnd(seed * 5.7 + k * 0.9) * BOOKS.length)], 'matte'))
    z += th
  }
}

// ---------- rooms ----------

function openOffice(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = (room.x0 + room.x1) / 2
  const cz = (room.z0 + room.z1) / 2
  // a pod is 2.8 m by 2.6 m with its chairs; pods stand 0.8 m apart
  const cols = clamp(Math.floor((w - 0.4) / 3.6), 0, 5)
  const rows = clamp(Math.floor((d - 0.42) / 3.4), 0, 4)
  if (cols && rows) {
    const spanX = (cols - 1) * 3.6 + 2.8
    const spanZ = (rows - 1) * 3.4 + 2.62
    // whatever room is left over goes to one side as an aisle, as it would in a real office
    const shiftX = Math.min(0.6, Math.max(0, (w - spanX) / 2 - 0.7))
    const shiftZ = -Math.min(0.3, Math.max(0, (d - spanZ) / 2 - 0.7))
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) pod(out, cx + (c - (cols - 1) / 2) * 3.6 + shiftX, cz + (r - (rows - 1) / 2) * 3.4 + shiftZ, (c + r) % 2 ? SLATE : MIST)
    // a low storage unit against the west wall, in the aisle's back corner and clear of the middle of the wall
    const aisle = cx + shiftX - spanX / 2 - room.x0
    const len = Math.min(2.4, d / 2 - 1.6)
    if (aisle >= 1.5 && len >= 1) {
      const z = i.N + 1.05 + len / 2
      out.push(box(i.W + 0.22, z, 0, 0.42, 0.78, len, WHITE, 'matte', { r: 0.012 }))
      out.push(box(i.W + 0.23, z, 0.78, 0.46, 0.025, len + 0.02, BIRCH, 'wood', { r: 0.01 }))
      const doors = Math.max(2, Math.round(len / 0.6))
      for (let k = 1; k < doors; k++) out.push(box(i.W + 0.432, z - len / 2 + (len * k) / doors, 0.04, 0.004, 0.7, 0.008, STEEL, 'matte'))
    }
  } else {
    // too small for a pod: single desks along the back wall
    const n = d >= 2 ? clamp(Math.floor((i.E - i.W - 0.4) / 1.5), 0, 4) : 0
    for (let k = 0; k < n; k++) desk(out, cx + (k - (n - 1) / 2) * 1.5, i.N + 0.42, 's')
  }
  if (w >= 3 && d >= 3) {
    cornerPlant(out, room, i.E - 0.4, i.N + 0.4)
    cornerPlant(out, room, i.W + 0.4, i.N + 0.4, 0.8)
    // a big floor gets a third, tall one in whichever front corner has no door beside it
    if (w * d > 40) {
      if (!inDoorway(room, i.E - 0.4, i.S - 0.4, 0.3)) plant(out, i.E - 0.4, i.S - 0.4, 1, true)
      else cornerPlant(out, room, i.W + 0.4, i.S - 0.4, 1, true)
    }
  }
}

function meetingRoom(room: Room, i: Inner): Part[] {
  const out: Part[] = []
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = (room.x0 + room.x1) / 2
  const cz = (room.z0 + room.z1) / 2
  // drawn as if the room ran east to west, then turned a quarter if it runs north to south
  const long = w >= d
  const L = long ? w : d
  const S = long ? d : w
  const x0 = cx - L / 2
  const x1 = cx + L / 2
  const z1 = cz + S / 2
  // the screen's wall: the east one as drawn, which is the north one once the room is turned
  const screenWall = x1 - (long ? room.x1 - i.E : i.N - room.z0)
  /** is a spot, given as drawn, in one of the real room's doorways? */
  const blocked = (x: number, z: number, r: number) => (long ? inDoorway(room, x, z, r) : inDoorway(room, cx + (z - cz), cz - (x - cx), r))
  if (L < 2.6 || S < 2.4) {
    roundTable(out, cx, cz, 0.8, 0.74)
    sideChair(out, cx - 0.65, cz, 'e')
    sideChair(out, cx + 0.65, cz, 'w')
    return long ? out : turn(out, cx, cz, 1)
  }
  const tl = clamp(L - 2.7, 1.2, 6.2)
  const tw = clamp(S - 2.6, 0.8, 1.4)
  const tx = cx - 0.15
  out.push(rug(tx, cz, Math.min(L - 0.9, tl + 1.7), Math.min(S - 0.9, tw + 1.9)))
  // the table: a long top with rounded ends on two pedestals
  if (tl > tw + 0.4) {
    out.push(box(tx, cz, 0.7, tl - tw, 0.04, tw, BIRCH, 'wood'))
    out.push(cyl(tx - (tl - tw) / 2, cz, 0.7, tw, 0.04, BIRCH, 'wood'), cyl(tx + (tl - tw) / 2, cz, 0.7, tw, 0.04, BIRCH, 'wood'))
  } else out.push(cyl(tx, cz, 0.7, Math.min(tl, tw), 0.04, BIRCH, 'wood'))
  for (const s of [-1, 1]) out.push(box(tx + s * tl * 0.28, cz, 0, 0.1, 0.7, tw * 0.5, STEEL, 'metal', { r: 0.01 }))
  const n = clamp(Math.floor((tl - 0.1) / 0.72), 1, 8)
  const pitch = Math.min(0.85, (tl - 0.1) / n)
  for (let k = 0; k < n; k++) {
    const x = tx + (k - (n - 1) / 2) * pitch
    sideChair(out, x, cz - tw / 2 - 0.3, 's')
    sideChair(out, x, cz + tw / 2 + 0.3, 'n')
  }
  // a chair at the head of the table, and one at the screen's end only when there is room to sit back from it
  if (tx - tl / 2 - x0 >= 1.05 && !blocked(tx - tl / 2 - 0.36, cz, 0.3)) sideChair(out, tx - tl / 2 - 0.36, cz, 'e')
  if (x1 - (tx + tl / 2) >= 1.9) sideChair(out, tx + tl / 2 + 0.36, cz, 'w')
  // the screen: a dark panel in a thin lighter frame, on a slim unit against the short wall
  const unit = clamp(S - 1.8, 0.9, 2)
  const screen = clamp(S - 2.2, 0.8, 1.6)
  out.push(box(screenWall - 0.2, cz, 0, 0.38, 0.5, unit, WHITE, 'matte', { r: 0.012 }))
  out.push(box(screenWall - 0.2, cz, 0.5, 0.06, 0.07, 0.3, STEEL, 'metal'))
  out.push(box(screenWall - 0.2, cz, 0.56, 0.035, 0.68, screen + 0.05, STEEL, 'metal'))
  out.push(box(screenWall - 0.222, cz, 0.58, 0.02, 0.64, screen, GRAPHITE, 'satin', { r: 0.006 }))
  if (!blocked(x0 + 0.58, z1 - 0.58, 0.25)) plant(out, x0 + 0.58, z1 - 0.58, 0.8)
  return long ? out : turn(out, cx, cz, 1)
}

function kitchen(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const cx = (room.x0 + room.x1) / 2
  const run = i.E - i.W
  // the counter runs along the back wall, with the fridge at its west end
  const fridge = run >= 2.6
  const cl = run - (fridge ? 0.78 : 0)
  const ccx = i.E - cl / 2
  out.push(box(ccx, i.N + 0.3, 0, cl, 0.87, 0.6, WHITE, 'matte', { r: 0.01 }))
  out.push(box(ccx, i.N + 0.32, 0.87, cl, 0.04, 0.66, STONE, 'satin', { r: 0.008 }))
  // cabinet doors: a recessed plinth, a fine seam between each pair of doors, and a slim pull on each
  out.push(box(ccx, i.N + 0.58, 0, cl - 0.02, 0.09, 0.05, SLATE, 'matte'))
  const doors = Math.max(1, Math.round(cl / 0.6))
  for (let k = 0; k < doors; k++) {
    const dx = ccx - cl / 2 + (cl * (k + 0.5)) / doors
    if (k) out.push(box(ccx - cl / 2 + (cl * k) / doors, i.N + 0.601, 0.1, 0.008, 0.76, 0.004, STONE, 'matte'))
    out.push(box(dx, i.N + 0.608, 0.74, 0.16, 0.014, 0.012, STEEL, 'metal'))
  }
  if (cl >= 1.6) {
    // the sink, and a tap that arches over it
    const sx = ccx - cl * 0.18
    out.push(box(sx, i.N + 0.33, 0.9, 0.52, 0.012, 0.38, SLATE, 'satin', { r: 0.006 }))
    out.push(cyl(sx, i.N + 0.08, 0.91, 0.026, 0.24, STEEL, 'metal'))
    out.push(cyl(sx, i.N + 0.15, 1.06, 0.022, 0.16, STEEL, 'metal', { tilt: Math.PI / 2 }))
  }
  if (cl >= 2.8) out.push(box(ccx + cl * 0.16, i.N + 0.32, 0.902, 0.58, 0.01, 0.5, GRAPHITE, 'satin', { r: 0.005 }))
  if (cl >= 1.2) {
    // the coffee machine, its drip tray and two cups
    out.push(box(i.E - 0.32, i.N + 0.26, 0.91, 0.28, 0.34, 0.38, GRAPHITE, 'satin', { r: 0.02 }))
    out.push(box(i.E - 0.32, i.N + 0.5, 0.91, 0.2, 0.02, 0.1, STEEL, 'metal'))
    for (const dx of [0.6, 0.7]) out.push(cyl(i.E - dx, i.N + 0.2 + (dx - 0.6) * 1.2, 0.91, 0.07, 0.08, PORCELAIN, 'satin'))
  }
  if (fridge) {
    out.push(box(i.W + 0.37, i.N + 0.36, 0, 0.72, 1.27, 0.7, STEEL, 'metal', { r: 0.02 }))
    out.push(box(i.W + 0.37, i.N + 0.712, 0.7, 0.7, 0.012, 0.006, SLATE, 'matte'))
    for (const y of [0.3, 0.76]) out.push(box(i.W + 0.66, i.N + 0.725, y, 0.02, 0.34, 0.02, GRAPHITE, 'satin'))
  }
  // what is left in front of the counter, less a clear strip along the far wall for a door
  const zoneN = i.N + 0.65 + 0.85
  const zoneS = i.S - 0.8
  const depth = zoneS - zoneN
  const tz = (zoneN + zoneS) / 2
  const high = w >= 5.6
  if (depth >= 1.9 && w >= 3) {
    const tl = clamp(w - (high ? 3.7 : 2.2), 1.3, 2.6)
    const tx = high ? i.W + 0.75 + tl / 2 : cx
    table(out, tx, tz, tl, 0.9)
    const n = clamp(Math.floor(tl / 0.7), 1, 4)
    for (let k = 0; k < n; k++) {
      const x = tx + (k - (n - 1) / 2) * (tl / n)
      sideChair(out, x, tz - 0.75, 's', BIRCH, 'wood')
      sideChair(out, x, tz + 0.75, 'n', BIRCH, 'wood')
    }
  } else if (depth >= 1 && w >= 2.4) {
    roundTable(out, cx, tz, 0.7, 0.74)
    stool(out, cx - 0.6, tz, 0.46)
    stool(out, cx + 0.6, tz, 0.46)
  }
  if (high && depth >= 1.5) {
    // a standing-height table with three stools round it
    const hx = i.E - 1.0
    roundTable(out, hx, tz, 0.7, 1.04, WHITE, 'matte')
    for (const a of [0.5, 2.6, 4.7]) stool(out, hx + Math.cos(a) * 0.54, tz + Math.sin(a) * 0.54)
  }
  if (w >= 3 && depth >= 1) cornerPlant(out, room, i.E - 0.4, i.S - 0.4, 0.8)
}

function bath(out: Part[], i: Inner) {
  const run = i.E - i.W
  const depth = i.S - i.N
  // stalls along the front wall, each with a partition, a door and a toilet
  const sd = Math.min(1.45, depth - 1.2)
  const front = i.S - sd
  const stalls = sd >= 1.05 ? clamp(Math.floor(run / 0.95), 1, 6) : 0
  const sw = stalls ? run / stalls : 0
  for (let k = 0; k < stalls; k++) {
    const x = i.W + sw * (k + 0.5)
    // the toilet: a rounded bowl, a seat, and a cistern against the wall
    out.push(box(x, i.S - 0.11, 0.38, 0.38, 0.36, 0.17, PORCELAIN, 'satin', { r: 0.03 }))
    out.push(box(x, i.S - 0.48, 0, 0.36, 0.4, 0.56, PORCELAIN, 'satin', { r: 0.14 }))
    out.push(cyl(x, i.S - 0.48, 0.4, 0.34, 0.025, WHITE, 'matte', { dz: 0.46 }))
    if (k > 0) out.push(box(i.W + sw * k, i.S - sd / 2, 0.12, 0.035, 1.1, sd, PALE, 'matte'))
    // the door hangs on its west edge; every other one stands ajar
    const dw = Math.max(0.55, sw - 0.3)
    const a = k % 2 ? 0.06 : 0.42
    const hinge = x - dw / 2
    out.push(box(hinge + (dw / 2) * Math.cos(a), front - (dw / 2) * Math.sin(a), 0.12, dw, 1.1, 0.03, PALE, 'matte', { rot: a }))
  }
  // the posts the doors hang between
  for (let k = 0; k <= stalls && stalls; k++) {
    const end = k === 0 || k === stalls
    const pw = end ? 0.15 : 0.3
    const x = k === 0 ? i.W + pw / 2 : k === stalls ? i.E - pw / 2 : i.W + sw * k
    out.push(box(x, front, 0.12, pw, 1.1, 0.035, PALE, 'matte'))
  }
  if (!stalls && run >= 1.2 && depth >= 1.2) {
    out.push(box(i.E - 0.4, i.S - 0.11, 0.38, 0.38, 0.36, 0.17, PORCELAIN, 'satin', { r: 0.03 }))
    out.push(box(i.E - 0.4, i.S - 0.48, 0, 0.36, 0.4, 0.56, PORCELAIN, 'satin', { r: 0.14 }))
  }
  // the vanity on the west wall: a stone top, round basins and a tap for each
  const vz0 = i.N + 0.3
  const vl = Math.min(2.4, (stalls ? front - 0.45 : i.S - 0.9) - vz0)
  if (vl >= 0.7 && run >= 1.6) {
    const vz = vz0 + vl / 2
    out.push(box(i.W + 0.26, vz, 0.3, 0.5, 0.52, vl, WHITE, 'matte', { r: 0.01 }))
    out.push(box(i.W + 0.27, vz, 0.82, 0.54, 0.035, vl, STONE, 'satin', { r: 0.008 }))
    const basins = clamp(Math.round(vl / 0.7), 1, 3)
    for (let k = 0; k < basins; k++) {
      const z = vz0 + (vl * (k + 0.5)) / basins
      out.push(cyl(i.W + 0.31, z, 0.855, 0.32, 0.1, PORCELAIN, 'satin', { taper: 1.15 }))
      out.push(cyl(i.W + 0.31, z, 0.955, 0.28, 0.004, PALE, 'satin'))
      out.push(cyl(i.W + 0.08, z, 0.855, 0.022, 0.2, STEEL, 'metal'))
      out.push(cyl(i.W + 0.14, z, 0.98, 0.02, 0.12, STEEL, 'metal', { roll: Math.PI / 2 }))
    }
    // a bin at the end of the vanity
    if (vl >= 1.2 && depth - sd >= 1.9) out.push(cyl(i.W + 0.24, vz0 + vl + 0.24, 0, 0.26, 0.4, MIST, 'matte', { taper: 1.15 }))
  }
}

function reception(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cz = (room.z0 + room.z1) / 2
  if (w >= 3 && d >= 2.6) {
    // the desk: a work top with a raised birch counter towards the visitor, and a return at its north end
    const dl = clamp(d - 1.8, 1.2, 2.6)
    const dx = i.W + 1.3
    out.push(box(dx, cz, 0, 0.7, 0.76, dl, WHITE, 'matte', { r: 0.015 }))
    out.push(box(dx + 0.33, cz, 0, 0.14, 1.08, dl + 0.1, BIRCH, 'wood', { r: 0.012 }))
    out.push(box(dx + 0.28, cz, 1.08, 0.3, 0.035, dl + 0.14, BIRCH, 'wood', { r: 0.012 }))
    out.push(box(i.W + 0.5, cz - dl / 2 + 0.275, 0, 0.9, 0.76, 0.55, WHITE, 'matte', { r: 0.015 }))
    const seat = cz + Math.min(0.25, dl / 2 - 0.5)
    out.push(...facing(monitor(dx - 0.05, seat, 0.76), dx - 0.05, seat, 'w'))
    out.push(box(dx - 0.2, seat, 0.76, 0.13, 0.012, 0.4, STEEL, 'matte', { r: 0.005 }))
    // a sign-in tablet on the counter
    out.push(box(dx + 0.28, cz - dl * 0.2, 1.115, 0.2, 0.012, 0.28, GRAPHITE, 'satin', { r: 0.005 }))
    taskChair(out, i.W + 0.5, seat, 'e', SLATE)
  }
  if (w >= 5 && d >= 3) {
    // somewhere to wait: a sofa on the east wall, a round table and a rug
    const sl = clamp(d - 1.9, 1.4, 2.4)
    out.push(rug(i.E - 1.05, cz + 0.2, 1.9, sl + 0.5))
    sofa(out, i.E - 0.46, cz + 0.2, sl, 'w')
    roundTable(out, i.E - 1.5, cz + 0.2, 0.7, 0.38)
    cornerPlant(out, room, i.E - 0.4, i.N + 0.4, 0.85)
  }
  if (w >= 2.4 && d >= 2.4) cornerPlant(out, room, i.W + 0.4, i.S - 0.4, 1, true)
}

function hall(out: Part[], room: Room, i: Inner) {
  const run = i.E - i.W
  const depth = i.S - i.N
  // a flight of open stairs along the back wall, climbing east until the model's cut takes it. It stops short
  // of the east wall, so a door there is not walled in by the top of the flight
  const RUN = 0.21
  const RISE = 0.16
  const STEPS = 8
  const len = RUN * STEPS
  const sw = Math.min(1.05, depth - 1.2)
  if (run >= 3.2 && sw >= 0.7) {
    const xs = i.E - 0.4 - len
    const zs = i.N + 0.03
    const slope = Math.atan2(RISE, RUN)
    for (let k = 0; k < STEPS; k++) out.push(box(xs + RUN * (k + 0.5), zs + sw / 2, RISE * (k + 1) - 0.04, RUN + 0.03, 0.04, sw, BIRCH, 'wood', { r: 0.008 }))
    // two stringers carry the treads from underneath
    const sy = (RISE * (STEPS + 1)) / 2 - 0.04 - 0.08 / Math.cos(slope) - 0.005
    const sl = Math.hypot(len, RISE * STEPS) * 0.95
    for (const z of [zs + 0.1, zs + sw - 0.1]) out.push(box(xs + len / 2, z, sy - 0.08, sl, 0.16, 0.05, WHITE, 'matte', { roll: slope }))
    // the handrail on the open side, 36 cm above the treads, stopped where it meets the cut
    const zr = zs + sw - 0.03
    const from = 0.05
    const above = RISE / 2 + 0.36
    const to = (1.25 - above) / (RISE / RUN)
    const mid = (from + to) / 2
    const rail = (to - from) / Math.cos(slope)
    out.push(cyl(xs + mid, zr, (RISE / RUN) * mid + above - rail / 2, 0.035, rail, STEEL, 'metal', { roll: slope - Math.PI / 2 }))
    for (let k = 0; RUN * (k + 0.5) <= to - 0.03; k += 2) out.push(cyl(xs + RUN * (k + 0.5), zr, RISE * (k + 1), 0.022, 0.36, STEEL, 'metal'))
  }
  if (run >= 5 && depth >= 2.3) {
    // the lift: a core in the back corner with a pair of doors and a call panel
    const lx = i.W + 0.78
    const face = i.N + 1.33
    out.push(box(lx, i.N + 0.68, 0, 1.5, 1.25, 1.3, PALE, 'matte', { r: 0.012 }))
    for (const s of [-1, 1]) out.push(box(lx + s * 0.235, face + 0.005, 0.02, 0.45, 1.18, 0.012, STEEL, 'metal'))
    out.push(box(lx + 0.6, face + 0.005, 0.85, 0.06, 0.14, 0.012, GRAPHITE, 'satin'))
  }
  if (run >= 2.4 && depth >= 2.4) cornerPlant(out, room, i.W + 0.4, i.S - 0.4, 0.8)
}

function booths(out: Part[], room: Room, i: Inner) {
  const run = i.E - i.W
  const depth = i.S - i.N
  if (run < 1.5 || depth < 1.6) return
  // phone pods along the front wall: cloth on three sides, a shelf to work at, a stool, and a glass front with its door ajar
  const PW = 1.25
  const PD = 1.3
  const H = 1.24
  const n = clamp(Math.floor(run / 1.7), 1, 4)
  for (let k = 0; k < n; k++) {
    const px = i.W + (run * (k + 0.5)) / n
    const pz = i.S - PD / 2 - 0.02
    const front = pz - PD / 2
    out.push(box(px, pz + PD / 2 - 0.03, 0, PW, H, 0.06, MIST, 'fabric', { r: 0.012 }))
    for (const s of [-1, 1]) out.push(box(px + s * (PW / 2 - 0.03), pz, 0, 0.06, H, PD, MIST, 'fabric', { r: 0.012 }))
    out.push(box(px, pz + PD / 2 - 0.27, 0.72, PW - 0.14, 0.03, 0.4, BIRCH, 'wood', { r: 0.012 }))
    out.push(cyl(px, pz - 0.08, 0, 0.3, 0.015, STEEL, 'metal'), cyl(px, pz - 0.08, 0.015, 0.04, 0.4, STEEL, 'metal'), cyl(px, pz - 0.08, 0.41, 0.36, 0.08, SLATE, 'fabric'))
    // the east half of the front is a fixed pane; the door hangs from the west side
    const pane = PW / 2 - 0.05
    out.push(box(px + PW / 4 - 0.005, front, 0.02, pane, H - 0.04, 0.02, GLASS, 'glass'))
    const a = k % 2 ? 0.3 : 0.6
    const hinge = px - PW / 2 + 0.06
    out.push(box(hinge + (pane / 2) * Math.cos(a), front - (pane / 2) * Math.sin(a), 0.02, pane, H - 0.04, 0.02, GLASS, 'glass', { rot: a }))
  }
  if (depth >= 3.2 && run >= 2.4) {
    // a bench to wait on, against the east wall, and a plant in the far corner
    if (!inDoorway(room, i.E - 0.22, i.N + 1.2, 0.6)) {
      out.push(box(i.E - 0.22, i.N + 1.2, 0.3, 0.42, 0.14, 1.2, MIST, 'fabric', { r: 0.05 }))
      for (const s of [-1, 1]) out.push(box(i.E - 0.22, i.N + 1.2 + s * 0.48, 0, 0.36, 0.3, 0.04, STEEL, 'metal'))
    }
    cornerPlant(out, room, i.W + 0.4, i.N + 0.4, 0.75)
  }
}

function utility(out: Part[], room: Room, i: Inner) {
  const cx = (room.x0 + room.x1) / 2
  const cz = (room.z0 + room.z1) / 2
  const run = i.E - i.W
  const depth = i.S - i.N
  // open shelving along the front wall: steel uprights, three boards and archive boxes
  const sl = clamp(run - 0.4, 0, 4.5)
  if (sl >= 1 && depth >= 1.6) {
    const bays = Math.max(1, Math.round(sl / 1))
    const sz = i.S - 0.22
    for (let k = 0; k <= bays; k++) out.push(box(cx - sl / 2 + (sl * k) / bays, sz, 0, 0.03, 1.02, 0.42, STEEL, 'metal'))
    for (const y of [0.1, 0.55, 1.0]) out.push(box(cx, sz, y, sl, 0.025, 0.42, WHITE, 'matte'))
    const tones = [POT, PALE, RUG, WHITE]
    for (let k = 0; k < bays; k++) {
      const bx = cx - sl / 2 + (sl * (k + 0.5)) / bays
      const two = rnd(k * 2.9 + cx) > 0.35
      out.push(box(bx - (two ? 0.2 : 0), sz, 1.025, 0.34, 0.22, 0.3, tones[k % tones.length], 'matte', { r: 0.008 }))
      if (two) out.push(box(bx + 0.2, sz, 1.025, 0.34, 0.16, 0.3, tones[(k + 2) % tones.length], 'matte', { r: 0.008 }))
      out.push(box(bx, sz, 0.575, 0.6, 0.26, 0.32, tones[(k + 1) % tones.length], 'matte', { r: 0.008 }))
    }
  }
  if (run >= 2 && depth >= 2.4) {
    // the printer on the west wall: a body, a darker scanner lid with its feeder, a paper tray and a control panel
    const px = i.W + 0.34
    const pz = cz + Math.min(0.3, depth / 2 - 1.2)
    out.push(box(px, pz, 0, 0.6, 0.82, 0.58, WHITE, 'matte', { r: 0.02 }))
    out.push(box(px, pz, 0.82, 0.6, 0.06, 0.54, SLATE, 'matte', { r: 0.012 }))
    out.push(box(px - 0.04, pz - 0.06, 0.88, 0.46, 0.05, 0.3, WHITE, 'matte', { r: 0.012 }))
    out.push(box(px + 0.38, pz, 0.5, 0.22, 0.02, 0.36, WHITE, 'matte', { roll: 0.2 }))
    out.push(box(px + 0.16, pz + 0.3, 0.83, 0.2, 0.02, 0.08, GRAPHITE, 'satin', { tilt: 0.4 }))
    // a recycling bin beside it
    if (!inDoorway(room, px - 0.06, pz - 0.6, 0.15)) out.push(cyl(px - 0.06, pz - 0.6, 0, 0.28, 0.45, MIST, 'matte', { taper: 1.15 }))
  }
  if (room.x1 - room.x0 > 5 && depth >= 2.4) {
    // two server racks against the back wall: dark, with a lighter door seam and a vent on top
    for (const k of [0, 1]) {
      const rx = i.E - 0.36 - k * 0.68
      out.push(box(rx, i.N + 0.5, 0, 0.62, 1.25, 0.95, RACK, 'satin', { r: 0.015 }))
      out.push(box(rx + 0.2, i.N + 0.98, 0.1, 0.012, 1.08, 0.008, STEEL, 'metal'))
      out.push(box(rx, i.N + 0.5, 1.25, 0.5, 0.02, 0.8, SLATE, 'satin', { r: 0.008 }))
    }
    // and a work table in the middle of the floor, with paper on it and a stool
    if (depth >= 3.4) {
      const tx = cx + 0.5
      const tz = cz + 0.1
      table(out, tx, tz, 1.5, 0.75)
      out.push(box(tx - 0.4, tz - 0.05, 0.74, 0.3, 0.1, 0.22, WHITE, 'matte', { r: 0.006 }))
      out.push(box(tx - 0.02, tz + 0.08, 0.74, 0.3, 0.05, 0.22, WHITE, 'matte', { r: 0.006, rot: 0.25 }))
      stool(out, tx + 0.3, tz - 0.7, 0.5, SLATE, 'fabric')
    }
  }
}

function lounge(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  if (w < 4.6 || d < 3.6) {
    // a small one: a single sofa and a table
    const len = clamp(w - 1.4, 1, 2.2)
    sofa(out, (room.x0 + room.x1) / 2, i.N + 0.5, len, 's')
    if (d >= 2.6) roundTable(out, (room.x0 + room.x1) / 2, i.N + 1.6, 0.6, 0.38)
    return
  }
  // two sofas at a right angle round a table, an armchair facing them, a lamp in the corner
  const la = clamp(w - 3.2, 1.6, 2.8)
  const lb = clamp(d - 2.6, 1.4, 2.2)
  const ax = i.W + 1.15 + la / 2
  out.push(rug(ax - 0.1, i.N + 1.75, la + 1.0, 2.5))
  sofa(out, ax, i.N + 0.5, la, 's')
  sofa(out, i.W + 0.5, i.N + 1.3 + lb / 2, lb, 'e')
  roundTable(out, ax, i.N + 1.9, 0.8, 0.38)
  if (i.E - (ax + la / 2) >= 1.45 && !inDoorway(room, ax + la / 2 + 0.72, i.N + 2.05, 0.45)) sofa(out, ax + la / 2 + 0.72, i.N + 2.05, 0.9, 'w')
  lamp(out, i.W + 0.5, i.N + 0.5, 0, 1.22)
  cornerPlant(out, room, i.E - 0.4, i.N + 0.4)
  cornerPlant(out, room, i.E - 0.4, i.S - 0.4, 1, true)
}

function wellness(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = (room.x0 + room.x1) / 2
  const cz = (room.z0 + room.z1) / 2
  if (w >= 3 && d >= 2.4) {
    // a daybed along the front wall: an oak frame, a mattress, a pillow and a folded blanket
    const bx = i.E - 1.2
    const bz = i.S - 0.5
    out.push(box(bx, bz, 0, 2, 0.3, 0.9, OAK, 'wood', { r: 0.02 }))
    out.push(box(bx, bz, 0.3, 1.94, 0.14, 0.84, POT, 'fabric', { r: 0.06 }))
    out.push(box(bx + 0.66, bz, 0.42, 0.46, 0.1, 0.6, WHITE, 'fabric', { r: 0.05 }))
    out.push(box(bx - 0.62, bz, 0.44, 0.5, 0.05, 0.8, MIST, 'fabric', { r: 0.025 }))
  }
  if (w >= 4.6 && d >= 3.2) {
    // an armchair with a side table, and a yoga mat laid out on a rug, with a second one rolled up beside it
    out.push(rug(cx - 0.1, cz - 0.2, Math.min(2.8, w - 3), Math.min(1.8, d - 2.2), PALE))
    if (!inDoorway(room, i.W + 1.2, cz + 0.2, 0.45)) {
      sofa(out, i.W + 1.2, cz + 0.2, 0.9, 'e')
      roundTable(out, i.W + 1.2, cz - 0.62, 0.42, 0.5)
    }
    out.push(box(cx + 0.1, cz - 0.15, 0.02, 0.62, 0.012, 1.75, MAT_GREEN, 'matte', { r: 0.006, rot: Math.PI / 2 - 0.12 }))
    // a lying cylinder is placed by its middle: 8.5 cm up, which is its radius above the rug
    out.push(cyl(cx + 0.2, cz + 0.55, 0.085 - 0.31, 0.13, 0.62, MAT_GREEN, 'matte', { roll: Math.PI / 2 }))
  }
  if (w >= 2.4 && d >= 2.4) {
    cornerPlant(out, room, i.W + 0.4, i.S - 0.4)
    cornerPlant(out, room, i.E - 0.4, i.N + 0.4, 1, true)
  }
}

function library(out: Part[], room: Room, i: Inner) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = (room.x0 + room.x1) / 2
  const cz = (room.z0 + room.z1) / 2
  // a low oak bookcase along the west wall: two shelves of books inside it and a row standing on top
  const bl = clamp(d - 1.2, 0, 5)
  if (bl >= 1 && w >= 2) {
    const bx = i.W + 0.18
    const z0 = cz - bl / 2
    out.push(box(i.W + 0.01, cz, 0, 0.02, 0.94, bl, OAK, 'wood'))
    for (const y of [0.04, 0.48, 0.92]) out.push(box(bx, cz, y, 0.36, 0.025, bl, OAK, 'wood'))
    const bays = Math.max(1, Math.round(bl / 0.95))
    for (let k = 0; k <= bays; k++) out.push(box(bx, z0 + (bl * k) / bays, 0, 0.36, 0.94, 0.03, OAK, 'wood'))
    for (let k = 0; k < bays; k++) {
      const a = z0 + (bl * k) / bays + 0.03
      const b = z0 + (bl * (k + 1)) / bays - 0.03
      books(out, bx + 0.02, a, b, 0.945, k * 3 + 1 + room.x0)
      books(out, bx + 0.02, a, b, 0.505, k * 3 + 2 + room.x0)
      // the bottom shelf holds magazine boxes
      for (let m = 0; m < 3; m++) out.push(box(bx + 0.02, a + 0.1 + m * 0.2, 0.065, 0.26, 0.3, 0.16, [PALE, MIST, POT][(k + m) % 3], 'matte', { r: 0.006 }))
    }
  }
  if (w >= 4 && d >= 3.2) {
    // a reading table running north to south, chairs down both sides, a lamp at each end
    const tl = clamp(d - 1.9, 1.2, 3)
    const tx = cx + 0.7
    const tz = cz + 0.15
    out.push(rug(tx, tz, 2.7, tl + 0.8))
    table(out, tx, tz, 1, tl)
    const n = clamp(Math.floor(tl / 0.7), 1, 4)
    for (let k = 0; k < n; k++) {
      const z = tz + (k - (n - 1) / 2) * (tl / n)
      sideChair(out, tx - 0.8, z, 'e', MIST)
      sideChair(out, tx + 0.8, z, 'w', MIST)
    }
    for (const s of tl >= 2 ? [-1, 1] : [0]) lamp(out, tx, tz + s * (tl / 2 - 0.35), 0.74, 0.44, 0.2)
    // a few books left open on the table
    out.push(box(tx - 0.22, tz + 0.1, 0.74, 0.3, 0.02, 0.22, BOOKS[4], 'matte', { rot: 0.2 }))
    out.push(box(tx + 0.2, tz - 0.25, 0.74, 0.22, 0.03, 0.16, BOOKS[0], 'matte', { rot: -0.3 }))
    if (i.E - (tx + 1.05) >= 1.1 && d >= 3.6 && !inDoorway(room, i.E - 0.52, i.S - 0.8, 0.45)) sofa(out, i.E - 0.52, i.S - 0.8, 0.9, 'w')
  }
  if (w >= 2.4 && d >= 2.4) cornerPlant(out, room, i.E - 0.4, i.N + 0.4, 0.85)
}

export function furnish(room: Room): Part[] {
  const out: Part[] = []
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  // a cupboard-sized room is left empty rather than stuffed
  if (w < 1.8 || d < 1.8) return out
  const i = inner(room)
  switch (room.kind) {
    case 'open':
      openOffice(out, room, i)
      break
    case 'meeting':
      out.push(...meetingRoom(room, i))
      break
    case 'kitchen':
      kitchen(out, room, i)
      break
    case 'bath':
      bath(out, i)
      break
    case 'reception':
      reception(out, room, i)
      break
    case 'hall':
      hall(out, room, i)
      break
    case 'booth':
      booths(out, room, i)
      break
    case 'utility':
      utility(out, room, i)
      break
    case 'lounge':
      lounge(out, room, i)
      break
    case 'wellness':
      wellness(out, room, i)
      break
    case 'library':
      library(out, room, i)
      break
  }
  return out
}
