// What the model stands on, and the drawing conventions around it: the cutting mat with its metre grid, a white
// base board under the building, the plan's width written in front of it the way a drawing does, and, when the
// floors are lifted apart, fine dashed lines joining their corners.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { PLAN_D, PLAN_W, WALL_H } from '../data/office'
import { useStore } from '../store'
import { softBoxTexture } from './materials'
import { damp, lift, ruler, setTransparent, stir, xray } from './motion'
import { TUNE } from './tune'

/** how thick a floor plate is */
export const SLAB = 0.2
/** the mat's surface, below the floor plate and the base board */
export const MAT_Y = -SLAB - 0.11
const INK = '#506a92'
// wide enough that the mat, not the page behind it, is what shows around the model from every angle
const SHEET_W = PLAN_W + 320
const SHEET_D = PLAN_D + 320

/** the cutting mat the model sits on: a pale blue sheet with a metre grid, every fifth line stronger */
function Sheet() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 500
    const g = c.getContext('2d')!
    g.clearRect(0, 0, 500, 500)
    g.strokeStyle = 'rgba(255,255,255,0.1)'
    g.lineWidth = 2
    for (let i = 1; i < 5; i++) {
      g.beginPath()
      g.moveTo(i * 100, 0)
      g.lineTo(i * 100, 500)
      g.moveTo(0, i * 100)
      g.lineTo(500, i * 100)
      g.stroke()
    }
    g.strokeStyle = 'rgba(255,255,255,0.5)'
    g.lineWidth = 4
    g.strokeRect(0, 0, 500, 500)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    // one tile is five metres; the grid is laid out from the building's corner, so the outside walls land on its lines
    t.repeat.set(SHEET_W / 5, SHEET_D / 5)
    t.offset.set(1 - (((SHEET_W - PLAN_W) / 10) % 1), 1 - (((SHEET_D - PLAN_D) / 10) % 1))
    t.anisotropy = 16
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [PLAN_W, PLAN_D])
  // a pool of light under the model: the mat is brightest where the office stands and deepens towards its edges
  const pool = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    r.addColorStop(0, 'rgba(255,255,255,0.3)')
    r.addColorStop(0.42, 'rgba(255,255,255,0.12)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const grid = useRef<THREE.MeshBasicMaterial>(null)
  const shade = useRef<THREE.MeshBasicMaterial>(null)
  const closeUp = useStore((s) => !!s.focus)
  const quiet = useRef(0)
  useFrame((_, dt) => {
    // in a close-up the grid steps back by a third, and in the two-floor x-ray by more, so the model is what you read
    const to = closeUp ? 1 : 0
    if (Math.abs(quiet.current - to) < 0.004) quiet.current = to
    else {
      quiet.current = damp(quiet.current, to, 8, dt)
      stir()
    }
    if (grid.current) grid.current.opacity = (1 - 0.45 * quiet.current) * (1 - 0.85 * xray.v)
    if (shade.current) shade.current.opacity = TUNE.boardShadow * (1 - xray.v)
  })
  const w = SHEET_W
  const d = SHEET_D
  return (
    <group rotation-x={-Math.PI / 2} position={[0, MAT_Y, 0]}>
      <mesh receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#a9bfdd" roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[PLAN_W * 3.9, PLAN_D * 5.2]} />
        <meshBasicMaterial map={pool} transparent depthWrite={false} />
      </mesh>
      {/* the board's contact shadow: soft, a little down-sun (the sun is front left), so the model sits on the mat */}
      <mesh position={[0.6, 0.5, 0.003]}>
        <planeGeometry args={[(PLAN_W + BOARD * 2 + 0.5) / 0.6, (PLAN_D + BOARD * 2 + 0.5) / 0.6]} />
        <meshBasicMaterial ref={shade} map={softBoxTexture()} color="#1b2a4a" transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial ref={grid} map={tex} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

/** how far the base board stands out past the building on every side, metres */
export const BOARD = 0.55
/** how far in front of the plan the ruler's "20 m" ends (the ruler sits BOARD + 0.9 out, its label 0.56 beyond) */
export const RULER_FRONT = BOARD + 0.9 + 0.56 + 0.35

/**
 * The white board the model is mounted on, a step wider than the building, standing on a recessed foot so a fine
 * dark line runs under its edge: the board reads as a made thing lying on the mat. In the x-ray it steps back.
 */
function Board() {
  const top = useMemo(() => new RoundedBoxGeometry(PLAN_W + BOARD * 2, 0.08, PLAN_D + BOARD * 2, 2, 0.012), [PLAN_W, PLAN_D])
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!group.current) return
    const o = 1 - 0.84 * xray.v
    for (const c of group.current.children) {
      const mesh = c as THREE.Mesh
      const m = mesh.material as THREE.MeshStandardMaterial
      m.opacity = o
      setTransparent(m, o < 0.995)
      m.depthWrite = o > 0.6
      mesh.castShadow = o > 0.5
    }
  })
  return (
    <group ref={group}>
      <mesh geometry={top} position={[0, MAT_Y + 0.07, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#fbfcfd" roughness={0.9} />
      </mesh>
      <mesh position={[0, MAT_Y + 0.015, 0]} castShadow>
        <boxGeometry args={[PLAN_W + BOARD * 2 - 0.14, 0.03, PLAN_D + BOARD * 2 - 0.14]} />
        <meshStandardMaterial color="#8c99ad" roughness={1} />
      </mesh>
    </group>
  )
}

const metres = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} m`

function label(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 112
  const g = c.getContext('2d')!
  g.font = '600 64px "Inter Variable", Inter, system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = INK
  g.fillText(text, 160, 60)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

/**
 * The plan's width, drawn on the mat in front of the model as a dimension line with a tick every metre: the one
 * scale cue. It is there for the overview and steps away for a close-up or the two-floor x-ray.
 */
function Dimension() {
  const group = useRef<THREE.Group>(null)
  const closeUp = useStore((s) => !!s.focus)
  const shown = useRef(0)
  const OFF = BOARD + 0.9
  const { lines, wide } = useMemo(() => {
    const pos: number[] = []
    const bar = (x: number, z: number, sx: number, sz: number) => {
      const x0 = x - sx / 2
      const x1 = x + sx / 2
      const z0 = z - sz / 2
      const z1 = z + sz / 2
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0)
    }
    const T = 0.026
    const zf = PLAN_D / 2 + OFF
    bar(0, zf, PLAN_W, T)
    for (let i = 0; i <= Math.round(PLAN_W); i++) {
      const end = i === 0 || i === Math.round(PLAN_W)
      bar(-PLAN_W / 2 + i, zf, T, end ? 0.5 : i % 5 === 0 ? 0.28 : 0.12)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return { lines: g, wide: label(metres(PLAN_W)) }
  }, [PLAN_W, PLAN_D])
  useFrame((_, dt) => {
    if (!group.current) return
    // (and not where it would run under the floor tabs or off the map's bottom edge: see the camera's overview)
    const to = closeUp || !ruler.fits ? 0 : 1
    if (Math.abs(shown.current - to) < 0.02) shown.current = to
    else {
      shown.current = damp(shown.current, to, 16, dt)
      stir()
    }
    const o = 0.62 * shown.current * (1 - xray.v)
    group.current.visible = o > 0.01
    for (const m of group.current.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o
  })
  return (
    <group ref={group} position={[0, MAT_Y + 0.006, 0]}>
      <mesh geometry={lines}>
        <meshBasicMaterial color={INK} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, PLAN_D / 2 + OFF + 0.56]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.8, 0.63]} />
        <meshBasicMaterial map={wide} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

/** with the floors lifted apart, a fine dashed line joins each corner to the one below: one building, opened up */
function Risers() {
  const group = useRef<THREE.Group>(null)
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 32
    const g = c.getContext('2d')!
    g.clearRect(0, 0, 4, 32)
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 4, 19)
    const t = new THREE.CanvasTexture(c)
    t.wrapT = THREE.RepeatWrapping
    return t
  }, [])
  const corners: [number, number][] = [
    [-PLAN_W / 2, -PLAN_D / 2],
    [PLAN_W / 2, -PLAN_D / 2],
    [-PLAN_W / 2, PLAN_D / 2],
    [PLAN_W / 2, PLAN_D / 2],
  ]
  useFrame(() => {
    const g = group.current
    if (!g) return
    // from the top of the lower walls to the underside of the upper floor plate
    const h = lift.y - SLAB - WALL_H - 0.06
    g.visible = h > 0.4
    if (!g.visible) return
    tex.repeat.set(1, h / 0.34)
    for (const m of g.children) {
      m.scale.y = h
      m.position.y = WALL_H + 0.06 + h / 2
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - 0.6 * xray.v)
    }
  })
  return (
    <group ref={group} visible={false}>
      {corners.map(([x, z], i) => (
        <mesh key={i} position={[x, 0, z]}>
          <boxGeometry args={[0.035, 1, 0.035]} />
          <meshBasicMaterial color="#7f93b3" map={tex} alphaMap={tex} transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export function Ground() {
  return (
    <>
      <Sheet />
      <Board />
      <Dimension />
      <Risers />
    </>
  )
}
