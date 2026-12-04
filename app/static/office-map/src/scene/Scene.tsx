import { CameraControls, Html } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FLOOR_GAP, FLOOR_NAMES, PLAN_D, PLAN_W, ROOMS, WALL_H, roomAt, toWorldX, toWorldZ, type Room } from '../data/office'
import { CATEGORIES } from '../data/tickets'
import { computeInsights, type Insight } from '../insights'
import { noteFor, useStore } from '../store'
import { RoomNote } from '../ui/Note'
import { FloorModel } from './FloorModel'
import { BOARD, Ground } from './Ground'
import { CAM_K, DROP_MS, FOV, clamp01, easeGlide, lift, perf, presence, reducedMotion, setLiftTarget, setPresence, stepLift, stepPresence, stepRooms, stepXray, xray } from './motion'
import { NoteMarks } from './Notes'
import { DraftPin, Pins } from './Pins'
import { LabelLayer, useLabelLayer } from './labels'
import './scene.css'

const TEAL = '#0e9f9f'
/** which cut of the model this is: the shot scripts wait for it, so a round is never shot on the build before */
const MODEL = 'maquette-7'

const UP = new THREE.Vector3(0, 1, 0)

/**
 * How far back a camera looking along -dir at `target` has to sit for `box` to fit a w x h pixel rectangle,
 * and where the box's picture is then centred (px from the canvas centre, y down).
 */
function fitBox(box: THREE.Box3, target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, canvasH: number) {
  const f = dir.clone().normalize().negate()
  const r = new THREE.Vector3().crossVectors(f, UP).normalize()
  const u = new THREE.Vector3().crossVectors(r, f)
  const T = Math.tan((FOV * Math.PI) / 360)
  const pts: [number, number, number][] = []
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const v = new THREE.Vector3(x, y, z).sub(target)
        pts.push([v.dot(r), v.dot(u), v.dot(f)])
      }
  const extent = (D: number) => {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const [xr, yu, zf] of pts) {
      const k = canvasH / 2 / (Math.max(0.5, D + zf) * T)
      x0 = Math.min(x0, xr * k)
      x1 = Math.max(x1, xr * k)
      y0 = Math.min(y0, -yu * k)
      y1 = Math.max(y1, -yu * k)
    }
    return { x0, x1, y0, y1 }
  }
  let lo = 6
  let hi = 240
  for (let i = 0; i < 28; i++) {
    const D = (lo + hi) / 2
    const e = extent(D)
    if (e.x1 - e.x0 > w || e.y1 - e.y0 > h) lo = D
    else hi = D
  }
  const e = extent(hi)
  return { D: hi, cx: (e.x0 + e.x1) / 2, cy: (e.y0 + e.y1) / 2, perPx: (2 * hi * T) / canvasH }
}

/** room between the model and whatever it sits next to: a panel, a control, the map's edge */
const INSET = 26

