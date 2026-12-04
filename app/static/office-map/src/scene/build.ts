// Plan data to boxes. Walls come from room edges (each room owns the inner half of a shared wall, so two
// neighbours make one full wall with no overlapping faces); openings cut gaps; furniture follows room kind.
import { OPENINGS, PLAN_D, PLAN_W, ROOMS, type FloorId, type Room } from '../data/office'

export interface Box {
  /** plan-space centre */
  x: number
  z: number
  /** bottom height */
  y: number
  sx: number
  sy: number
  sz: number
  c: string
  room?: string
  /** corner radius in metres: soft furniture and plants are not sharp boxes */
  r?: number
}

const T = 0.2

export function buildWalls(floor: FloorId): Box[] {
  const out: Box[] = []
  const ops = OPENINGS.filter((o) => o.floor === floor)
  for (const room of ROOMS.filter((r) => r.floor === floor)) {
    const thN = room.z0 === 0 ? T : T / 2
    const thS = room.z1 === PLAN_D ? T : T / 2
    const thW = room.x0 === 0 ? T : T / 2
    const thE = room.x1 === PLAN_W ? T : T / 2
    const edges = [
      { axis: 'x' as const, c: room.z0, a: room.x0, b: room.x1, inward: 1, th: thN },
      { axis: 'x' as const, c: room.z1, a: room.x0, b: room.x1, inward: -1, th: thS },
      { axis: 'z' as const, c: room.x0, a: room.z0 + thN, b: room.z1 - thS, inward: 1, th: thW },
      { axis: 'z' as const, c: room.x1, a: room.z0 + thN, b: room.z1 - thS, inward: -1, th: thE },
    ]
    for (const e of edges) {
      const gaps = ops
        .filter((o) => o.axis === e.axis && Math.abs((e.axis === 'x' ? o.z : o.x) - e.c) < 1e-3)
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
        if (s1 - s0 < 0.05) continue
        const across = e.c + (e.inward * e.th) / 2
        if (e.axis === 'x') out.push({ x: (s0 + s1) / 2, z: across, y: 0, sx: s1 - s0, sy: 0, sz: e.th, c: '', room: room.id })
        else out.push({ x: across, z: (s0 + s1) / 2, y: 0, sx: e.th, sy: 0, sz: s1 - s0, c: '', room: room.id })
      }
    }
  }
  return out
}

// ---------- furniture ----------

const WOOD = '#e4d5bd'
const WHITE = '#fbfbf9'
const DARK = '#8792a5'
const FABRIC = '#b7c3d1'
const SOFA = '#c9d2dd'
const GREEN = '#7db07a'
const POT = '#efece6'
const PORCELAIN = '#fbfbfa'
const STEEL = '#c6ccd4'

type Face = 'n' | 's' | 'e' | 'w'

function chair(out: Box[], x: number, z: number, face: Face, c = DARK) {
  out.push({ x, z, y: 0, sx: 0.08, sy: 0.4, sz: 0.08, c: STEEL })
  out.push({ x, z, y: 0.4, sx: 0.48, sy: 0.08, sz: 0.48, c, r: 0.035 })
  const back = 0.22
  const bx = face === 'e' ? -back : face === 'w' ? back : 0
  const bz = face === 's' ? -back : face === 'n' ? back : 0
  const thinX = face === 'e' || face === 'w'
  out.push({ x: x + bx, z: z + bz, y: 0.47, sx: thinX ? 0.06 : 0.46, sy: 0.42, sz: thinX ? 0.46 : 0.06, c })
}

function table(out: Box[], x: number, z: number, sx: number, sz: number, c = WOOD, h = 0.74) {
  out.push({ x, z, y: 0, sx: Math.min(0.5, sx * 0.4), sy: h - 0.05, sz: Math.min(0.5, sz * 0.4), c: STEEL })
  out.push({ x, z, y: h - 0.05, sx, sy: 0.05, sz, c })
}

function plant(out: Box[], x: number, z: number, s = 1) {
  out.push({ x, z, y: 0, sx: 0.36 * s, sy: 0.38 * s, sz: 0.36 * s, c: POT, r: 0.05 * s })
  out.push({ x, z, y: 0.36 * s, sx: 0.58 * s, sy: 0.62 * s, sz: 0.58 * s, c: GREEN, r: 0.24 * s })
}

function sofa(out: Box[], x: number, z: number, len: number, face: Face) {
  const alongX = face === 'n' || face === 's'
  const sx = alongX ? len : 0.85
  const sz = alongX ? 0.85 : len
  out.push({ x, z, y: 0, sx, sy: 0.42, sz, c: SOFA, r: 0.1 })
  const off = 0.32
  const bx = face === 'e' ? -off : face === 'w' ? off : 0
  const bz = face === 's' ? -off : face === 'n' ? off : 0
  out.push({ x: x + bx, z: z + bz, y: 0.42, sx: alongX ? len : 0.2, sy: 0.35, sz: alongX ? 0.2 : len, c: SOFA, r: 0.08 })
}

