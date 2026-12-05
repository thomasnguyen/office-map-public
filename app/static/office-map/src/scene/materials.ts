// Textures and geometry for the model's surfaces. The seven textures were generated with OpenAI image generation
// (through the Codex CLI) and made tileable by app/proof/15-textures.mjs. Each is 512 px and repeats in metres,
// so a desk top and a 9 m floor show the same grain size.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { RoomKind } from '../data/office'
import { wake } from './motion'
import type { Finish } from './parts'
import birchUrl from './textures/birch-top.webp'
import carpetUrl from './textures/carpet.webp'
import fabricUrl from './textures/fabric.webp'
import tileUrl from './textures/floor-tile.webp'
import oakUrl from './textures/oak-floor.webp'
import terrazzoUrl from './textures/terrazzo.webp'
import paintUrl from './textures/wall-paint.webp'

export type Surface = 'carpet' | 'oak' | 'tile' | 'terrazzo' | 'birch' | 'fabric' | 'paint'

/** metres one repeat of the texture covers, its average colour (so a tint lands on the palette value), and how matte it is */
const SURFACES: Record<Surface, { url: string; size: number; mean: [number, number, number]; roughness: number }> = {
  carpet: { url: carpetUrl, size: 1.5, mean: [0.95, 0.95, 0.95], roughness: 1 },
  oak: { url: oakUrl, size: 1.6, mean: [0.96, 0.945, 0.915], roughness: 0.72 },
  tile: { url: tileUrl, size: 1.2, mean: [0.93, 0.95, 0.958], roughness: 0.5 },
  terrazzo: { url: terrazzoUrl, size: 1.8, mean: [0.95, 0.945, 0.935], roughness: 0.6 },
  birch: { url: birchUrl, size: 1.4, mean: [0.905, 0.85, 0.755], roughness: 0.62 },
  fabric: { url: fabricUrl, size: 0.7, mean: [0.93, 0.93, 0.93], roughness: 1 },
  paint: { url: paintUrl, size: 1.2, mean: [0.985, 0.985, 0.985], roughness: 0.94 },
}

const loaded = new Map<Surface, THREE.Texture>()
const loader = new THREE.TextureLoader()

export function surfaceMap(s: Surface): THREE.Texture {
  let t = loaded.get(s)
  if (!t) {
    // the map draws only when asked: a texture that arrives after the first frame asks for one
    t = loader.load(SURFACES[s].url, () => wake())
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    loaded.set(s, t)
  }
  return t
}

export const surfaceRoughness = (s: Surface) => SURFACES[s].roughness
export const surfaceSize = (s: Surface) => SURFACES[s].size

/** the material colour that, multiplied by the texture, averages out to `want` */
export function tintFor(s: Surface, want: string): THREE.Color {
  const c = new THREE.Color(want)
  const m = new THREE.Color().setRGB(...SURFACES[s].mean, THREE.SRGBColorSpace)
  return c.setRGB(Math.min(1, c.r / m.r), Math.min(1, c.g / m.g), Math.min(1, c.b / m.b))
}

export const FLOOR_SURFACE: Record<RoomKind, Surface> = {
  open: 'carpet',
  meeting: 'carpet',
  booth: 'carpet',
  library: 'carpet',
  wellness: 'carpet',
  kitchen: 'oak',
  reception: 'oak',
  lounge: 'oak',
  bath: 'tile',
  utility: 'tile',
  hall: 'terrazzo',
}

// ---------- finishes: one material per finish, colour on the vertices (see parts.ts) ----------

/** how see-through a pane is before anything fades it */
export const GLASS_OPACITY = 0.1

export function finishMaterial(f: Finish): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true })
  if (f === 'matte') m.roughness = 0.86
  else if (f === 'satin') m.roughness = 0.36
  else if (f === 'metal') {
    m.roughness = 0.4
    m.metalness = 0.3
  } else if (f === 'leaf') m.roughness = 0.74
  else if (f === 'wood') {
    m.map = surfaceMap('birch')
    m.roughness = surfaceRoughness('birch')
  } else if (f === 'fabric') {
    m.map = surfaceMap('fabric')
    m.roughness = 1
  } else if (f === 'paint') {
    m.map = surfaceMap('paint')
    m.roughness = surfaceRoughness('paint')
  } else {
    // glass: a clear sheet that picks up the sky. It never writes depth, so what is behind it still draws
    m.roughness = 0.05
    m.transparent = true
    m.opacity = GLASS_OPACITY
    m.depthWrite = false
    m.envMapIntensity = 1.5
  }
  return m
}

// ---------- soft shadows drawn as pictures (no light, no shadow map): white with alpha, tinted by the material ----------

let softBox: THREE.CanvasTexture | null = null
/** a rectangle with a blurred edge: the middle 60% is solid, the rest falls away */
export function softBoxTexture(): THREE.CanvasTexture {
  if (softBox) return softBox
  const S = 128
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  g.filter = 'blur(11px)'
  g.fillStyle = '#ffffff'
  g.fillRect(S * 0.2, S * 0.2, S * 0.6, S * 0.6)
  softBox = new THREE.CanvasTexture(c)
  return softBox
}

let softDot: THREE.CanvasTexture | null = null
/** a round spot, darkest in the middle */
export function softDotTexture(): THREE.CanvasTexture {
  if (softDot) return softDot
  const S = 64
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.45, 'rgba(255,255,255,0.62)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, S, S)
  softDot = new THREE.CanvasTexture(c)
  return softDot
}

// ---------- geometry ----------

/** rewrite UVs so the texture repeats every `size` metres on every face, whatever the box's proportions */
function worldUVs(g: THREE.BufferGeometry, size: number, ox = 0, oy = 0, oz = 0) {
  const pos = g.attributes.position
  const nor = g.attributes.normal
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + ox
    const y = pos.getY(i) + oy
    const z = pos.getZ(i) + oz
    const ax = Math.abs(nor.getX(i))
    const ay = Math.abs(nor.getY(i))
    const az = Math.abs(nor.getZ(i))
    if (ay >= ax && ay >= az) uv.setXY(i, x / size, z / size)
    else if (ax >= az) uv.setXY(i, z / size, y / size)
    else uv.setXY(i, x / size, y / size)
  }
  uv.needsUpdate = true
  return g
}

const boxes = new Map<string, THREE.BufferGeometry>()

/** a box, optionally with soft corners, shared between every mesh of the same size */
export function boxGeometry(sx: number, sy: number, sz: number, radius = 0, uvSize = 1): THREE.BufferGeometry {
  // a 2 cm bevel is one chamfer; a sofa's soft edge gets a second segment
  const key = `${sx.toFixed(3)}:${sy.toFixed(3)}:${sz.toFixed(3)}:${radius}:${uvSize}`
  let g = boxes.get(key)
  if (!g) {
    const r = Math.min(radius, sx / 2, sy / 2, sz / 2)
    g = r > 0.005 ? new RoundedBoxGeometry(sx, sy, sz, r < 0.03 ? 1 : 2, r) : new THREE.BoxGeometry(sx, sy, sz)
    worldUVs(g, uvSize)
    boxes.set(key, g)
  }
  return g
}

/** a room's floor: a flat sheet whose texture lines up with its neighbours' (UVs come from plan metres) */
export function floorGeometry(w: number, d: number, cx: number, cz: number, uvSize: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d)
  g.rotateX(-Math.PI / 2)
  return worldUVs(g, uvSize, cx, 0, cz)
}