function CameraDirector() {
  const ref = useRef<CameraControls>(null)
  const focusN = useStore((s) => s.focusN)
  const focus = useStore((s) => s.focus)
  const view = useStore((s) => s.view)
  const roomView = useStore((s) => !!s.selectedRoom && !s.selectedTicket)
  const size = useThree((s) => s.size)
  const dom = useThree((s) => s.gl.domElement)
  const aspect = size.width / size.height
  const dist = useRef(30)

  /** panels and controls float over the map: what they leave free is where the model goes */
  const inset = () => {
    const stage = dom.closest('.stage')
    if (!stage) return { left: 0, right: 0, top: 0, bottom: 0 }
    const s = stage.getBoundingClientRect()
    let left = 0
    let right = 0
    let top = 0
    let bottom = 0
    const panels = [...stage.querySelectorAll(':scope > .insights, :scope > .room-panel, :scope > .dialog, :scope > .ag-panel'), ...document.querySelectorAll('.tour-intro')]
    for (const el of panels) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.right < s.left || r.left > s.right) continue
      if (r.width > s.width * 0.7) continue
      if ((r.left + r.right) / 2 < (s.left + s.right) / 2) left = Math.max(left, r.right - s.left)
      else right = Math.max(right, s.right - r.left)
    }
    // the floor tabs along the bottom, and the pill and the launcher along the top, when the map is tall enough to spare the room
    if (s.height > 420) {
      for (const el of stage.querySelectorAll('[role="tablist"]')) {
        const r = el.getBoundingClientRect()
        if (r.width && r.top > s.top + s.height * 0.7) bottom = Math.max(bottom, s.bottom - r.top)
      }
      top = 14
    }
    return { left, right, top, bottom }
  }

  const applyOffset = (anim: boolean) => {
    const c = ref.current
    if (!c || aspect < 1) return
    const { left, right } = inset()
    const perPx = (2 * dist.current * Math.tan((FOV * Math.PI) / 360)) / size.height
    // the two-floor view hangs its count to the right of the pair: on a narrow map (inside Jira) slide the
    // pair left so the count stays in the picture
    const free = size.width - left - right
    const extra = focus?.side ? Math.min(150, Math.max(0, (980 - free) * 0.4)) : 0
    void c.setFocalOffset((-(left - right) / 2 + extra) * perPx, 0, 0, anim)
  }

  /** an overview: the whole of `box`, seen from `dir`, fitted to the free rectangle with the inset all round */
  const overview = (box: THREE.Box3, target: THREE.Vector3, dir: THREE.Vector3, anim: boolean, up = 0) => {
    const c = ref.current!
    const { left, right, top, bottom } = inset()
    const pad = Math.min(INSET, size.width * 0.04)
    const w = Math.max(120, size.width - left - right - pad * 2)
    const h = Math.max(120, size.height - top - bottom - pad * 2)
    const fit = fitBox(box, target, dir, w, h, size.height)
    dist.current = fit.D
    const p = dir.clone().normalize().multiplyScalar(fit.D).add(target)
    void c.setLookAt(p.x, p.y, p.z, target.x, target.y, target.z, anim)
    // slide the picture so the model's middle lands on the free rectangle's middle
    // (a touch left of centre: the model's shadow falls to the right and weighs that side down)
    const sx = (left - right) / 2 - fit.cx - Math.min(10, size.width * 0.012)
    // beside a panel, which hangs from the top, the model sits a little above the middle of what is free
    // (`up`: a floor on its own sits a little above the middle, leaving the mat below it for the ruler)
    const sy = (top - bottom) / 2 - fit.cy - (left || right ? h * 0.06 : 0) - up
    void c.setFocalOffset(-sx * fit.perPx, -sy * fit.perPx, 0, anim)
  }

  const frame = (anim: boolean) => {
    const c = ref.current
    if (!c) return
    // a room or one request: the room and a strip of its neighbours, centred in what the panels leave free
    const floor = view === 'all' ? (focus && focus.y > FLOOR_GAP / 2 ? 2 : 1) : view
    const room = focus && !focus.side ? roomAt(floor, focus.x + PLAN_W / 2, focus.z + PLAN_D / 2) : undefined
    if (focus && room && aspect >= 1) {
      // one request comes a little closer than its whole room
      const around = roomView ? 4.6 : 4.4
      // the strip stops a little way past the outside walls: a corner room is framed with the rooms beside it and
      // a margin of mat, so it sits inside the picture and not jammed into its corner
      const edge = 0.9
      const box = new THREE.Box3(
        new THREE.Vector3(Math.max(-PLAN_W / 2 - edge, toWorldX(room.x0) - around), focus.y - 0.2, Math.max(-PLAN_D / 2 - edge, toWorldZ(room.z0) - around)),
        new THREE.Vector3(Math.min(PLAN_W / 2 + edge, toWorldX(room.x1) + around), focus.y + WALL_H + 0.9, Math.min(PLAN_D / 2 + edge, toWorldZ(room.z1) + around)),
      )
      const mid = new THREE.Vector3(toWorldX((room.x0 + room.x1) / 2), focus.y, toWorldZ((room.z0 + room.z1) / 2))
      overview(box, mid, new THREE.Vector3(0.35, 0.95, 0.75), anim)
    } else if (focus) {
      const set = (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
        dist.current = Math.hypot(px - tx, py - ty, pz - tz)
        void c.setLookAt(px, py, pz, tx, ty, tz, anim)
      }
      const m = aspect < 1 ? Math.min(2.1, 1.25 / aspect) : 1
      // a close-up beside a panel on a narrow map: back off a little so the whole room stays clear of the panel
      const { left, right } = aspect >= 1 ? inset() : { left: 0, right: 0 }
      const clear = (size.width - left - right) / size.height
      const back = aspect >= 1 && clear < 0.8 ? Math.min(1.3, 0.8 / clear) : 1
      const d = 12.4 * CAM_K * focus.dist * (focus.side ? 0.88 : 1) * back * (aspect < 1 ? Math.min(1.5, m * 0.8) : 1)
      // the pair is seen from high enough to look down into both rooms, so pins behind a near wall still show
      if (focus.side) set(focus.x - d * 0.33, focus.y + d * 0.68, focus.z + d * 0.66, focus.x, focus.y - 0.2, focus.z)
      else set(focus.x + d * 0.35, focus.y + d * 0.95, focus.z + d * 0.75, focus.x, focus.y, focus.z)
      applyOffset(anim)
    } else if (view === 'all') {
      const box = new THREE.Box3(new THREE.Vector3(-PLAN_W / 2 - BOARD, -0.4, -PLAN_D / 2 - BOARD), new THREE.Vector3(PLAN_W / 2 + BOARD, FLOOR_GAP + WALL_H + 0.3, PLAN_D / 2 + BOARD))
      overview(box, new THREE.Vector3(0, FLOOR_GAP / 2, 0), new THREE.Vector3(-21.5, 20, 27), anim)
    } else {
      // a map closer to square (the queue page inside Jira) is limited by its width: look from a little higher,
      // so the floor uses the height instead of leaving bands of mat above and below
      const high = aspect >= 1 && aspect < 1.5 ? Math.min(1, (1.5 - aspect) / 0.25) : 0
      // the whole base board, so the model's stand never runs up against the edge of the map
      const box = new THREE.Box3(new THREE.Vector3(-PLAN_W / 2 - BOARD * 0.5, -0.3, -PLAN_D / 2 - BOARD * 0.5), new THREE.Vector3(PLAN_W / 2 + BOARD * 0.5, WALL_H + 0.1, PLAN_D / 2 + BOARD * 0.5))
      overview(box, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 23 + 2.6 * high, 18.9 - 3.6 * high), anim, Math.min(18, size.height * 0.028))
    }
  }

  useEffect(() => {
    frame(!reducedMotion)
    // focusN is the trigger; focus and view are read at that moment
  }, [focusN])

  // a panel opening or closing without a camera move still re-centres the model
  const last = useRef('')
  const tick = useRef(0)
  useFrame(() => {
    if (tick.current++ % 12) return
    const { left, right, bottom } = inset()
    const key = `${Math.round(left)}:${Math.round(right)}:${Math.round(bottom)}:${size.width}:${size.height}`
    if (key === last.current) return
    last.current = key
    // an overview re-fits to the space that is left; a close-up only slides sideways, so a hand-turned view survives
    // (the two-floor pair; a room close-up re-fits like an overview)
    if (useStore.getState().focus?.side) applyOffset(!reducedMotion)
    else frame(!reducedMotion)
  })

  // moves ease out and are all but there in 400 ms
  return <CameraControls ref={ref} makeDefault minDistance={4} maxDistance={120} maxPolarAngle={Math.PI * 0.47} smoothTime={0.13} draggingSmoothTime={0.09} />
}

