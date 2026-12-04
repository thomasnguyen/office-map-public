import { CameraControls, Html } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_GAP, FLOOR_NAMES, PLAN_D, PLAN_W, ROOMS, WALL_H, toWorldX, toWorldZ, type Room } from '../data/office'
import { CATEGORIES } from '../data/tickets'
import { computeInsights, type Insight } from '../insights'
import { noteFor, useStore } from '../store'
import { RoomNote } from '../ui/Note'
import { FloorModel } from './FloorModel'
import { CAM_K, FOV, clamp01, easeGlide, lift, reducedMotion, setLiftTarget, stepLift, stepXray, xray } from './motion'
import { NoteMarks } from './Notes'
import { DraftPin, Pins } from './Pins'
import { LabelLayer, useLabelLayer } from './labels'

const TEAL = '#0e9f9f'

function CameraDirector() {
  const ref = useRef<CameraControls>(null)
  const focusN = useStore((s) => s.focusN)
  const focus = useStore((s) => s.focus)
  const view = useStore((s) => s.view)
  const size = useThree((s) => s.size)
  const dom = useThree((s) => s.gl.domElement)
  const aspect = size.width / size.height
  const dist = useRef(30)

  /** panels float over the map: slide the picture sideways so the model sits in the part that is still free */
  const inset = () => {
    const stage = dom.closest('.stage')
    if (!stage) return { left: 0, right: 0 }
    const s = stage.getBoundingClientRect()
    let left = 0
    let right = 0
    const panels = [...stage.querySelectorAll(':scope > .insights, :scope > .room-panel, :scope > .dialog, :scope > .ag-panel'), ...document.querySelectorAll('.tour-intro')]
    for (const el of panels) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.right < s.left || r.left > s.right) continue
      if (r.width > s.width * 0.7) continue
      if ((r.left + r.right) / 2 < (s.left + s.right) / 2) left = Math.max(left, r.right - s.left)
      else right = Math.max(right, s.right - r.left)
    }
    return { left, right }
  }

  const applyOffset = (anim: boolean) => {
    const c = ref.current
    if (!c || aspect < 1) return
    const { left, right } = inset()
    const perPx = (2 * dist.current * Math.tan((FOV * Math.PI) / 360)) / size.height
    // the two-floor view hangs its count to the right of the pipe: on a narrow map (inside Jira) slide the
    // pair left so the count stays in the picture
    const free = size.width - left - right
    const extra = focus?.side ? Math.min(130, Math.max(0, (900 - free) * 0.4)) : 0
    void c.setFocalOffset((-(left - right) / 2 + extra) * perPx, 0, 0, anim)
  }

  const frame = (anim: boolean) => {
    const c = ref.current
    if (!c) return
    // a tall phone screen needs the camera further back to fit the 20 m wide floor
    let m = aspect < 1 ? Math.min(2.1, 1.25 / aspect) : 1
    if (aspect >= 1 && !focus) {
      // panels over the map narrow what is free: pull back a little so the whole floor still shows
      const { left, right } = inset()
      const free = (size.width - left - right) / size.height
      // inside Jira the map is narrow, so a list on the left can leave under half of it: pull back far enough to clear it
      if (free < 1.3) m = Math.min(1.55, 1.3 / free)
    }
    const set = (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
      dist.current = Math.hypot(px - tx, py - ty, pz - tz)
      void c.setLookAt(px, py, pz, tx, ty, tz, anim)
    }
    if (focus) {
      // a close-up beside a panel on a narrow map: back off a little so the whole room stays clear of the panel
      const { left, right } = aspect >= 1 ? inset() : { left: 0, right: 0 }
      const clear = (size.width - left - right) / size.height
      const back = aspect >= 1 && clear < 0.8 ? Math.min(1.3, 0.8 / clear) : 1
      const d = 12.4 * CAM_K * focus.dist * back * (aspect < 1 ? Math.min(1.5, m * 0.8) : 1)
      if (focus.side) set(focus.x - d * 0.38, focus.y + d * 0.52, focus.z + d * 0.77, focus.x, focus.y - 0.2, focus.z)
      else set(focus.x + d * 0.35, focus.y + d * 0.95, focus.z + d * 0.75, focus.x, focus.y, focus.z)
    } else if (view === 'all') {
      const k = CAM_K * m
      set(0.5 - 21.5 * k, FLOOR_GAP / 2 + 12.8 * k, 27 * k, 0.5, FLOOR_GAP / 2, 0)
    } else {
      // a wide, short map (the help center panel) is limited by its height: come closer so the floor fills it
      const wide = aspect > 1.9 ? Math.max(0.74, 1.9 / aspect) : 1
      const k = CAM_K * m * (aspect < 1 ? 1 : 0.93) * wide
      const tx = aspect < 1 ? 0 : -0.4
      // a map closer to square (the queue page inside Jira) is limited by its width: look from a little higher,
      // so the floor uses the height instead of leaving bands of mat above and below
      const high = aspect >= 1 && aspect < 1.5 ? Math.min(1, (1.5 - aspect) / 0.25) : 0
      set(tx + 0.2 * k, (23 + 2.6 * high) * k, 0.6 + (18.9 - 3.6 * high) * k, tx, 0, 0.6 + 0.35 * high)
    }
    applyOffset(anim)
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
    const { left, right } = inset()
    const key = `${Math.round(left)}:${Math.round(right)}:${size.width}`
    if (key === last.current) return
    last.current = key
    // an overview re-fits to the space that is left; a close-up only slides sideways, so a hand-turned view survives
    if (useStore.getState().focus) applyOffset(!reducedMotion)
    else frame(!reducedMotion)
  })

  return <CameraControls ref={ref} makeDefault minDistance={4} maxDistance={90} maxPolarAngle={Math.PI * 0.47} smoothTime={0.5} />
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

