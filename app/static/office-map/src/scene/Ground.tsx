// What the model stands on, and the drawing conventions around it: the cutting mat with its metre grid, a white
// base board under the building, the plan's two dimensions written beside it the way a drawing does, and, when
// the floors are lifted apart, fine dashed lines joining their corners.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { PLAN_D, PLAN_W, WALL_H } from '../data/office'
import { lift, setTransparent, xray } from './motion'

/** the mat's surface, below the floor plate and the base board */
export const MAT_Y = -0.42
const INK = '#5f7699'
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
    g.strokeStyle = 'rgba(255,255,255,0.16)'
    g.lineWidth = 2
    for (let i = 1; i < 5; i++) {
      g.beginPath()
      g.moveTo(i * 100, 0)
      g.lineTo(i * 100, 500)
      g.moveTo(0, i * 100)
      g.lineTo(500, i * 100)
      g.stroke()
    }
    g.strokeStyle = 'rgba(255,255,255,0.46)'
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
    r.addColorStop(0, 'rgba(255,255,255,0.55)')
    r.addColorStop(0.42, 'rgba(255,255,255,0.24)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const grid = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    // in the two-floor x-ray the grid steps back to half strength, so the pair is what you read
    if (grid.current) grid.current.opacity = 1 - 0.5 * xray.v
  })
  const w = SHEET_W
  const d = SHEET_D
  return (
    <group rotation-x={-Math.PI / 2} position={[0, MAT_Y, 0]}>
      <mesh receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#b9cde6" roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[PLAN_W * 3.9, PLAN_D * 5.2]} />
        <meshBasicMaterial map={pool} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial ref={grid} map={tex} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

/** the white board the model is mounted on, a step wider than the building. In the x-ray it steps back with the rest */
function Board() {
  const geo = useMemo(() => new RoundedBoxGeometry(PLAN_W + 1.5, 0.14, PLAN_D + 1.5, 3, 0.045), [PLAN_W, PLAN_D])
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (!mat.current || !mesh.current) return
    const o = 1 - 0.86 * xray.v
    mat.current.opacity = o
    setTransparent(mat.current, o < 0.995)
    mat.current.depthWrite = o > 0.6
    mesh.current.castShadow = o > 0.5
  })
  return (
    <mesh ref={mesh} geometry={geo} position={[0, MAT_Y + 0.07, 0]} castShadow receiveShadow>
      <meshStandardMaterial ref={mat} color="#f6f8fb" roughness={0.92} />
    </mesh>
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

/** the plan's width and depth, drawn on the mat as a dimension line with a tick every metre */
function Dimensions() {
  const group = useRef<THREE.Group>(null)
  const OFF = 1.55
  const { lines, wide, deep } = useMemo(() => {
    const pos: number[] = []
    const bar = (x: number, z: number, sx: number, sz: number) => {
      const x0 = x - sx / 2
      const x1 = x + sx / 2
      const z0 = z - sz / 2
      const z1 = z + sz / 2
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0)
    }
    const T = 0.03
    const zf = PLAN_D / 2 + OFF
    bar(0, zf, PLAN_W, T)
    for (let i = 0; i <= Math.round(PLAN_W); i++) {
      const end = i === 0 || i === Math.round(PLAN_W)
      bar(-PLAN_W / 2 + i, zf, T, end ? 0.56 : i % 5 === 0 ? 0.3 : 0.14)
    }
    const xr = PLAN_W / 2 + OFF
    bar(xr, 0, T, PLAN_D)
    for (let i = 0; i <= Math.round(PLAN_D); i++) {
      const end = i === 0 || i === Math.round(PLAN_D)
      bar(xr, -PLAN_D / 2 + i, end ? 0.56 : i % 5 === 0 ? 0.3 : 0.14, T)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return { lines: g, wide: label(metres(PLAN_W)), deep: label(metres(PLAN_D)) }
  }, [PLAN_W, PLAN_D])
  useFrame(() => {
    if (!group.current) return
    const o = 0.85 * (1 - xray.v)
    for (const m of group.current.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o
  })
  return (
    <group ref={group} position={[0, MAT_Y + 0.006, 0]}>
      <mesh geometry={lines}>
        <meshBasicMaterial color={INK} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, PLAN_D / 2 + OFF + 0.62]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.0, 0.7]} />
        <meshBasicMaterial map={wide} transparent depthWrite={false} />
      </mesh>
      <mesh position={[PLAN_W / 2 + OFF + 0.62, 0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[2.0, 0.7]} />
        <meshBasicMaterial map={deep} transparent depthWrite={false} />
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
    const h = lift.y - 0.28 - WALL_H - 0.06
    g.visible = h > 0.4
    if (!g.visible) return
    tex.repeat.set(1, h / 0.34)
    for (const m of g.children) {
      m.scale.y = h
      m.position.y = WALL_H + 0.06 + h / 2
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - 0.6 * xray.v)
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
      <Dimensions />
      <Risers />
    </>
  )
}
