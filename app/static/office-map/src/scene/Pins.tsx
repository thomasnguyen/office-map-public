import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { roomById, toWorldX, toWorldZ } from '../data/office'
import { CATEGORIES, type Category, type Ticket } from '../data/tickets'
import { isVisible, pinSpot, useStore } from '../store'
import { crisp, useLabelLayer } from './labels'
import { useCueStage } from './cueStage'
import { softDotTexture } from './materials'
import { TUNE } from './tune'
import { DROP_MS, FOV, HOVER_LIFT, PIN_STEPS, PIN_STEP_MS, PIN_WAIT_MS, SETTLE_MS, SWITCH_DROP_MS, SWITCH_SETTLE_MS, ambient, cast, castSoon, clamp01, damp, easeGlide, lift, pace, presence, reducedMotion, roomRise, setTransparent, stir, xray } from './motion'

const DONE = '#aab2bd'
const tmp = new THREE.Vector3()
const toCam = new THREE.Vector3()

// The pin is a map marker: a round head that tapers to a point on the floor, with a dot in the middle.
// One shape, turned on a lathe, shared by every pin.
/** head radius and the height of its centre, in metres */
export const R = 0.2
export const H = 0.45
/** the marker's shape, turned on a lathe: a head of radius r centred h up, tapering to a point at y0 */
function marker(r: number, h: number, y0 = 0): THREE.LatheGeometry {
  const a = Math.asin(r / (h - y0)) // where the straight side meets the head
  const pts = [new THREE.Vector2(0.004, y0)]
  for (let i = 0; i <= 28; i++) {
    const t = -a + ((Math.PI / 2 + a) * i) / 28
    pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(t)), h + r * Math.sin(t)))
  }
  const g = new THREE.LatheGeometry(pts, 44)
  g.computeVertexNormals()
  return g
}
const MARKER = marker(R, H)
/** the same shape a little larger, drawn inside out behind the marker: a narrow white rim that lifts a pin off whatever it stands on */
const RIM = marker(R + 0.046, H, -0.06)
/** a soft spot on the floor under every pin, so it stands on the room and not on the picture: one shape and one material for all of them */
const SPOT = new THREE.CircleGeometry(0.4, 28).rotateX(-Math.PI / 2)
let spotMat: THREE.MeshBasicMaterial | null = null
const spotMaterial = () => (spotMat ??= new THREE.MeshBasicMaterial({ map: softDotTexture(), color: '#16223f', transparent: true, opacity: 0.46, depthWrite: false }))
const noHit = () => null
const DOT = new THREE.CircleGeometry(0.078, 36)
/** the kind of request, drawn on the head in the same line icons the list uses */
const BADGE = new THREE.CircleGeometry(0.176, 40)

// the list's icons (ui/icons.tsx), as paths on the same 20 px grid
const GLYPHS: Record<Category, { d: string; dot?: [number, number, number] }> = {
  hvac: { d: 'M7.5 11.5V5a2.5 2.5 0 0 1 5 0v6.5a4 4 0 1 1-5 0ZM10 7v7m5-8h2m-2 3h2', dot: [10, 14.5, 1] },
  plumbing: { d: 'M10 2.5S4.5 8.5 4.5 12a5.5 5.5 0 0 0 11 0C15.5 8.5 10 2.5 10 2.5ZM7.5 12.5a2.5 2.5 0 0 0 2 2' },
  electrical: { d: 'm11.5 2-8 9h6l-1 7 8-10h-6l1-6Z' },
  cleaning: { d: 'M8 7V3h5v3H8m0-3H5m7 3 2 3M7 7h5v3l2 3v4.5H5V13l2-3V7Zm-2 6h9m2-9h1m-1 3 1 .5' },
  av: { d: 'M3.5 3h13A1.5 1.5 0 0 1 18 4.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 12.5v-8A1.5 1.5 0 0 1 3.5 3ZM10 14v3m-4 0h8' },
  furniture: { d: 'M7.5 2.5h5A1.5 1.5 0 0 1 14 4v5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 6 9V4a1.5 1.5 0 0 1 1.5-1.5ZM6 10.5v3m8-3v3M4 10v3.5h12V10M5 13.5v4m10-4v4' },
  other: { d: 'M7.5 7.5a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4', dot: [10, 14.6, 0.7] },
}
const glyphs = new Map<string, THREE.CanvasTexture>()
function glyph(category: Category, ink: string): THREE.CanvasTexture {
  const key = `${category}:${ink}`
  let t = glyphs.get(key)
  if (!t) {
    const S = 160
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')!
    // the icon fills the middle of the badge, with air round it
    const k = (S * 0.76) / 20
    g.translate(S * 0.12, S * 0.12)
    g.scale(k, k)
    g.strokeStyle = g.fillStyle = ink
    g.lineWidth = 2.5
    g.lineCap = g.lineJoin = 'round'
    g.stroke(new Path2D(GLYPHS[category].d))
    const dot = GLYPHS[category].dot
    if (dot) {
      g.beginPath()
      g.arc(dot[0], dot[1], dot[2], 0, Math.PI * 2)
      g.fill()
    }
    t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    glyphs.set(key, t)
  }
  return t
}