function pod(out: Box[], cx: number, cz: number) {
  // four desks, two facing two, with a low divider
  for (const dx of [-0.7, 0.7]) {
    for (const dz of [-0.38, 0.38]) {
      out.push({ x: cx + dx, z: cz + dz, y: 0.7, sx: 1.34, sy: 0.04, sz: 0.72, c: WHITE })
      out.push({ x: cx + dx, z: cz + dz * 1.15, y: 0.74, sx: 0.5, sy: 0.32, sz: 0.04, c: DARK })
      chair(out, cx + dx, cz + dz * 2.25, dz < 0 ? 's' : 'n', FABRIC)
    }
  }
  out.push({ x: cx, z: cz, y: 0, sx: 2.7, sy: 0.7, sz: 0.06, c: WOOD })
  out.push({ x: cx, z: cz, y: 0.74, sx: 2.7, sy: 0.3, sz: 0.04, c: '#dfe6ec' })
}

export function furnish(room: Room): Box[] {
  const out: Box[] = []
  const { x0, z0, x1, z1 } = room
  const w = x1 - x0
  const d = z1 - z0
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2

  switch (room.kind) {
    case 'open': {
      const cols = Math.max(1, Math.floor((w - 1) / 3.6))
      const rows = Math.max(1, Math.floor((d - 1) / 3.1))
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) pod(out, cx + (i - (cols - 1) / 2) * 3.6 + 0.6, cz + (j - (rows - 1) / 2) * 3.4 - 0.3)
      plant(out, x1 - 0.5, z0 + 0.5)
      plant(out, x0 + 0.5, z0 + 0.5, 0.8)
      break
    }
    case 'meeting': {
      const long = w >= d
      const tl = (long ? w : d) - 2.4
      const tw = Math.min(1.3, (long ? d : w) - 2.4)
      table(out, cx, cz, long ? tl : tw, long ? tw : tl)
      const n = Math.max(2, Math.floor(tl / 0.85))
      for (let i = 0; i < n; i++) {
        const along = (i - (n - 1) / 2) * 0.85
        if (long) {
          chair(out, cx + along, cz - tw / 2 - 0.35, 's')
          chair(out, cx + along, cz + tw / 2 + 0.35, 'n')
        } else {
          chair(out, cx - tw / 2 - 0.35, cz + along, 'e')
          chair(out, cx + tw / 2 + 0.35, cz + along, 'w')
        }
      }
      // screen on the far wall
      if (long) out.push({ x: x1 - 0.16, z: cz, y: 0.55, sx: 0.06, sy: 0.7, sz: 1.3, c: '#66728a' })
      else out.push({ x: cx, z: z0 + 0.16, y: 0.55, sx: 1.4, sy: 0.7, sz: 0.06, c: '#66728a' })
      plant(out, x0 + 0.45, z1 - 0.45, 0.8)
      break
    }
    case 'kitchen': {
      out.push({ x: cx, z: z0 + 0.42, y: 0, sx: w - 0.6, sy: 0.9, sz: 0.65, c: WHITE })
      out.push({ x: cx, z: z0 + 0.42, y: 0.9, sx: w - 0.6, sy: 0.04, sz: 0.67, c: '#a3adba' })
      out.push({ x: x0 + 0.55, z: z0 + 1.35, y: 0, sx: 0.75, sy: 1.25, sz: 0.7, c: STEEL, r: 0.04 })
      table(out, cx + 0.3, cz + 0.5, 2.4, 1.0)
      for (const dx of [-0.8, 0, 0.8]) {
        chair(out, cx + 0.3 + dx, cz + 0.5 - 0.85, 's', WOOD)
        chair(out, cx + 0.3 + dx, cz + 0.5 + 0.85, 'n', WOOD)
      }
      plant(out, x1 - 0.5, z1 - 0.5, 0.8)
      break
    }
    case 'bath': {
      const stalls = Math.floor((w - 0.3) / 1.0)
      for (let i = 0; i < stalls; i++) {
        const sx = x0 + 0.25 + i * 1.0 + 0.5
        out.push({ x: sx, z: z1 - 0.45, y: 0, sx: 0.4, sy: 0.42, sz: 0.62, c: PORCELAIN, r: 0.1 })
        if (i > 0) out.push({ x: sx - 0.5, z: z1 - 0.7, y: 0.05, sx: 0.05, sy: 1.15, sz: 1.3, c: '#d9e4ea' })
      }
      out.push({ x: x0 + 0.25 + stalls * 1.0, z: z1 - 0.7, y: 0.05, sx: 0.05, sy: 1.15, sz: 1.3, c: '#d9e4ea' })
      out.push({ x: x0 + 0.38, z: z0 + 1.3, y: 0, sx: 0.55, sy: 0.85, sz: 1.4, c: WHITE })
      for (const dz of [-0.35, 0.35]) out.push({ x: x0 + 0.38, z: z0 + 1.3 + dz, y: 0.85, sx: 0.36, sy: 0.08, sz: 0.36, c: PORCELAIN, r: 0.03 })
      break
    }
    case 'reception': {
      out.push({ x: x0 + 1.5, z: cz, y: 0, sx: 0.8, sy: 1.0, sz: 2.2, c: WOOD })
      chair(out, x0 + 0.75, cz, 'e')
      sofa(out, x1 - 0.7, cz + 0.3, 2.0, 'w')
      table(out, x1 - 1.6, cz + 0.3, 0.6, 0.6, WHITE, 0.4)
      plant(out, x0 + 0.5, z1 - 0.5)
      plant(out, x1 - 0.5, z0 + 0.5, 0.8)
      break
    }
    case 'hall': {
      for (let i = 0; i < 8; i++) out.push({ x: x0 + 3.9 + i * 0.2, z: z0 + 0.7, y: 0, sx: 0.2, sy: 0.16 * (i + 1), sz: 1.0, c: '#eceae5' })
      out.push({ x: x0 + 0.9, z: z0 + 0.8, y: 0, sx: 1.4, sy: 1.25, sz: 1.2, c: '#c9d0d9' })
      break
    }
    case 'booth': {
      out.push({ x: cx, z: (z0 + 1.2 + z1) / 2, y: 0, sx: 0.1, sy: 1.3, sz: z1 - z0 - 1.2, c: '#e9e7e2' })
      for (const bx of [x0 + w * 0.25, x0 + w * 0.75]) {
        table(out, bx, z1 - 0.55, 1.1, 0.55, WHITE)
        chair(out, bx, z1 - 1.2, 'n', FABRIC)
      }
      break
    }
    case 'utility': {
      out.push({ x: cx, z: z1 - 0.35, y: 0, sx: w - 0.8, sy: 1.2, sz: 0.45, c: '#dbd8d1' })
      out.push({ x: x0 + 1.2, z: cz - 0.3, y: 0, sx: 0.9, sy: 0.95, sz: 0.65, c: '#e5e7ea', r: 0.04 })
      if (w > 5) {
        out.push({ x: x1 - 0.6, z: z0 + 0.9, y: 0, sx: 0.65, sy: 1.25, sz: 0.9, c: '#66728a', r: 0.03 })
        out.push({ x: x1 - 1.45, z: z0 + 0.9, y: 0, sx: 0.65, sy: 1.25, sz: 0.9, c: '#66728a', r: 0.03 })
      }
      break
    }
    case 'lounge': {
      sofa(out, cx - 0.6, z0 + 0.75, 2.6, 's')
      sofa(out, x0 + 0.75, cz + 0.4, 2.0, 'e')
      table(out, cx - 0.3, cz + 0.2, 1.3, 0.8, WOOD, 0.42)
      plant(out, x1 - 0.5, z0 + 0.5)
      plant(out, x1 - 0.5, z1 - 0.5, 0.8)
      break
    }
    case 'wellness': {
      out.push({ x: x1 - 1.4, z: cz + 0.6, y: 0, sx: 2.0, sy: 0.45, sz: 0.95, c: '#e6dccd', r: 0.08 })
      chair(out, x0 + 1.4, cz + 0.4, 'e', SOFA)
      plant(out, x0 + 0.5, z1 - 0.5)
      plant(out, x1 - 0.5, z0 + 0.5, 0.8)
      break
    }
    case 'library': {
      out.push({ x: x0 + 0.3, z: cz + 0.6, y: 0, sx: 0.4, sy: 1.25, sz: d - 2.4, c: '#d6c4a6' })
      table(out, cx + 0.6, cz + 0.5, 1.0, 2.4)
      for (const dz of [-0.75, 0, 0.75]) {
        chair(out, cx + 0.6 - 0.8, cz + 0.5 + dz, 'e', FABRIC)
        chair(out, cx + 0.6 + 0.8, cz + 0.5 + dz, 'w', FABRIC)
      }
      plant(out, x1 - 0.5, z1 - 0.5, 0.8)
      break
    }
  }
  for (const b of out) b.room = room.id
  return out
}

// Floors are clean, cool near-whites: the only warm colour on a floor is the wash that says a room has open requests.
export const FLOOR_COLOR: Record<Room['kind'], string> = {
  open: '#f5f6f8',
  meeting: '#eef1f6',
  kitchen: '#f6f3ee',
  bath: '#e8f0f4',
  reception: '#f5f2ed',
  hall: '#f0f1f3',
  booth: '#eeeff5',
  utility: '#eef0f3',
  lounge: '#f6f2ec',
  wellness: '#ecf3ef',
  library: '#f1f1f0',
}