/**
 * For the judge-path script only: where a point of a room is on the canvas right now, in CSS pixels
 * from the canvas's top-left, so the script can click the map the way a person does (the click still
 * goes through the 3D picking). `fx`/`fz` are 0..1 across the room. Only there when the script set
 * `window.__officeMapE2E` before the page loaded (Playwright's addInitScript); never in normal use.
 */
function ScreenProbe() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  useEffect(() => {
    if (!(window as unknown as { __officeMapE2E?: boolean }).__officeMapE2E) return
    const w = window as unknown as { __officeMapScreenPoint?: (roomId: string, fx?: number, fz?: number) => { x: number; y: number } | null }
    w.__officeMapScreenPoint = (roomId, fx = 0.5, fz = 0.5) => {
      const room = ROOMS.find((r) => r.id === roomId)
      if (!room) return null
      const p = new THREE.Vector3(toWorldX(room.x0 + (room.x1 - room.x0) * fx), room.floor === 2 ? lift.y : 0, toWorldZ(room.z0 + (room.z1 - room.z0) * fz)).project(camera)
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height }
    }
    return () => void delete w.__officeMapScreenPoint
  }, [camera, size])
  return null
}

/** drives Level 2's lift, the floor switch, room hover and the x-ray amount every frame */
function Drivers({ columnOn, sun }: { columnOn: boolean; sun: RefObject<THREE.DirectionalLight | null> }) {
  const view = useStore((s) => s.view)
  useEffect(() => {
    setLiftTarget(view === 'all' ? FLOOR_GAP : 0)
    const on1 = view === 1 || view === 'all'
    const on2 = view === 2 || view === 'all'
    // one floor replacing the other in the same place: the new one waits for the old one to sink
    setPresence(1, on1, presence[2].to === 1 && !on2)
    setPresence(2, on2, presence[1].to === 1 && !on1)
  }, [view])
  useEffect(() => {
    xray.target = columnOn ? 1 : 0
  }, [columnOn])
  useFrame((_, dt) => {
    const now = performance.now()
    const step = Math.min(dt, 0.05)
    stepLift(now)
    stepPresence(now)
    stepRooms(step)
    stepXray(step)
    // in the x-ray the ghosted building should not carry the pair's shadows across the picture
    if (sun.current) sun.current.shadow.intensity = LOOK.shadow * (1 - 0.7 * xray.v)
  })
  return null
}