/** drives Level 2's lift and the x-ray amount every frame */
function Drivers({ columnOn }: { columnOn: boolean }) {
  const view = useStore((s) => s.view)
  useEffect(() => setLiftTarget(view === 'all' ? FLOOR_GAP : 0), [view])
  useEffect(() => {
    xray.target = columnOn ? 1 : 0
  }, [columnOn])
  useFrame((_, dt) => {
    stepLift(performance.now())
    stepXray(Math.min(dt, 0.05))
  })
  return null
}

/** the cutting mat the model sits on: a pale sheet with a metre grid */
function Mat() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 500
    const g = c.getContext('2d')!
    g.fillStyle = '#d6e2ee'
    g.fillRect(0, 0, 500, 500)
    g.strokeStyle = 'rgba(255,255,255,0.22)'
    g.lineWidth = 2
    for (let i = 1; i < 5; i++) {
      g.beginPath()
      g.moveTo(i * 100, 0)
      g.lineTo(i * 100, 500)
      g.moveTo(0, i * 100)
      g.lineTo(500, i * 100)
      g.stroke()
    }
    g.strokeStyle = 'rgba(255,255,255,0.62)'
    g.lineWidth = 4
    g.strokeRect(0, 0, 500, 500)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / 5, 1 / 5)
    t.anisotropy = 8
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const shape = useMemo(() => {
    const w = PLAN_W / 2 + 7.5
    const d = PLAN_D / 2 + 6.5
    const r = 1.4
    const s = new THREE.Shape()
    s.moveTo(-w + r, -d)
    s.lineTo(w - r, -d)
    s.quadraticCurveTo(w, -d, w, -d + r)
    s.lineTo(w, d - r)
    s.quadraticCurveTo(w, d, w - r, d)
    s.lineTo(-w + r, d)
    s.quadraticCurveTo(-w, d, -w, d - r)
    s.lineTo(-w, -d + r)
    s.quadraticCurveTo(-w, -d, -w + r, -d)
    return s
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.34, 0]} receiveShadow>
      <shapeGeometry args={[shape, 8]} />
      <meshStandardMaterial map={tex} roughness={1} />
    </mesh>
  )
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
  const t = 0.09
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
          <boxGeometry args={[sx, 0.09, sz]} />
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
  const sleeve = useRef<THREE.Mesh>(null)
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
        .map((t) => (drops[t.key] ?? 0) + 520),
    [tickets, drops, a.id, b.id, insight.category],
  )
  const progress = useRef(0)

  useFrame(() => {
    const now = performance.now()
    const p = reducedMotion ? 1 : easeGlide(clamp01((now - t0) / 480))
    progress.current = p
    const h = Math.max(0.001, lift.y * p)
    for (const m of [pipe.current, sleeve.current]) {
      if (!m) continue
      m.scale.y = h
      m.position.y = lift.y - h / 2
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

  const side = toWorldX(Math.min(a.x0, b.x0)) - 0.3
  const front = toWorldZ(Math.max(a.z1, b.z1))
  const n = (r: Room) => (r.id === a.id ? insight.count : insight.stacked!.count)
  const known = noteFor(notes, upper.id, insight.category) ?? noteFor(notes, lower.id, insight.category)
  return (
    <>
      <RoomFrame room={lower} y={() => 0} grow={() => progress.current} />
      <RoomFrame room={upper} y={() => lift.y} grow={() => progress.current} />
      <group position={[x, 0, z]}>
        <mesh ref={pipe} renderOrder={10}>
          <cylinderGeometry args={[0.15, 0.15, 1, 24]} />
          <meshBasicMaterial color={TEAL} depthTest={false} transparent opacity={0.96} />
        </mesh>
        <mesh ref={sleeve} renderOrder={9}>
          <cylinderGeometry args={[0.36, 0.36, 1, 28, 1, true]} />
          <meshBasicMaterial color="#5fd4d4" transparent opacity={0.2} depthWrite={false} depthTest={false} />
        </mesh>
        <mesh ref={collarBase} position={[0, 0.03, 0]} renderOrder={11}>
          <cylinderGeometry args={[0.3, 0.3, 0.14, 28]} />
          <meshBasicMaterial color="#0b8686" depthTest={false} transparent />
        </mesh>
        <mesh ref={collarTop} renderOrder={11}>
          <cylinderGeometry args={[0.3, 0.3, 0.14, 28]} />
          <meshBasicMaterial color="#0b8686" depthTest={false} transparent />
        </mesh>
        <Html portal={labels} position={[0.75, FLOOR_GAP * 0.5, 0]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className="pipe-tag">
            <span ref={count} className="pipe-count">
              0
            </span>
            <span className="pipe-what">
              <b>{CATEGORIES[insight.category].noun} requests</b>
              one spot, two floors
            </span>
          </div>
        </Html>
        {known && (
          <Html portal={labels} position={[1.1, FLOOR_GAP * 0.5, 0]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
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

  return (
    <div className="scene-wrap">
      <LabelLayer.Provider value={layer}>
        <Canvas
          shadows
          flat
          dpr={[1, 2]}
          camera={{ position: [-0.2, 23 * CAM_K, 19.5 * CAM_K], fov: FOV, near: 0.5, far: 260 }}
          onPointerMissed={() => mode === 'browse' && !draft && selectRoom(null)}
        >
          <hemisphereLight args={['#ffffff', '#dfe6ee', 2.25]} />
          <directionalLight
            position={[-11, 26, 13]}
            intensity={1.35}
            color="#fff5e6"
            castShadow
            shadow-mapSize={[4096, 4096]}
            shadow-camera-left={-22}
            shadow-camera-right={22}
            shadow-camera-top={22}
            shadow-camera-bottom={-22}
            shadow-radius={5}
            shadow-bias={-0.0004}
          />
          <directionalLight position={[14, 10, -8]} intensity={0.35} color="#dbe7ff" />
          <Drivers columnOn={!!column} />
          <Mat />
          <FloorModel floor={1} visible={showL1} showLabels={view !== 'all'} column={column} />
          <FloorModel floor={2} visible={showL2} showLabels={view !== 'all'} column={column} />
          <Pins column={column} counted={insight?.category ?? null} />
          <NoteMarks column={column} />
          <DraftPin />
          {insight && <XrayPipe key={insight.id} insight={insight} />}
          <CameraDirector />
          <ScreenProbe />
        </Canvas>
      </LabelLayer.Provider>
      <div ref={layer} className="label-layer" />
    </div>
  )
}