/** keep the dot on the side of the head that faces the camera */
function faceDot(dot: THREE.Mesh | null, group: THREE.Object3D, camera: THREE.Camera) {
  if (!dot) return
  toCam.set(camera.position.x - group.position.x, camera.position.y - (group.position.y + H * group.scale.y), camera.position.z - group.position.z).normalize()
  dot.position.set(toCam.x * (R + 0.014), H + toCam.y * (R + 0.014), toCam.z * (R + 0.014))
  dot.quaternion.copy(camera.quaternion)
}

/** how much bigger the pin the agent just placed stands, while its label is up */
export const LANDED = 0.4

/** how wide a pin's head is drawn, in CSS pixels: the same from far off and close up, as on any map */
export const HEAD_PX = TUNE.pinPx
const tanHalf = Math.tan((FOV * Math.PI) / 360)
/** the scale that makes a pin at p that many pixels across, within reason */
export function screenScale(camera: THREE.Camera, p: THREE.Vector3, viewH: number, px = HEAD_PX) {
  const k = (px * camera.position.distanceTo(p) * 2 * tanHalf) / (viewH * 2 * R)
  return Math.min(2.6, Math.max(0.45, k))
}

/** counted: this pin is one of the requests the x-ray is counting, so it shows at full strength even when resolved */
function Pin({ t, visible, inColumn, counted, order, small, fan }: { t: Ticket; visible: boolean; inColumn: boolean; counted: boolean; order: number; small: boolean; fan?: { x: number; z: number } }) {
  const group = useRef<THREE.Group>(null)
  const head = useRef<THREE.MeshStandardMaterial>(null)
  const dot = useRef<THREE.Mesh>(null)
  const dotMat = useRef<THREE.MeshBasicMaterial>(null)
  const badge = useRef<THREE.Mesh>(null)
  const badgeMat = useRef<THREE.MeshBasicMaterial>(null)
  const rimMat = useRef<THREE.MeshBasicMaterial>(null)
  const spotRef = useRef<THREE.Mesh>(null)
  const size = useRef(1)
  const rise = useRef(0)
  /** where the pin stood, and how big, when its shadow was last drawn */
  const shade0 = useRef({ on: false, x: 0, y: 0, z: 0, s: 1 })
  const labels = useLabelLayer()
  const dropAt = useStore((s) => s.drops[t.key])
  /** the request the agent just placed: a size up while its label is over it (brief 44) */
  const landed = useCueStage((s) => s.land?.key === t.key)
  const pulseAt = useStore((s) => s.pulses[t.key])
  const selected = useStore((s) => s.selectedTicket === t.key)
  const hovered = useStore((s) => s.hoverTicket === t.key)
  // with the room panel open the selected request is the highlighted card there, so its label would only cover the room
  const inPanel = useStore((s) => !!s.selectedRoom && s.mode === 'browse' && !s.resolving)
  const selectTicket = useStore((s) => s.selectTicket)
  const setHover = useStore((s) => s.setHover)
  const mode = useStore((s) => s.mode)
  const spot = pinSpot(t)!
  const floor = roomById(t.roomId!).floor
  const done = t.status === 'done'
  const roomOnly = t.x == null
  const color = done && !counted ? DONE : CATEGORIES[t.category].color
  // a request pinned to a room but not to a spot is the inverse: a white marker with the colour in its dot
  // (in the two-floor count every counted pin is drawn the same, solid, so eight requests read as eight)
  const hollow = roomOnly && !counted
  const body = hollow ? '#ffffff' : color
  const centre = hollow ? color : done && !counted ? '#eef0f3' : '#ffffff'
  const shade = useMemo(() => new THREE.Color(body).multiplyScalar(hollow ? 0.72 : 0.55), [body, hollow])

  // a floor coming into view brings its pins with it: they drop in one after another while the walls rise, and the
  // last one has landed about 400 ms after the click
  const shownAt = useRef(0)
  const was = useRef(visible)
  useEffect(() => {
    // (a floor that joins the glass view late brings its pins late too: they never hang in the air waiting for it)
    if (visible && !was.current) shownAt.current = Math.max(performance.now(), presence[floor].t0 - PIN_WAIT_MS) + PIN_WAIT_MS + Math.min(order, PIN_STEPS) * PIN_STEP_MS
    was.current = visible
  }, [visible, order])

  useFrame(({ camera, size: view }, dt) => {
    const g = group.current
    if (!g) return
    const now = performance.now()
    const base = (floor === 2 ? lift.y : 0) + roomRise(t.roomId ?? undefined) * HOVER_LIFT
    // fall like a dropped pin (it speeds up), then a 5% squash as it lands
    let dropY = 0
    let sx = 1
    let sy = 1
    let shown = true
    // still falling, lifting, pulsing or changing size: ask for another frame
    let moving = false
    const start = Math.max(dropAt ?? 0, shownAt.current)
    if (start && !reducedMotion) {
      // a request just placed (or counted in the two-floor view) falls the full way; a floor switch is the short fall
      const quick = shownAt.current > (dropAt ?? 0)
      const fall = quick ? SWITCH_DROP_MS : DROP_MS
      const settle = (quick ? SWITCH_SETTLE_MS : SETTLE_MS) / fall
      const p = (now - start) / fall
      if (p < 1 + settle + 0.1) moving = true
      if (p < 0) shown = false
      else if (p < 1) {
        dropY = (1 - p * p) * (quick ? 1.3 : 2.4)
        sx = sy = 0.7 + 0.3 * easeGlide(p)
      } else if (p < 1 + settle) {
        const q = (p - 1) / settle
        sx = 1 + 0.04 * Math.sin(Math.PI * q)
        sy = 1 - 0.05 * Math.sin(Math.PI * q)
      }
    }
    // hover and selection lift the pin a little off the floor
    const up = selected || hovered ? 1 : 0
    if (reducedMotion || Math.abs(rise.current - up) < 0.003) rise.current = up
    else {
      rise.current = damp(rise.current, up, 20, dt)
      moving = true
    }
    g.position.y = base + dropY + rise.current * 0.12
    // in the two-floor count, pins standing on top of each other step apart so every request can be counted
    g.position.x = toWorldX(spot.x) + (fan ? fan.x * xray.v : 0)
    g.position.z = toWorldZ(spot.z) + (fan ? fan.z * xray.v : 0)
    tmp.set(g.position.x, g.position.y, g.position.z)
    // (on a phone the two-floor stack is small, so its pins come down a size too, or they bury the rooms)
    // outside the two-floor view pins are a size down, so the floor's heat wash is not read as pin colour
    // a size up in the two-floor views, where the pins are what is being counted
    let k = screenScale(camera, tmp, view.height, small ? HEAD_PX : TUNE.pairPinPx * (view.width < 600 ? 0.68 : 1)) * (done && !counted ? 0.58 : 1) * (1 + (selected ? 0.34 : 0.2) * rise.current) * (inColumn ? 1 : 1 - 0.4 * xray.v) * (landed ? 1 + LANDED * (1 - xray.v) : 1)
    if (pulseAt) {
      const q = clamp01((now - pulseAt) / 650)
      if (q > 0 && q < 1) k *= 1 + 0.2 * Math.sin(Math.PI * q)
      if (q < 1) moving = true
    }
    // (a pin on a floor that is not showing has nothing to ease: it takes its size at once)
    if (reducedMotion || !visible || Math.abs(size.current - k) < 0.004 * k) size.current = k
    else {
      size.current = damp(size.current, k, 20, dt)
      moving = true
    }
    if (moving && visible) stir()
    const s = size.current
    g.scale.set(shown ? s * sx : 0.0001, shown ? s * sy : 0.0001, shown ? s * sx : 0.0001)
    // outside the pair, pins leave the picture altogether
    const o = inColumn ? 1 : 1 - xray.v
    g.visible = visible && o > 0.02
    // its shadow is redrawn when it has moved, when it has grown by more than a twelfth, and when it comes to rest
    // (turning the camera changes every pin's size by hairs every frame; redrawing all the shadows for that would
    // cost more than the rest of the frame)
    const c = shade0.current
    const moved = g.visible !== c.on || (g.visible && (Math.abs(g.position.y - c.y) > 0.004 || Math.abs(g.position.x - c.x) > 0.004 || Math.abs(g.position.z - c.z) > 0.004))
    const wasOn = c.on
    if (moved || (g.visible && (Math.abs(g.scale.y - c.s) > 0.08 * c.s || (!moving && !pace.eyeMoving && g.scale.y !== c.s)))) {
      c.on = g.visible
      c.x = g.position.x
      c.y = g.position.y
      c.z = g.position.z
      c.s = g.scale.y
      // (a pin that is only riding its room up under the pointer can wait, like the room's own shadow)
      if (moved && (moving || g.visible !== wasOn)) cast()
      else castSoon()
    }
    if (head.current) {
      head.current.opacity = o
      setTransparent(head.current, o < 0.995)
    }
    if (dotMat.current) {
      dotMat.current.opacity = o
      setTransparent(dotMat.current, o < 0.995)
    }
    if (badgeMat.current) badgeMat.current.opacity = o
    if (rimMat.current) {
      rimMat.current.opacity = o
      setTransparent(rimMat.current, o < 0.995)
    }
    if (dot.current) dot.current.visible = !badge.current
    // the spot stays on the floor while the pin falls or lifts, and tightens as the pin comes down onto it
    if (spotRef.current) {
      const air = dropY + rise.current * 0.12
      spotRef.current.visible = shown && o > 0.5
      spotRef.current.position.y = (0.04 - air) / Math.max(0.0001, g.scale.y)
      spotRef.current.scale.setScalar(1 - 0.45 * clamp01(air / 2.4))
    }
    faceDot(dot.current, g, camera)
    faceDot(badge.current, g, camera)
  })

  return (
    <group
      ref={group}
      visible={visible}
      position={[toWorldX(spot.x), 0, toWorldZ(spot.z)]}
      onClick={(e) => {
        if (mode !== 'browse' || !visible) return
        e.stopPropagation()
        selectTicket(t.key)
      }}
      onPointerOver={(e) => {
        if (!visible) return
        e.stopPropagation()
        setHover(t.key)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(null)
        document.body.style.cursor = ''
      }}
    >
      <mesh ref={spotRef} geometry={SPOT} material={spotMaterial()} raycast={noHit} renderOrder={1} />
      <mesh geometry={RIM}>
        <meshBasicMaterial ref={rimMat} color="#ffffff" side={THREE.BackSide} />
      </mesh>
      <mesh geometry={MARKER} castShadow>
        {/* nearly flat colour: a marker on a map, not a glossy ball. Half of it is lit, half is its own colour */}
        <meshStandardMaterial ref={head} color={shade} emissive={body} emissiveIntensity={hollow ? 0.3 : 0.5} roughness={1} envMapIntensity={0} />
      </mesh>
      <mesh ref={dot} geometry={DOT}>
        <meshBasicMaterial ref={dotMat} color={centre} />
      </mesh>
      {!(done && !counted) && (
        <mesh ref={badge} geometry={BADGE}>
          <meshBasicMaterial ref={badgeMat} map={glyph(t.category, centre)} transparent depthWrite={false} />
        </mesh>
      )}
      <Html portal={labels} position={[0, H + R + 0.36, 0]} center calculatePosition={crisp} zIndexRange={[50, 20]} style={{ pointerEvents: 'none' }}>
        <div className="pin-label" style={{ display: visible && (hovered || (selected && !inPanel)) ? undefined : 'none' }}>
          <b>{t.key}</b> {t.sample && t.summary.startsWith('Sample: ') ? (
            <>
              <span className="pin-sample">Sample</span> {t.summary.slice(8)}
            </>
          ) : (
            t.summary
          )}
          {roomOnly && <span className="pin-note"> · room only</span>}
        </div>
      </Html>
    </group>
  )
}