/** soft daylight from all round (a studio room, built in code, no file to fetch): what gives pin heads and tiles their sheen */
function Daylight() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = LOOK.env
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/**
 * The light, in one place. Chosen on a taste sheet of three set-ups (app/proof/22-taste-light): soft daylight won
 * over a hard warm key and a flat studio, then took the critic's notes: a near-neutral key a little stronger, a
 * little more fill, lighter cast shadows, and contact shading kept to a few centimetres so it reads as contact
 * and never as a grey halo round the furniture.
 */
const LOOK = {
  // (round 3 showed the critic's notes on light swinging between "washed out" and "muddy", so the depth now comes
  // from materials first: floors a clear step darker than walls and furniture, and the light only has to model them)
  sky: '#eef3fb',
  ground: '#b7c5df',
  hemi: 0.4,
  sun: 3.1,
  sunColor: '#fff4e4',
  env: 0.18,
  /** how dark the sun's cast shadows fall, 0..1 */
  shadow: 0.62,
  shadowRadius: 3.8,
  // wide and soft: at overview size a tight radius is a pixel or two and reads as no contact shading at all
  ao: 3.6,
  aoColor: '#1a2540',
  aoRadius: 0.7,
}

type Quality = 'high' | 'low'
const pinned = () => (typeof window === 'undefined' ? undefined : (window as unknown as { __officeMapQuality?: Quality }).__officeMapQuality)

/** a software renderer (headless test browsers, a machine with no GPU) starts without the extras instead of finding out the slow way */
function softwareRenderer(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return /swiftshader|llvmpipe|software/i.test(name)
  } catch {
    return false
  }
}

/** if the machine can't hold 30 fps with the extras on (a software renderer, an old laptop), drop them */
function Governor({ onLow }: { onLow: () => void }) {
  const t0 = useRef(0)
  const frames = useRef(0)
  const slow = useRef(0)
  useFrame(() => {
    const now = performance.now()
    if (!t0.current) t0.current = now + 1200 // let the first frames compile shaders
    if (now < t0.current) return
    frames.current++
    if (now - t0.current < 1500) return
    const fps = (frames.current * 1000) / (now - t0.current)
    frames.current = 0
    t0.current = now
    slow.current = fps < 30 ? slow.current + 1 : 0
    if (slow.current >= 2) onLow()
  })
  return null
}

