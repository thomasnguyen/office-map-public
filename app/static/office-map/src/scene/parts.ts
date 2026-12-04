// The model is built from small parts (a chair leg, a cushion, a pane of glass) that are merged into a few
// meshes per room: one per finish. A room with sixty parts still costs five draw calls, so the furniture can
// carry believable detail and the scene stays fast. Colour rides on the vertices; the finish decides the shine.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toWorldX, toWorldZ } from '../data/office'
import { surfaceSize, tintFor, type Surface } from './materials'

/** matte: card and laminate. satin: lacquer, porcelain, screens. metal: legs and frames. wood, fabric and paint carry a texture. */
export type Finish = 'matte' | 'satin' | 'metal' | 'wood' | 'fabric' | 'leaf' | 'glass' | 'paint'
export const FINISHES: Finish[] = ['matte', 'satin', 'metal', 'wood', 'fabric', 'leaf', 'glass', 'paint']

export interface Part {
  k: 'box' | 'cyl' | 'ball'
  /** plan metres (the same space rooms are drawn in): the part's centre */
  x: number
  z: number
  /** height of its underside above the floor */
  y: number
  /** size along x, up, and along z. A cylinder stands upright: sx and sz are its diameters */
  sx: number
  sy: number
  sz: number
  c: string
  f: Finish
  /** box: corner radius in metres */
  r?: number
  /** turn about the vertical axis, radians (anticlockwise seen from above) */
  rot?: number
  /** lean about the part's own x axis, radians: a chair back, a propped screen */
  tilt?: number
  /** lean about the part's own z axis */
  roll?: number
  /** cyl: top radius as a share of the bottom one (a pot is 1.25, a lamp shade 0.7) */
  taper?: number
}

type Opt = Partial<Pick<Part, 'r' | 'rot' | 'tilt' | 'roll' | 'taper'>>
export const box = (x: number, z: number, y: number, sx: number, sy: number, sz: number, c: string, f: Finish = 'matte', o: Opt = {}): Part => ({ k: 'box', x, z, y, sx, sy, sz, c, f, ...o })
export const cyl = (x: number, z: number, y: number, d: number, h: number, c: string, f: Finish = 'matte', o: Opt & { dz?: number } = {}): Part => ({ k: 'cyl', x, z, y, sx: d, sy: h, sz: o.dz ?? d, c, f, ...o })
export const ball = (x: number, z: number, y: number, sx: number, sy: number, sz: number, c: string, f: Finish = 'matte', o: Opt = {}): Part => ({ k: 'ball', x, z, y, sx, sy, sz, c, f, ...o })

/** turn a point about a centre, for furniture that is laid out facing north and then turned to face its wall */
export function turn(parts: Part[], cx: number, cz: number, quarter: number): Part[] {
  const q = ((quarter % 4) + 4) % 4
  if (!q) return parts
  const a = (q * Math.PI) / 2
  const cos = Math.round(Math.cos(a))
  const sin = Math.round(Math.sin(a))
  return parts.map((p) => {
    const dx = p.x - cx
    const dz = p.z - cz
    // plan z runs towards the viewer, so a quarter turn seen from above maps (dx, dz) to (dz, -dx)
    return { ...p, x: cx + dx * cos + dz * sin, z: cz - dx * sin + dz * cos, rot: (p.rot ?? 0) + a }
  })
}

const TEXTURED: Partial<Record<Finish, Surface>> = { wood: 'birch', fabric: 'fabric', paint: 'paint' }

const cache = new Map<string, THREE.BufferGeometry>()
function base(p: Part): THREE.BufferGeometry {
  const key = p.k === 'box' ? `b:${p.sx.toFixed(3)}:${p.sy.toFixed(3)}:${p.sz.toFixed(3)}:${p.r ?? 0}` : p.k === 'cyl' ? `c:${p.taper ?? 1}:${p.sx > 0.5 ? 2 : p.sx > 0.12 ? 1 : 0}` : 'ball'
  let g = cache.get(key)
  if (g) return g
  if (p.k === 'box') {
    const r = Math.min(p.r ?? 0, p.sx / 2, p.sy / 2, p.sz / 2)
    g = r > 0.004 ? new RoundedBoxGeometry(p.sx, p.sy, p.sz, r < 0.03 ? 1 : r < 0.09 ? 2 : 3, r) : new THREE.BoxGeometry(p.sx, p.sy, p.sz).toNonIndexed()
  } else if (p.k === 'cyl') {
    g = new THREE.CylinderGeometry(0.5 * (p.taper ?? 1), 0.5, 1, p.sx > 0.5 ? 40 : p.sx > 0.12 ? 22 : 10).toNonIndexed()
  } else {
    g = new THREE.SphereGeometry(0.5, 20, 14).toNonIndexed()
  }
  cache.set(key, g)
  return g
}

const m4 = new THREE.Matrix4()
const quat = new THREE.Quaternion()
const euler = new THREE.Euler()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()
const col = new THREE.Color()

/** one geometry per finish, in the floor's own space (plan metres moved to the model's centre) */
export function mergeParts(parts: Part[]): Partial<Record<Finish, THREE.BufferGeometry>> {
  const out: Partial<Record<Finish, THREE.BufferGeometry>> = {}
  for (const f of FINISHES) {
    const mine = parts.filter((p) => p.f === f)
    if (!mine.length) continue
    const surface = TEXTURED[f]
    const size = surface ? surfaceSize(surface) : 1
    let n = 0
    const geos: THREE.BufferGeometry[] = []
    for (const p of mine) {
      const g = base(p).clone()
      euler.set(p.tilt ?? 0, p.rot ?? 0, p.roll ?? 0, 'YXZ')
      quat.setFromEuler(euler)
      pos.set(toWorldX(p.x), p.y + p.sy / 2, toWorldZ(p.z))
      if (p.k === 'box') scl.set(1, 1, 1)
      else scl.set(p.sx, p.sy, p.sz)
      // applyMatrix4 carries the normals through the stretch, so balls and cylinders stay smooth
      g.applyMatrix4(m4.compose(pos, quat, scl))
      geos.push(g)
      n += g.attributes.position.count
    }
    const position = new Float32Array(n * 3)
    const normal = new Float32Array(n * 3)
    const uv = new Float32Array(n * 2)
    const color = new Float32Array(n * 3)
    let at = 0
    mine.forEach((p, i) => {
      const g = geos[i]
      const gp = g.attributes.position
      const gn = g.attributes.normal
      if (surface) col.copy(tintFor(surface, p.c))
      else col.set(p.c)
      for (let v = 0; v < gp.count; v++) {
        const x = gp.getX(v)
        const y = gp.getY(v)
        const z = gp.getZ(v)
        const nx = gn.getX(v)
        const ny = gn.getY(v)
        const nz = gn.getZ(v)
        position.set([x, y, z], (at + v) * 3)
        normal.set([nx, ny, nz], (at + v) * 3)
        color.set([col.r, col.g, col.b], (at + v) * 3)
        // the texture repeats in metres on every face, whichever way the part is turned
        const ax = Math.abs(nx)
        const ay = Math.abs(ny)
        const az = Math.abs(nz)
        if (ay >= ax && ay >= az) uv.set([x / size, z / size], (at + v) * 2)
        else if (ax >= az) uv.set([z / size, y / size], (at + v) * 2)
        else uv.set([x / size, y / size], (at + v) * 2)
      }
      at += gp.count
      g.dispose()
    })
    const merged = new THREE.BufferGeometry()
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3))
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3))
    merged.computeBoundingSphere()
    out[f] = merged
  }
  return out
}