export function Pins({ column, counted }: { column: Set<string> | null; counted: Category | null }) {
  const tickets = useStore((s) => s.tickets)
  const history = useStore((s) => s.history)
  const view = useStore((s) => s.view)
  const nth: Record<number, number> = { 1: 0, 2: 0 }
  const fan = useMemo(() => {
    const out: Record<string, { x: number; z: number }> = {}
    if (!column || !counted) return out
    /** metres between two pins' centres: a head and a clear gap */
    const D = 0.86
    // the pipe stands where the two rooms overlap: pins keep clear of it
    const rooms = [...column].map(roomById)
    const px = (Math.max(...rooms.map((r) => r.x0)) + Math.min(...rooms.map((r) => r.x1))) / 2
    const pz = (Math.max(...rooms.map((r) => r.z0)) + Math.min(...rooms.map((r) => r.z1))) / 2
    // (the riser has a real pipe's girth now: the clearance grows with it)
    const CLEAR = 0.5 + TUNE.pipeR * 1.75
    // the two-floor view looks in from the south-west: on the floor, 'towards the camera' is this way
    const CAMX = -0.447
    const CAMZ = 0.894
    const REACH = 1.3
    // the two-floor view looks in over the west and south walls, which would hide a pin standing right behind them
    const NEAR = 1.05
    const FAR = 0.4
    for (const id of column) {
      const room = roomById(id)
      const ps = tickets
        .filter((t) => t.roomId === id && t.category === counted && t.daysAgo <= 90)
        .map((t) => ({ key: t.key, from: pinSpot(t)!, x: pinSpot(t)!.x, z: pinSpot(t)!.z }))
      // start every pin inside the part of the room the camera can see
      for (const p of ps) {
        p.x = Math.min(room.x1 - FAR, Math.max(room.x0 + NEAR, p.x))
        p.z = Math.min(room.z1 - NEAR, Math.max(room.z0 + FAR, p.z))
      }
      for (let it = 0; it < 240; it++) {
        for (const [i, p] of ps.entries()) {
          // the pipe, and the strip of floor in front of it (towards the camera): a pin standing there would have
          // its head across the pipe. Keep clear of the nearest point of that strip
          // (and the strip behind it: the riser is drawn over everything, so a pin standing behind it would be cut in two)
          const t = Math.min(REACH, Math.max(-REACH, (p.x - px) * CAMX + (p.z - pz) * CAMZ))
          const qx = px + CAMX * t
          const qz = pz + CAMZ * t
          let dx = p.x - qx
          let dz = p.z - qz
          let d = Math.hypot(dx, dz)
          if (d >= CLEAR) continue
          if (d < 1e-3) {
            // dead on the line: step off to the side, the same side every time for the same pin
            dx = -CAMZ * (i % 2 ? 1 : -1)
            dz = CAMX * (i % 2 ? 1 : -1)
            d = 1
          }
          p.x = Math.min(room.x1 - FAR, Math.max(room.x0 + NEAR, qx + (dx / d) * CLEAR))
          p.z = Math.min(room.z1 - NEAR, Math.max(room.z0 + FAR, qz + (dz / d) * CLEAR))
        }
        for (let i = 0; i < ps.length; i++)
          for (let j = i + 1; j < ps.length; j++) {
            let dx = ps[j].x - ps[i].x
            let dz = ps[j].z - ps[i].z
            let d = Math.hypot(dx, dz)
            if (d >= D) continue
            if (d < 1e-3) {
              // exactly on top of each other: pick a direction that depends only on which two they are
              dx = Math.cos(i * 2.4 + j)
              dz = Math.sin(i * 2.4 + j)
              d = 1
            }
            const push = (D - d) / 2
            ps[i].x -= (dx / d) * push
            ps[i].z -= (dz / d) * push
            ps[j].x += (dx / d) * push
            ps[j].z += (dz / d) * push
            for (const p of [ps[i], ps[j]]) {
              p.x = Math.min(room.x1 - FAR, Math.max(room.x0 + NEAR, p.x))
              p.z = Math.min(room.z1 - NEAR, Math.max(room.z0 + FAR, p.z))
            }
          }
      }
      for (const p of ps) out[p.key] = { x: p.x - p.from.x, z: p.z - p.from.z }
    }
    return out
  }, [tickets, column, counted])
  return (
    <>
      {tickets
        .filter((t) => t.roomId)
        .map((t) => (
          <Pin
            key={t.key}
            t={t}
            order={nth[roomById(t.roomId!).floor]++}
            fan={fan[t.key]}
            small={view !== 'all'}
            inColumn={!column || column.has(t.roomId!)}
            counted={!!column && column.has(t.roomId!) && t.category === counted && t.daysAgo <= 90}
            visible={(history || t.status !== 'done') && isVisible(roomById(t.roomId!).floor, view)}
          />
        ))}
    </>
  )
}