/** a thin teal frame around a room, at wall-top height: "this room" on each floor */
function RoomFrame({ room, y, grow }: { room: Room; y: () => number; grow: () => number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    g.current.position.y = y()
    const p = grow()
    g.current.visible = p > 0.01
    for (const m of g.current.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = p
  })
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = toWorldX((room.x0 + room.x1) / 2)
  const cz = toWorldZ((room.z0 + room.z1) / 2)
  const t = 0.06
  const bars: [number, number, number, number][] = [
    [cx, cz - d / 2, w + t, t],
    [cx, cz + d / 2, w + t, t],
    [cx - w / 2, cz, t, d + t],
    [cx + w / 2, cz, t, d + t],
  ]
  return (
    <group ref={g}>
      {bars.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, WALL_H + 0.07, z]} renderOrder={8}>
          <boxGeometry args={[sx, 0.06, sz]} />
          <meshBasicMaterial color={TEAL} transparent depthTest={false} />
        </mesh>
      ))}
    </group>
  )
}

const roomOf = (id: string, a: Room, b: Room) => (a.id === id ? a : b)

/** the payoff: a pipe draws itself from the room below to the room above, and counts the tickets as they land */
function XrayPipe({ insight }: { insight: Insight }) {
  const labels = useLabelLayer()
  const pipe = useRef<THREE.Mesh>(null)
  const collarTop = useRef<THREE.Mesh>(null)
  const collarBase = useRef<THREE.Mesh>(null)
  const label = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const tagA = useRef<HTMLDivElement>(null)
  const tagB = useRef<HTMLDivElement>(null)
  const drops = useStore((s) => s.drops)
  const tickets = useStore((s) => s.tickets)
  const notes = useStore((s) => s.notes)
  const t0 = useMemo(() => performance.now() + 700, [insight.id])
  const a = insight.room
  const b = insight.stacked!.room
  const upper = a.floor === 2 ? a : b
  const lower = a.floor === 2 ? b : a
  const x = toWorldX((Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2)
  const z = toWorldZ((Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2)
  const landings = useMemo(
    () =>
      tickets
        .filter((t) => (t.roomId === a.id || t.roomId === b.id) && t.category === insight.category && t.daysAgo <= 90)
        .map((t) => (drops[t.key] ?? 0) + DROP_MS),
    [tickets, drops, a.id, b.id, insight.category],
  )
  const progress = useRef(0)

  useFrame(() => {
    const now = performance.now()
    const p = reducedMotion ? 1 : easeGlide(clamp01((now - t0) / 480))
    progress.current = p
    const h = Math.max(0.001, lift.y * p)
    if (pipe.current) {
      pipe.current.scale.y = h
      pipe.current.position.y = lift.y - h / 2
    }
    if (collarTop.current) {
      collarTop.current.position.y = lift.y + 0.03
      collarTop.current.scale.setScalar(Math.max(0.001, p))
    }
    if (collarBase.current) collarBase.current.scale.setScalar(Math.max(0.001, clamp01(p * 4)))
    const n = reducedMotion ? landings.length : landings.filter((t) => now >= t).length
    if (count.current && count.current.textContent !== String(n)) {
      count.current.textContent = String(n)
      if (!reducedMotion)
        count.current.animate([{ transform: n === landings.length ? 'scale(1.16)' : 'scale(1.08)' }, { transform: 'scale(1)' }], {
          duration: n === landings.length ? 360 : 180,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        })
    }
    const on = p > 0.6 ? '1' : '0'
    for (const el of [label.current, tagA.current, tagB.current]) if (el) el.style.opacity = on
  })

  // the count hangs off the pair's right-hand front corner (the corner furthest right on screen), 24 px clear
  const cardX = toWorldX(Math.max(a.x1, b.x1)) - x
  const cardZ = toWorldZ(Math.max(a.z1, b.z1)) - z
  const side = toWorldX(Math.min(a.x0, b.x0)) - 0.08
  const front = toWorldZ(Math.max(a.z1, b.z1))
  const n = (r: Room) => (r.id === a.id ? insight.count : insight.stacked!.count)
  const known = noteFor(notes, upper.id, insight.category) ?? noteFor(notes, lower.id, insight.category)
  return (
    <>
      <RoomFrame room={lower} y={() => 0} grow={() => progress.current} />
      <RoomFrame room={upper} y={() => lift.y} grow={() => progress.current} />
      <group position={[x, 0, z]}>
        <mesh ref={pipe} renderOrder={10}>
          <cylinderGeometry args={[0.055, 0.055, 1, 24]} />
          <meshBasicMaterial color={TEAL} depthTest={false} transparent opacity={0.96} />
        </mesh>
        <mesh ref={collarBase} position={[0, 0.03, 0]} renderOrder={11}>
          <cylinderGeometry args={[0.12, 0.12, 0.06, 32]} />
          <meshBasicMaterial color="#0b8686" depthTest={false} transparent />
        </mesh>
        <mesh ref={collarTop} renderOrder={11}>
          <cylinderGeometry args={[0.12, 0.12, 0.06, 32]} />
          <meshBasicMaterial color="#0b8686" depthTest={false} transparent />
        </mesh>
        <Html portal={labels} position={[cardX, FLOOR_GAP * 0.5 + WALL_H * 0.5, cardZ]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
          {/* the count is set straight on the mat: no card, so it reads as part of the picture and not as a widget beside it */}
          <div ref={label} className="pipe-tag" style={{ marginLeft: 24, background: 'transparent', boxShadow: 'none', padding: 0, filter: 'drop-shadow(0 0 10px rgb(226 236 247)) drop-shadow(0 0 3px rgb(226 236 247))' }}>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span ref={count} className="pipe-count">
                0
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>last 90 days</span>
            </span>
            <span className="pipe-what">
              <b style={{ fontSize: 20 }}>{CATEGORIES[insight.category].noun} requests</b>
              one spot, two floors
            </span>
          </div>
        </Html>
        {known && (
          <Html portal={labels} position={[cardX, FLOOR_GAP * 0.5 + WALL_H * 0.5, cardZ]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
            {/* the tour's last frame swaps the count for what the office now knows (see styles, [data-tour='outro']) */}
            <div className="pipe-note">
              <RoomNote title={`Room note · ${FLOOR_NAMES[roomOf(known.roomId, upper, lower).floor]} ${roomOf(known.roomId, upper, lower).name}`} text={known.text} meta={`From ${known.fromKey ?? 'a past fix'} · approved by ${known.approvedBy}`} />
            </div>
          </Html>
        )}
      </group>
      <Html portal={labels} position={[side, FLOOR_GAP + WALL_H * 0.5, front - 0.4]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
        <div ref={tagA} className="stack-tag">
          {FLOOR_NAMES[upper.floor]} {upper.name} <b>{n(upper)}</b>
        </div>
      </Html>
      <Html portal={labels} position={[side, WALL_H * 0.5, front - 0.4]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
        <div ref={tagB} className="stack-tag">
          {FLOOR_NAMES[lower.floor]} {lower.name} <b>{n(lower)}</b>
        </div>
      </Html>
    </>
  )
}

/** a room label that would show half-hidden under a floating panel steps away instead (see scene.css) */
function useLabelTidy(layer: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const tick = () => {
      const el = layer.current
      const stage = el?.closest('.stage')
      if (!el || !stage) return
      const panels = [...stage.querySelectorAll(':scope > .insights, :scope > .room-panel, :scope > .dialog, :scope > .ag-panel')].map((p) => p.getBoundingClientRect()).filter((r) => r.width > 0)
      for (const l of el.querySelectorAll<HTMLElement>('.room-label, .floor-tag')) {
        const r = l.getBoundingClientRect()
        const under = r.width > 0 && panels.some((p) => r.right > p.left - 6 && r.left < p.right + 6 && r.bottom > p.top - 6 && r.top < p.bottom + 6)
        if ((l.dataset.under === '1') !== under) l.dataset.under = under ? '1' : '0'
      }
    }
    const id = setInterval(tick, 160)
    return () => clearInterval(id)
  }, [layer])
}

export function Scene() {
  const view = useStore((s) => s.view)
  const selectRoom = useStore((s) => s.selectRoom)
  const mode = useStore((s) => s.mode)
  const draft = useStore((s) => s.draft)
  const tickets = useStore((s) => s.tickets)
  const activeInsight = useStore((s) => s.activeInsight)
  const insight = useMemo(() => {
    const i = computeInsights(tickets).find((x) => x.id === activeInsight)
    return i && i.stacked && view === 'all' ? i : null
  }, [tickets, activeInsight, view])
  const column = useMemo(() => (insight ? new Set([insight.room.id, insight.stacked!.room.id]) : null), [insight])
  const showL1 = view === 1 || view === 'all'
  const showL2 = view === 2 || view === 'all'
  const layer = useRef<HTMLDivElement>(null)
  useLabelTidy(layer)
  // full quality: drawn at 1.5x to 2x (capped) with 4x multisampling, soft contact shading and an edge-smoothing pass
  const [quality, setQuality] = useState<Quality>(() => pinned() ?? (softwareRenderer() ? 'low' : 'high'))
  const ratio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const dpr = quality === 'high' ? Math.min(2, Math.max(1.5, ratio)) : Math.min(1.25, ratio)
  perf.low = quality === 'low'
  const L = LOOK
  const sun = useRef<THREE.DirectionalLight>(null)
  // how far the sun's shadow has to reach: the plan's half diagonal, and Level 2 when it is lifted
  const reach = Math.hypot(PLAN_W, PLAN_D) / 2 + FLOOR_GAP * 0.75 + 2

  return (
    <div className="scene-wrap" data-model={MODEL}>
      <LabelLayer.Provider value={layer}>
        <Canvas
          shadows
          flat
          dpr={dpr}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ position: [-0.2, 23 * CAM_K, 19.5 * CAM_K], fov: FOV, near: 0.5, far: 260 }}
          onPointerMissed={() => mode === 'browse' && !draft && selectRoom(null)}
        >
          {/* daylight from the front left and a cool sky in the shadows: it comes in through the glazing and lays the piers across the floors. No tone mapping: palette colours stay true */}
          <hemisphereLight args={[L.sky, L.ground, L.hemi]} />
          <directionalLight
            ref={sun}
            position={[-15, 19.5, 11.5]}
            intensity={L.sun}
            color={L.sunColor}
            castShadow
            shadow-mapSize={quality === 'high' ? [4096, 4096] : [1024, 1024]}
            shadow-camera-left={-reach}
            shadow-camera-right={reach}
            shadow-camera-top={reach}
            shadow-camera-bottom={-reach}
            shadow-camera-near={1}
            shadow-camera-far={90}
            shadow-radius={quality === 'high' ? L.shadowRadius : 3}
            shadow-bias={-0.0003}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[14, 10, -8]} intensity={0.2} color="#d6e4ff" />
          <Daylight />
          {quality === 'high' && !pinned() && <Governor onLow={() => setQuality('low')} />}
          <Drivers columnOn={!!column} sun={sun} />
          <Ground />
          <FloorModel floor={1} visible={showL1} showLabels={view !== 'all'} column={column} />
          <FloorModel floor={2} visible={showL2} showLabels={view !== 'all'} column={column} />
          <Pins column={column} counted={insight?.category ?? null} />
          <NoteMarks column={column} />
          <DraftPin />
          {insight && <XrayPipe key={insight.id} insight={insight} />}
          <CameraDirector />
          <ScreenProbe />
          {quality === 'high' && (
            <EffectComposer multisampling={4} enableNormalPass={false} frameBufferType={THREE.UnsignedByteType}>
              <N8AO halfRes aoRadius={L.aoRadius} distanceFalloff={1} intensity={L.ao} quality="high" color={L.aoColor} />
              <SMAA />
            </EffectComposer>
          )}
        </Canvas>
      </LabelLayer.Provider>
      <div ref={layer} className="label-layer" />
    </div>
  )
}