/** the pin you are placing: hollow and pulsing, so it never reads as a ticket yet */
export function DraftPin() {
  const draft = useStore((s) => s.draft)
  const merge = useStore((s) => s.merge)
  const ref = useRef<THREE.Group>(null)
  const dot = useRef<THREE.Mesh>(null)
  const ground = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera, size: view }) => {
    const g = ref.current
    if (!g) return
    const now = performance.now()
    if (merge) {
      stir()
      // "+ add me": the draft flies into the existing request's pin, then is gone
      const q = clamp01((now - merge.t0) / 480)
      const e = easeGlide(q)
      g.position.set(toWorldX(merge.fromX + (merge.toX - merge.fromX) * e), (merge.floor === 2 ? lift.y : 0) + Math.sin(Math.PI * q) * 1.2, toWorldZ(merge.fromZ + (merge.toZ - merge.fromZ) * e))
      g.scale.setScalar(Math.max(0.0001, (1 - q * 0.9) * screenScale(camera, g.position, view.height)))
      faceDot(dot.current, g, camera)
      if (q >= 1) useStore.setState({ merge: null })
      return
    }
    if (!draft) return
    // the pulse runs at 30 frames a second while somebody is about, and comes to rest with the page
    const live = pace.lively
    if (live > 0) ambient(30)
    g.position.set(toWorldX(draft.x), (draft.floor === 2 ? lift.y : 0) + Math.abs(Math.sin(clock.elapsedTime * 2.4)) * 0.07 * live, toWorldZ(draft.z))
    g.scale.setScalar(screenScale(camera, g.position, view.height))
    faceDot(dot.current, g, camera)
    if (ground.current) {
      const s = 1 + ((clock.elapsedTime * 1.2) % 1) * 1.4
      ground.current.scale.setScalar(s)
      ;(ground.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - ((clock.elapsedTime * 1.2) % 1)) * live
    }
  })
  if (!draft && !merge) return null
  return (
    <group ref={ref}>
      <mesh geometry={RIM}>
        <meshBasicMaterial color="#1868db" side={THREE.BackSide} />
      </mesh>
      <mesh geometry={MARKER}>
        <meshStandardMaterial color="#b9bdc4" emissive="#ffffff" emissiveIntensity={0.55} roughness={1} envMapIntensity={0} />
      </mesh>
      <mesh ref={dot} geometry={DOT}>
        <meshBasicMaterial color="#1868db" />
      </mesh>
      <mesh ref={ground} position={[0, 0.04, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.28, 0.36, 64]} />
        <meshBasicMaterial color="#1868db" transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
