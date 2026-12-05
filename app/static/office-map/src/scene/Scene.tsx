import { CameraControls, Html } from '@react-three/drei'
import { Canvas, addEffect, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FLOOR_GAP, FLOOR_NAMES, PLAN_D, PLAN_W, ROOMS, WALL_H, roomAt, toWorldX, toWorldZ, type Room } from '../data/office'
import { CATEGORIES } from '../data/tickets'
import { computeInsights, repeatRequests, type Insight } from '../insights'
import { noteFor, useStore } from '../store'
import { RoomNote } from '../ui/Note'
import { AgentCuePlayer, AgentLand, AgentStop, AgentTourChip } from './AgentCue'
import { useCueStage } from './cueStage'
import { FloorModel } from './FloorModel'
import { BOARD, Ground, RULER_FRONT, SLAB } from './Ground'
import { softBoxTexture } from './materials'
import { TUNE } from './tune'
import { CAM_K, CAM_MS, DROP_MS, FOV, GLASS_WAIT_MS, cast, clamp01, easeFlight, easeGlide, easeOut, easePop, eye, flight, lift, lively, pace, perf, presence, reducedMotion, roomsMoving, ruler, setLiftTarget, setPresence, shellMoving, stepLift, stepPresence, stepRooms, stepXray, stir, touched, wake, xray } from './motion'
import { NoteMarks } from './Notes'
import { DraftPin, Pins } from './Pins'
import { LabelLayer, useLabelLayer } from './labels'
import './scene.css'

/** fetched beside the bundle, not in front of it (see Effects.tsx); asked for at once, so it is usually there by the first frame */
const effects = import('./Effects')
const Effects = lazy(() => effects)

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
  return { D: hi, cx: (e.x0 + e.x1) / 2, cy: (e.y0 + e.y1) / 2, x0: e.x0, x1: e.x1, perPx: (2 * hi * T) / canvasH }
}

/** the agent's cues (brief 44): how much of the floor round a landing is in the picture, and where its views look from */
const LAND_AROUND = 3.1
const CUE_DIR = new THREE.Vector3(-0.2, 0.95, 0.74)
/** where the two-floor view of a stacked pair looks from: low enough that the floors' height reads as height (the
 *  upper room stands over the lower one, not behind it), high enough to look down into both rooms */
const PAIR_ELEV = (34 * Math.PI) / 180
const PAIR_DIR = new THREE.Vector3(-0.447 * Math.cos(PAIR_ELEV), Math.sin(PAIR_ELEV), 0.894 * Math.cos(PAIR_ELEV))
/** the shaft's corner lines between a stacked pair: one unit box and one material for all four */
const SHAFT_GEO = new THREE.BoxGeometry(0.045, 1, 0.045)
const SHAFT_MAT = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.72, depthTest: false })

/** room between the model and whatever it sits next to: a panel, a control, the map's edge */
const INSET = 26

/** where the camera is, what it looks at, and how far the picture is slid sideways to clear a panel */
type Shot = { p: THREE.Vector3; t: THREE.Vector3; o: THREE.Vector3 }
const TAU = Math.PI * 2
const sph = new THREE.Spherical()
const mid: Shot = { p: new THREE.Vector3(), t: new THREE.Vector3(), o: new THREE.Vector3() }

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

  // The app's own camera moves (a floor tab, a room, a panel opening) are timed here, not left to the controls'
  // spring: that spring is still creeping a second after the click, which is what read as lag on a floor switch.
  // A move takes CAM_MS, eases out from the first frame, and lands exactly. Dragging and the wheel stay the controls'.
  const move = useRef<{ t0: number; ms: number; soft: boolean; from: Shot; to: Shot; a: THREE.Spherical; b: THREE.Spherical } | null>(null)
  const here = (): Shot => {
    const c = ref.current!
    return { p: c.getPosition(new THREE.Vector3(), false), t: c.getTarget(new THREE.Vector3(), false), o: c.getFocalOffset(new THREE.Vector3(), false) }
  }
  const put = (s: Shot) => {
    const c = ref.current!
    void c.setLookAt(s.p.x, s.p.y, s.p.z, s.t.x, s.t.y, s.t.z, false)
    void c.setFocalOffset(s.o.x, s.o.y, s.o.z, false)
  }
  const go = (to: Shot, anim: boolean, ms = 0) => {
    if (!ref.current) return
    if (!anim) {
      move.current = null
      put(to)
    } else {
      const from = here()
      const a = new THREE.Spherical().setFromVector3(from.p.clone().sub(from.t))
      const b = new THREE.Spherical().setFromVector3(to.p.clone().sub(to.t))
      // turn the short way round
      b.theta = a.theta + ((((b.theta - a.theta + Math.PI) % TAU) + TAU) % TAU) - Math.PI
      // (while the agent shows something, a move is a flight: longer, and it eases in as well as out)
      move.current = { t0: performance.now(), ms: flight.ms || ms || CAM_MS, soft: flight.ms > 0, from, to, a, b }
    }
    wake()
  }
  // before the controls' own update (drei runs it at -1), so the frame that is drawn is the frame that was set
  useFrame(() => {
    const m = move.current
    if (!m || !ref.current) return
    const t = (performance.now() - m.t0) / m.ms
    if (t >= 1) {
      move.current = null
      put(m.to)
    } else {
      const e = m.soft ? easeFlight(t) : easeOut(t)
      sph.set(m.a.radius + (m.b.radius - m.a.radius) * e, m.a.phi + (m.b.phi - m.a.phi) * e, m.a.theta + (m.b.theta - m.a.theta) * e)
      mid.t.lerpVectors(m.from.t, m.to.t, e)
      mid.p.setFromSpherical(sph).add(mid.t)
      mid.o.lerpVectors(m.from.o, m.to.o, e)
      put(mid)
    }
    stir()
  }, -2)
  // a hand on the map takes over from a move that is still running
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const stop = () => {
      move.current = null
      // (and from whatever the agent was showing: brief 44)
      eye.grabbed?.()
    }
    // the agent's tour goes back to where the camera was, a view turned by hand included
    eye.capture = () => {
      const at = move.current?.to ?? here()
      return { shot: { p: at.p.clone(), t: at.t.clone(), o: at.o.clone() }, dist: dist.current }
    }
    eye.restore = (to, anim) => {
      dist.current = to.dist
      go(to.shot as Shot, anim)
    }
    c.addEventListener('controlstart', stop)
    c.addEventListener('control', stop)
    return () => {
      c.removeEventListener('controlstart', stop)
      c.removeEventListener('control', stop)
      eye.capture = eye.restore = null
    }
  }, [])

  /** panels and controls float over the map: what they leave free is where the model goes */
  const inset = (tallOnly = false) => {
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
      // (the two-floor view only gives way to a panel that runs down the side; a short card in a corner it sits beside)
      if (tallOnly && r.height < s.height * 0.5) continue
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

  /** the stacked pair's picture when the pipe is at the canvas centre: how far it reaches left and right of the pipe, and its middle's height (px) */
  const pair = useRef({ x0: -240, x1: 240, cy: 0 })
  /**
   * Where the two-floor view sits: the whole composition (the floor tags hanging off the stack's left, the stack, the
   * count's balloon and legend hanging off the pipe to the right) is centred in what the panels leave free, so the
   * stack lands left of centre and the balloon always fits.
   */
  const pairOffset = () => {
    const { left, right, top, bottom } = inset(true)
    const perPx = (2 * dist.current * Math.tan((FOV * Math.PI) / 360)) / size.height
    const free = size.width - left - right
    const L = -pair.current.x0 + 168
    const R = Math.max(pair.current.x1 + 24, 128 + 322)
    const spare = free - (L + R)
    const pipeX = spare >= 0 ? left + spare / 2 + L : left + free * 0.4
    const dx = pipeX - size.width / 2
    const dy = (top - bottom) / 2 - pair.current.cy
    return new THREE.Vector3(-dx * perPx, -dy * perPx, 0)
  }

  const applyOffset = (anim: boolean) => {
    const c = ref.current
    if (!c || aspect < 1) return
    // (a view turned by hand keeps its angle; a move still running keeps its destination)
    const base = move.current?.to ?? here()
    if (focus?.side) return go({ p: base.p, t: base.t, o: pairOffset() }, anim)
    const { left, right } = inset()
    const perPx = (2 * dist.current * Math.tan((FOV * Math.PI) / 360)) / size.height
    go({ p: base.p, t: base.t, o: new THREE.Vector3((-(left - right) / 2) * perPx, 0, 0) }, anim)
  }

  /** an overview: the whole of `box`, seen from `dir`, fitted to the free rectangle with the inset all round */
  const overview = (box: THREE.Box3, target: THREE.Vector3, dir: THREE.Vector3, anim: boolean, up = 0) => {
    const { left, right, top, bottom } = inset()
    const pad = Math.min(INSET, size.width * 0.04)
    const w = Math.max(120, size.width - left - right - pad * 2)
    const h = Math.max(120, size.height - top - bottom - pad * 2)
    const fit = fitBox(box, target, dir, w, h, size.height)
    dist.current = fit.D
    const p = dir.clone().normalize().multiplyScalar(fit.D).add(target)
    // slide the picture so the model's middle lands on the free rectangle's middle
    // (a touch left of centre: the model's shadow falls to the right and weighs that side down)
    const sx = (left - right) / 2 - fit.cx - Math.min(10, size.width * 0.012)
    // beside a panel, which hangs from the top, the model sits a little above the middle of what is free
    // (`up`: a floor on its own sits a little above the middle, leaving the mat below it for the ruler)
    const sy = (top - bottom) / 2 - fit.cy - (left || right ? h * 0.06 : 0) - up
    go({ p, t: target.clone(), o: new THREE.Vector3(-sx * fit.perPx, -sy * fit.perPx, 0) }, anim)
    // the ruler lies on the mat in front of the model. On a wide map (a big desktop window) the model fills the
    // height, and the ruler ran under the floor tabs with its "20 m" cut by the bottom edge: it shows only where
    // the whole of it is clear, and the model keeps its size
    const f = dir.clone().normalize().negate()
    const r = new THREE.Vector3().crossVectors(f, UP).normalize()
    const u = new THREE.Vector3().crossVectors(r, f)
    const v = new THREE.Vector3(0, 0, PLAN_D / 2 + RULER_FRONT).sub(target)
    const y = (-v.dot(u) * size.height) / 2 / (Math.max(0.5, fit.D + v.dot(f)) * Math.tan((FOV * Math.PI) / 360)) + sy
    const fits = y < size.height / 2 - bottom - 8
    if (fits !== ruler.fits) {
      ruler.fits = fits
      wake()
    }
  }

  const frame = (anim: boolean) => {
    const c = ref.current
    if (!c) return
    // a room or one request: the room and a strip of its neighbours, centred in what the panels leave free
    const floor = view === 'all' ? (focus && focus.y > FLOOR_GAP / 2 ? 2 : 1) : view
    const room = focus && !focus.side ? roomAt(floor, focus.x + PLAN_W / 2, focus.z + PLAN_D / 2) : undefined
    if (focus && room && aspect >= 1) {
      // one request comes a little closer than its whole room
      // (a stop on the agent's tour comes closer: the room is what is being shown)
      const cue = useCueStage.getState()
      // (with the room's panel open the room itself is the picture: closer, and in the middle of what is free)
      const around = cue.stop ? 2.3 : roomView ? 3.1 : 4.4
      // the strip stops a little way past the outside walls: a corner room is framed with the rooms beside it and
      // a margin of mat, so it sits inside the picture and not jammed into its corner
      const edge = roomView && !cue.stop && !cue.land ? 2.5 : 0.9
      const box = new THREE.Box3(
        new THREE.Vector3(Math.max(-PLAN_W / 2 - edge, toWorldX(room.x0) - around), focus.y - 0.2, Math.max(-PLAN_D / 2 - edge, toWorldZ(room.z0) - around)),
        new THREE.Vector3(Math.min(PLAN_W / 2 + edge, toWorldX(room.x1) + around), focus.y + WALL_H + 0.9, Math.min(PLAN_D / 2 + edge, toWorldZ(room.z1) + around)),
      )
      const mid = new THREE.Vector3(toWorldX((room.x0 + room.x1) / 2), focus.y, toWorldZ((room.z0 + room.z1) / 2))
      if (cue.land) {
        // a request the agent just placed: a few metres round the spot itself, so the line, the pin and its label are the picture
        const x = toWorldX(cue.land.x)
        const z = toWorldZ(cue.land.z)
        box.min.set(Math.max(-PLAN_W / 2 - edge, x - LAND_AROUND), focus.y - 0.2, Math.max(-PLAN_D / 2 - edge, z - LAND_AROUND))
        box.max.set(Math.min(PLAN_W / 2 + edge, x + LAND_AROUND), focus.y + WALL_H + 0.9, Math.min(PLAN_D / 2 + edge, z + LAND_AROUND))
        mid.set(x, focus.y, z)
      }
      // (the agent's views look in from the same side as the two-floor view, so going to glass and back is a short turn)
      overview(box, mid, cue.land || cue.stop ? CUE_DIR : new THREE.Vector3(0.35, 0.95, 0.75), anim)
    } else if (focus && focus.side && aspect < 1) {
      // the two-floor view on a phone: fit the whole stack (both rooms and the shaft between) to the tall map,
      // instead of the fixed distance below, which left the pair outside the picture
      // (the frame's middle sits to the stack's right, so the stack lands left of centre and the count's legend,
      // which hangs off the pipe to the right, stays in the picture)
      const R = 4.4
      const right = new THREE.Vector3().crossVectors(PAIR_DIR.clone().negate(), UP).normalize().multiplyScalar(1.7)
      const c = new THREE.Vector3(focus.x, focus.y, focus.z).add(right)
      const box = new THREE.Box3(new THREE.Vector3(c.x - R, -0.2, c.z - R), new THREE.Vector3(c.x + R, FLOOR_GAP + WALL_H + 0.3, c.z + R))
      overview(box, c, PAIR_DIR.clone(), anim)
    } else if (focus && focus.side) {
      // the two-floor view: the stacked pair fills most of the map's height, seen from the side and high enough to
      // look down into both rooms, so pins behind a near wall still show. It glides in a beat slower than a floor
      // switch: this is the payoff's establishing move
      const s = useStore.getState()
      const shown = useCueStage.getState().column ?? computeInsights(s.tickets).find((i) => i.id === s.activeInsight)
      const rooms = shown?.stacked ? [shown.room, shown.stacked.room] : null
      const box = rooms
        ? new THREE.Box3(
            new THREE.Vector3(toWorldX(Math.min(...rooms.map((r) => r.x0))), -0.1, toWorldZ(Math.min(...rooms.map((r) => r.z0)))),
            new THREE.Vector3(toWorldX(Math.max(...rooms.map((r) => r.x1))), FLOOR_GAP + WALL_H + 0.1, toWorldZ(Math.max(...rooms.map((r) => r.z1)))),
          )
        : new THREE.Box3(new THREE.Vector3(focus.x - 2.6, -0.1, focus.z - 2.6), new THREE.Vector3(focus.x + 2.6, FLOOR_GAP + WALL_H + 0.1, focus.z + 2.6))
      const t = new THREE.Vector3(focus.x, focus.y - 0.2, focus.z)
      const { left, right } = inset(true)
      const fit = fitBox(box, t, PAIR_DIR, Math.max(220, size.width - left - right - 400), size.height * TUNE.pairFill, size.height)
      dist.current = fit.D
      pair.current = { x0: fit.x0, x1: fit.x1, cy: fit.cy }
      go({ p: PAIR_DIR.clone().multiplyScalar(fit.D).add(t), t, o: pairOffset() }, anim, TUNE.pairMs)
    } else if (focus) {
      const set =(px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
        dist.current = Math.hypot(px - tx, py - ty, pz - tz)
        go({ p: new THREE.Vector3(px, py, pz), t: new THREE.Vector3(tx, ty, tz), o: (move.current?.to ?? here()).o.clone() }, anim)
      }
      const m = aspect < 1 ? Math.min(2.1, 1.25 / aspect) : 1
      // a close-up beside a panel on a narrow map: back off a little so the whole room stays clear of the panel
      const { left, right } = aspect >= 1 ? inset() : { left: 0, right: 0 }
      const clear = (size.width - left - right) / size.height
      const back = aspect >= 1 && clear < 0.8 ? Math.min(1.3, 0.8 / clear) : 1
      const d = 12.4 * CAM_K * focus.dist * back * (aspect < 1 ? Math.min(1.5, m * 0.8) : 1)
      set(focus.x + d * 0.35, focus.y + d * 0.95, focus.z + d * 0.75, focus.x, focus.y, focus.z)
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
    wake()
    // focusN is the trigger; focus and view are read at that moment
  }, [focusN])

  // a panel opening or closing without a camera move still re-centres the model. Checked five times a second off a
  // timer: the frame loop only runs while something moves, and a panel can open while the map is at rest
  const last = useRef('')
  const check = useRef(() => {})
  check.current = () => {
    if (!pace.shown) return
    const { left, right, bottom } = inset()
    const key = `${Math.round(left)}:${Math.round(right)}:${Math.round(bottom)}:${size.width}:${size.height}`
    if (key === last.current) return
    last.current = key
    // an overview re-fits to the space that is left; a close-up only slides sideways, so a hand-turned view survives
    // (the two-floor pair; a room close-up re-fits like an overview)
    if (useStore.getState().focus?.side) applyOffset(!reducedMotion)
    else frame(!reducedMotion)
    wake()
  }
  useEffect(() => {
    check.current()
    const id = setInterval(() => check.current(), 200)
    return () => clearInterval(id)
  }, [])

  // (smoothTime is the wheel and the keys; the app's own moves are timed above)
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
  const wasMoving = useRef(true)
  const wasShell = useRef(true)
  useEffect(() => {
    setLiftTarget(view === 'all' ? FLOOR_GAP : 0)
    const on1 = view === 1 || view === 'all'
    const on2 = view === 2 || view === 'all'
    // one floor replacing the other in the same place: the new one waits for the old one to sink
    // (a floor joining a stacked pair that is turning to glass comes in once the glass is there)
    const late = columnOn ? GLASS_WAIT_MS : 0
    setPresence(1, on1, presence[2].to === 1 && !on2, late)
    setPresence(2, on2, presence[1].to === 1 && !on1, late)
    wake()
  }, [view])
  useEffect(() => {
    xray.target = columnOn ? 1 : 0
    wake()
  }, [columnOn])
  useFrame((_, dt) => {
    const now = performance.now()
    const step = Math.min(dt, 0.05)
    stepLift(now)
    stepPresence(now)
    stepRooms(step)
    stepXray(step)
    lively(now)
    // in the x-ray the ghosted building should not carry the pair's shadows across the picture
    if (sun.current) sun.current.shadow.intensity = LOOK.shadow * (1 - 0.7 * xray.v)
    // floors, walls and furniture are moving: another frame, and the shadows with it. One frame more once they
    // have landed, so everything that follows these values is drawn at rest
    const shell = shellMoving(now)
    // (a room rising 5 cm under the pointer moves its shadow by less than a pixel: the shadows are redrawn once,
    // when it has landed, and not on every frame of every hover)
    const moving = shell || roomsMoving()
    if (moving || wasMoving.current) stir()
    if (shell || wasShell.current || (wasMoving.current && !moving)) cast()
    wasMoving.current = moving
    wasShell.current = shell
  })
  return null
}

/**
 * Draws only when something moves. The canvas is on frameloop="demand"; this is the one place that knows why a
 * frame is being drawn and what it can skip: the shadow map is redrawn only on frames where a caster moved,
 * every material is compiled on the first frame (shown or not, so a floor switch never waits for a shader), and
 * nothing at all is drawn while the tab is hidden or the map is scrolled out of sight.
 */
function Pacer() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const clock = useThree((s) => s.clock)
  const setFrameloop = useThree((s) => s.setFrameloop)
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false
    // the scene is still being put together: shadows on every frame for the first second and a half
    cast(1500)
    // once the model has stood up, and before anybody is likely to click: compile what is not showing yet
    const warm = setTimeout(() => {
      pace.compile = true
      wake()
    }, 1400)
    // the first frame after a rest would otherwise get the whole rest as its time step, and every ease would jump
    const real = clock.getDelta.bind(clock)
    clock.getDelta = () => Math.min(real(), 0.05)
    const before = scene.onBeforeRender
    scene.onBeforeRender = (renderer, sc, cam) => {
      pace.shadowAge++
      if (pace.shadows || (pace.shadowsSoon && (!pace.eyeMoving || pace.shadowAge >= 6))) {
        renderer.shadowMap.needsUpdate = true
        pace.shadows = pace.shadowsSoon = false
        pace.shadowAge = 0
      }
      if (pace.compile) {
        pace.compile = false
        ;(renderer as THREE.WebGLRenderer).compile(sc, cam)
        // the two-floor x-ray turns solid materials see-through, and three keeps a separate shader for that: one
        // see-through twin of each kind of solid material is compiled now, so the first x-ray does not wait for them
        const kinds = new Set<string>()
        const stand = new THREE.Group()
        sc.traverse((o) => {
          const mesh = o as THREE.Mesh
          const m = mesh.material as THREE.MeshStandardMaterial | undefined
          if (!mesh.isMesh || !m || Array.isArray(m) || m.transparent) return
          const kind = [m.type, m.vertexColors, !!m.map, m.side, !!mesh.geometry.attributes.color, mesh.receiveShadow].join()
          if (kinds.has(kind)) return
          kinds.add(kind)
          const twin = m.clone()
          twin.transparent = true
          twins.push(twin)
          const t = new THREE.Mesh(mesh.geometry, twin)
          t.receiveShadow = mesh.receiveShadow
          stand.add(t)
        })
        ;(renderer as THREE.WebGLRenderer).compile(stand, cam, sc as THREE.Scene)
      }
    }
    // (the twins stay alive for as long as the map does: a shader with no material left is thrown away)
    const twins: THREE.Material[] = []
    wake(1500)
    return () => {
      clearTimeout(warm)
      for (const t of twins) t.dispose()
      scene.onBeforeRender = before
      clock.getDelta = real
    }
  }, [gl, scene, clock])
  useEffect(() => {
    let onscreen = true
    let mine = true
    const apply = () => {
      const shown = !document.hidden && onscreen
      if (shown === mine) return
      mine = shown
      shownMaps += shown ? 1 : -1
      pace.shown = shownMaps > 0
      setFrameloop(shown ? 'demand' : 'never')
      if (shown) wake(300)
    }
    shownMaps++
    pace.shown = true
    const io = new IntersectionObserver((es) => {
      onscreen = es[es.length - 1].isIntersecting
      apply()
    })
    io.observe(gl.domElement)
    document.addEventListener('visibilitychange', apply)
    apply()
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const
    for (const e of events) window.addEventListener(e, touched, { passive: true, capture: true })
    // anything the store changes can change the picture: draw, and keep drawing long enough for React to commit it.
    // Pins and rooms can come and go with it, so the shadows are redrawn too (not for a pin hover: nothing moves a shadow)
    const off = useStore.subscribe((now, was) => {
      wake(250)
      if (now.hoverTicket === was.hoverTicket) cast(250)
    })
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', apply)
      for (const e of events) window.removeEventListener(e, touched, { capture: true })
      off()
      if (mine) shownMaps--
      pace.shown = shownMaps > 0
    }
  }, [gl, setFrameloop])
  const eye = useRef({ p: new THREE.Vector3(), q: new THREE.Quaternion() })
  useFrame(() => {
    pace.frames++
    const now = performance.now()
    if (now < pace.awakeUntil) stir()
    if (now < pace.castUntil) pace.shadows = true
    // a shadow that was put off is drawn on the next frame the camera is still
    if (pace.shadowsSoon) stir()
    // the camera turning: one frame more after it stops, so whatever waits for it to rest (a pin's shadow) is drawn
    const e = eye.current
    pace.eyeMoving = !e.p.equals(camera.position) || !e.q.equals(camera.quaternion)
    if (pace.eyeMoving) {
      e.p.copy(camera.position)
      e.q.copy(camera.quaternion)
      stir()
    }
  })
  return null
}
/** maps on the page that are showing right now (the builder's preview is a second one) */
let shownMaps = 0
// once for the page, before each round of frames: was a full-rate frame asked for during the last one?
addEffect(() => {
  pace.wasHot = pace.hot
  pace.hot = false
})

/** soft daylight from all round (a studio room, built in code, no file to fetch): what gives pin heads and tiles their sheen */
function Daylight() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = LOOK.env
    wake()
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
  hemi: TUNE.hemi,
  sun: TUNE.sun,
  sunColor: '#fff4e4',
  env: 0.18,
  /** how dark the sun's cast shadows fall, 0..1 */
  shadow: TUNE.shadow,
  shadowRadius: 3.8,
  // wide and soft: at overview size a tight radius is a pixel or two and reads as no contact shading at all
  ao: TUNE.ao,
  aoColor: '#1a2540',
  aoRadius: 0.7,
}

/** mid: everything high has, drawn at three quarters of the pixel ratio (the frame is fill-bound: 3.8 ms against 6.5 on an M5 Pro) */
type Quality = 'high' | 'mid' | 'low'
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

/**
 * If the machine can't hold 50 fps while the map moves, draw fewer pixels (the same picture, a little softer); if
 * it can't hold 30 with the extras on (a software renderer, an old laptop), drop them.
 */
function Governor({ onSlow }: { onSlow: (fps: number) => void }) {
  const t0 = useRef(0)
  const last = useRef(0)
  const busy = useRef(0)
  const frames = useRef(0)
  const slow = useRef(0)
  const soft = useRef(0)
  useFrame(() => {
    const now = performance.now()
    if (!t0.current) t0.current = now + 1200 // let the first frames compile shaders
    const before = last.current
    last.current = now
    if (now < t0.current || !before) return
    // the map draws only while something moves, so frames are timed only when one follows straight on from another
    // (a frame after a rest, or one of the slow breath's, says nothing about the machine)
    if (!pace.wasHot || now - before > 250) return
    frames.current++
    busy.current += now - before
    if (busy.current < 1500) return
    const fps = (frames.current * 1000) / busy.current
    frames.current = 0
    busy.current = 0
    slow.current = fps < 30 ? slow.current + 1 : 0
    soft.current = fps < 50 ? soft.current + 1 : 0
    if (slow.current >= 2) onSlow(0)
    else if (soft.current >= 2) {
      soft.current = 0
      onSlow(fps)
    }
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
function XrayPipe({ insight, cue = false }: { insight: Insight; cue?: boolean }) {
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
  // (shown by the agent, the pair is only on stage for a few seconds: the pipe starts as soon as Level 2 has lifted)
  const t0 = useMemo(() => performance.now() + (cue ? 420 : 700), [insight.id])
  const shaft = useRef<THREE.Group>(null)
  const halo = useRef<THREE.Mesh>(null)
  const bead = useRef<THREE.Mesh>(null)
  const pipeMat = useRef<THREE.MeshStandardMaterial>(null)
  const ringA = useRef<THREE.Mesh>(null)
  const ringB = useRef<THREE.Mesh>(null)
  const under = useRef<THREE.Mesh>(null)
  /** when the last counted pin landed on the drawn pipe: the one climax (0: not yet) */
  const climax = useRef(0)
  const a = insight.room
  const b = insight.stacked!.room
  const upper = a.floor === 2 ? a : b
  const lower = a.floor === 2 ? b : a
  const x = toWorldX((Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2)
  const z = toWorldZ((Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2)
  const landings = useMemo(
    () =>
      // the same requests the chat counts (shared/insights.js), so the pipe's number is the chat's number
      repeatRequests(tickets, insight).map((t) => (drops[t.key] ?? 0) + DROP_MS),
    [tickets, drops, a.id, b.id, insight.category],
  )
  const progress = useRef(0)

  useFrame(() => {
    const now = performance.now()
    const p = reducedMotion ? 1 : easeGlide(clamp01((now - t0) / 560))
    progress.current = p
    const h = Math.max(0.001, lift.y * p)
    if (pipe.current) {
      pipe.current.scale.y = h
      pipe.current.position.y = lift.y - h / 2
    }
    // the collars pop: the upper one as the pipe leaves its slab, the lower one as the pipe lands on the floor below
    const pop = (after: number) => Math.max(0.001, reducedMotion ? 1 : easePop((now - t0 - after) / 300))
    if (collarTop.current) {
      collarTop.current.position.y = lift.y - 0.03
      const k = pop(0)
      collarTop.current.scale.set(k, 1, k)
    }
    if (collarBase.current) {
      const k = pop(230)
      collarBase.current.scale.set(k, 1, k)
    }
    if (under.current) (under.current.material as THREE.MeshBasicMaterial).opacity = 0.62 * xray.v
    // the shaft's corners come down from the upper room's frame to the lower one's with the pipe
    if (shaft.current) {
      shaft.current.visible = p > 0.01
      for (const m of shaft.current.children) {
        m.scale.y = h
        m.position.y = lift.y + WALL_H + 0.07 - h / 2
      }
    }
    const n = reducedMotion ? landings.length : landings.filter((t) => now >= t).length
    if (count.current && count.current.textContent !== String(n)) {
      count.current.textContent = String(n)
      if (!reducedMotion)
        // each landing ticks the figure; the last one lands it (the product's snap curve, kept for this beat)
        count.current.animate([{ transform: n === landings.length ? 'scale(0.7)' : 'scale(1.1)' }, { transform: 'scale(1)' }], {
          duration: n === landings.length ? 520 : 180,
          easing: n === landings.length ? 'cubic-bezier(0.34, 1.56, 0.64, 1)' : 'cubic-bezier(0.16, 1, 0.3, 1)',
        })
    }
    // the climax, once: the pipe is drawn and the last pin has landed. A ring runs out across each floor from the
    // pipe, the pipe brightens for a moment, and the balloon answers with a ring of its own (scene.css)
    if (!climax.current && p >= 1 && landings.length > 0 && n === landings.length) {
      climax.current = reducedMotion ? -1 : now
      label.current?.classList.add('is-full')
    }
    const c = climax.current > 0 ? clamp01((now - climax.current) / 820) : 1
    for (const [i, r] of [ringA.current, ringB.current].entries()) {
      if (!r) continue
      r.visible = c < 1
      r.position.y = (i ? lift.y : 0) + 0.07
      r.scale.setScalar(0.35 + 2.3 * easeGlide(c))
      ;(r.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - c) * (1 - c)
    }
    if (pipeMat.current) pipeMat.current.emissiveIntensity = 0.6 + 0.55 * (1 - c) * (1 - c)
    if (c < 1) stir()
    // the callout waits for its first landed pin, so the balloon never reads "0"
    const on = p > 0.6 && (n > 0 || landings.length === 0) ? '1' : '0'
    for (const el of [label.current, tagA.current, tagB.current]) if (el) el.style.opacity = on
    // the agent's cue: the drawn pipe glows, a soft sleeve of light that swells once, and a bead runs its length twice
    if (cue && halo.current && bead.current) {
      const q = reducedMotion ? 1 : clamp01((now - t0 - 380) / 1900)
      const glow = p >= 1 ? 0.2 + 0.2 * Math.sin(Math.PI * Math.min(1, q * 1.6)) * (1 - q * 0.4) : 0.2 * p
      halo.current.scale.y = h
      halo.current.position.y = lift.y - h / 2
      ;(halo.current.material as THREE.MeshBasicMaterial).opacity = glow
      const run = (q * 2) % 1
      bead.current.visible = !reducedMotion && q > 0 && q < 1
      bead.current.position.y = lift.y * easeGlide(run)
      ;(bead.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * run)
      if (q < 1) stir()
    }
    // until the pipe is drawn and every counted pin has landed
    if (p < 1 || n < landings.length) stir()
  })

  // the count hangs off the pair's right-hand front corner (the corner furthest right on screen), 24 px clear
  const sx0 = toWorldX(Math.max(a.x0, b.x0))
  const sx1 = toWorldX(Math.min(a.x1, b.x1))
  const sz0 = toWorldZ(Math.max(a.z0, b.z0))
  const sz1 = toWorldZ(Math.min(a.z1, b.z1))
  const shaftCorners = [[sx0, sz0], [sx1, sz0], [sx0, sz1], [sx1, sz1]]
  const cardX = toWorldX(Math.max(a.x1, b.x1)) - x
  const cardZ = toWorldZ(Math.max(a.z1, b.z1)) - z
  const side = toWorldX(Math.min(a.x0, b.x0)) - 0.08
  const front = toWorldZ(Math.max(a.z1, b.z1))
  const n = (r: Room) => (r.id === a.id ? insight.count : insight.stacked!.count)
  const known = noteFor(notes, upper.id, insight.category) ?? noteFor(notes, lower.id, insight.category)
  return (
    <>
      {/* the lower room's plate floats over the glass office: a soft shadow under it sets it down on the mat */}
      <mesh ref={under} position={[toWorldX((lower.x0 + lower.x1) / 2) + 0.3, -SLAB + 0.012, toWorldZ((lower.z0 + lower.z1) / 2) - 0.25]} rotation-x={-Math.PI / 2} renderOrder={1}>
        <planeGeometry args={[(lower.x1 - lower.x0 + 0.7) / 0.6, (lower.z1 - lower.z0 + 0.7) / 0.6]} />
        <meshBasicMaterial map={softBoxTexture()} color="#16223f" transparent opacity={0} depthWrite={false} />
      </mesh>
      <RoomFrame room={lower} y={() => 0} grow={() => progress.current} />
      <RoomFrame room={upper} y={() => lift.y} grow={() => progress.current} />
      {/* one room over the other: the four corners of the spot they share, drawn as a shaft from frame to frame */}
      <group ref={shaft} visible={false}>
        {shaftCorners.map(([sx, sz], i) => (
          <mesh key={i} position={[sx, 0, sz]} geometry={SHAFT_GEO} material={SHAFT_MAT} renderOrder={8} />
        ))}
      </group>
      <group position={[x, 0, z]}>
        {/* the riser: a real pipe's girth, lit by the same sun as the model so it reads as round, never hidden by a wall */}
        <mesh ref={pipe} renderOrder={10}>
          <cylinderGeometry args={[TUNE.pipeR, TUNE.pipeR, 1, 32]} />
          <meshStandardMaterial ref={pipeMat} color="#075f61" emissive={TEAL} emissiveIntensity={0.6} roughness={0.5} envMapIntensity={0} depthTest={false} transparent opacity={0.98} />
        </mesh>
        {[ringA, ringB].map((r, i) => (
          <mesh key={i} ref={r} rotation-x={-Math.PI / 2} renderOrder={9} visible={false}>
            <ringGeometry args={[0.93, 1, 72]} />
            <meshBasicMaterial color="#19c2c2" depthTest={false} depthWrite={false} transparent opacity={0} side={THREE.DoubleSide} />
          </mesh>
        ))}
        {cue && (
          <>
            <mesh ref={halo} renderOrder={9}>
              <cylinderGeometry args={[0.2, 0.2, 1, 24, 1, true]} />
              <meshBasicMaterial color="#19c2c2" depthTest={false} depthWrite={false} transparent opacity={0} side={THREE.DoubleSide} />
            </mesh>
            <mesh ref={bead} renderOrder={12} visible={false}>
              <sphereGeometry args={[0.13, 20, 14]} />
              <meshBasicMaterial color="#d9fbfb" depthTest={false} depthWrite={false} transparent opacity={0} />
            </mesh>
          </>
        )}
        {/* a collar where the riser meets each slab: a flange on the lower floor, a sleeve through the upper plate */}
        <mesh ref={collarBase} position={[0, 0.04, 0]} renderOrder={11}>
          <cylinderGeometry args={[TUNE.pipeR * 1.75, TUNE.pipeR * 1.75, 0.08, 40]} />
          <meshStandardMaterial color="#064d50" emissive="#0b8686" emissiveIntensity={0.6} roughness={0.5} envMapIntensity={0} depthTest={false} transparent />
        </mesh>
        <mesh ref={collarTop} renderOrder={11}>
          <cylinderGeometry args={[TUNE.pipeR * 1.75, TUNE.pipeR * 1.75, 0.16, 40]} />
          <meshStandardMaterial color="#064d50" emissive="#0b8686" emissiveIntensity={0.6} roughness={0.5} envMapIntensity={0} depthTest={false} transparent />
        </mesh>
        {/* the callout hangs off the pipe itself: its anchor is a point on the pipe, so the leader's dot lands on it from any camera */}
        <Html portal={labels} position={[0, FLOOR_GAP * 0.5 + WALL_H * 0.5, 0]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
          {/* (it and the two tags start hidden: they belong to the drawn pipe, and the frame loop brings them in with it) */}
          {/* a drawing's callout: a leader runs back to the stack, the count is the figure, the rest is its legend (see scene.css) */}
          <div ref={label} className="pipe-tag" data-testid="om-pipe-tag" style={{ opacity: 0 }}>
            <span className="pipe-lead" aria-hidden="true" />
            <span className="pipe-fig">
              <span ref={count} className="pipe-count">
                0
              </span>
            </span>
            <span className="pipe-what">
              <b>{CATEGORIES[insight.category].noun} requests</b>
              <span className="pipe-where">one spot, two floors</span>
              <span className="pipe-span">last 90 days</span>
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
        <div ref={tagA} className="stack-tag" style={{ opacity: 0 }}>
          <span className="stack-lvl">{FLOOR_NAMES[upper.floor]}</span><span className="stack-room"> {upper.name}</span> <b>{n(upper)}</b>
          <span className="stack-lead" aria-hidden="true" />
        </div>
      </Html>
      <Html portal={labels} position={[side, WALL_H * 0.5, front - 0.4]} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
        <div ref={tagB} className="stack-tag" style={{ opacity: 0 }}>
          <span className="stack-lvl">{FLOOR_NAMES[lower.floor]}</span><span className="stack-room"> {lower.name}</span> <b>{n(lower)}</b>
          <span className="stack-lead" aria-hidden="true" />
        </div>
      </Html>
    </>
  )
}

/** a room label that would show half-hidden under a floating panel steps away instead (see scene.css) */
function useLabelTidy(layer: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let seen = -1
    let quiet = 0
    const tick = () => {
      // labels move only when a frame is drawn: once the map has been at rest for a few ticks there is nothing to tidy
      // (a panel that opens or closes moves the camera, which draws frames)
      // (still looked at every fifth tick, for a panel that opened without moving anything)
      if (pace.frames === seen && ++quiet > 4 && quiet % 5) return
      if (pace.frames !== seen) quiet = 0
      seen = pace.frames
      const el = layer.current
      const stage = el?.closest('.stage')
      if (!el || !stage) return
      const panels = [...stage.querySelectorAll(':scope > .insights, :scope > .room-panel, :scope > .dialog, :scope > .ag-panel')].map((p) => p.getBoundingClientRect()).filter((r) => r.width > 0)
      // (the agent's "Placed by" label, while it shows, has the same right of way: brief 44)
      for (const p of el.querySelectorAll<HTMLElement>('.agent-placed')) if (Number(p.style.opacity) > 0.3) panels.push(p.getBoundingClientRect())
      const map = el.getBoundingClientRect()
      for (const l of el.querySelectorAll<HTMLElement>('.room-label, .floor-tag')) {
        const r = l.getBoundingClientRect()
        // cut by the map's own edge (the model slid over to clear a panel): a half label reads as a mistake
        const cut = r.width > 0 && map.width > 0 && (r.left < map.left + 2 || r.right > map.right - 2) && r.right > map.left && r.left < map.right
        const under = cut || (r.width > 0 && panels.some((p) => r.right > p.left - 6 && r.left < p.right + 6 && r.bottom > p.top - 6 && r.top < p.bottom + 6))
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
  // the agent's cue can put a stacked pair on stage by itself, for a few seconds (brief 44)
  const cuePair = useCueStage((s) => s.column)
  const insight = useMemo(() => {
    if (cuePair && view === 'all') return cuePair
    const i = computeInsights(tickets).find((x) => x.id === activeInsight)
    return i && i.stacked && view === 'all' ? i : null
  }, [tickets, activeInsight, view, cuePair])
  const column = useMemo(() => (insight ? new Set([insight.room.id, insight.stacked!.room.id]) : null), [insight])
  const showL1 = view === 1 || view === 'all'
  const showL2 = view === 2 || view === 'all'
  const layer = useRef<HTMLDivElement>(null)
  useLabelTidy(layer)
  // full quality: drawn at 1.5x to 2x (capped) with 4x multisampling, soft contact shading and an edge-smoothing pass
  const [quality, setQuality] = useState<Quality>(() => pinned() ?? (softwareRenderer() ? 'low' : 'high'))
  const ratio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const dpr = quality === 'high' ? Math.min(2, Math.max(1.5, ratio)) : quality === 'mid' ? Math.max(1, Math.min(1.5, ratio * 0.75)) : Math.min(1.25, ratio)
  perf.low = quality === 'low'
  useEffect(() => {
    wake(500)
    cast(500)
  }, [quality])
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
          frameloop="demand"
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
            shadow-mapSize={quality !== 'low' ? [4096, 4096] : [1024, 1024]}
            shadow-camera-left={-reach}
            shadow-camera-right={reach}
            shadow-camera-top={reach}
            shadow-camera-bottom={-reach}
            shadow-camera-near={1}
            shadow-camera-far={90}
            shadow-radius={quality !== 'low' ? L.shadowRadius : 3}
            shadow-bias={-0.0003}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[14, 10, -8]} intensity={0.2} color="#d6e4ff" />
          <Daylight />
          <Pacer />
          {quality !== 'low' && !pinned() && <Governor onSlow={(fps) => setQuality((q) => (fps < 30 ? 'low' : q === 'high' ? 'mid' : q))} />}
          <Drivers columnOn={!!column} sun={sun} />
          <Ground />
          <FloorModel floor={1} visible={showL1} showLabels={view !== 'all'} column={column} />
          <FloorModel floor={2} visible={showL2} showLabels={view !== 'all'} column={column} />
          <Pins column={column} counted={insight?.category ?? null} />
          <NoteMarks column={column} />
          <DraftPin />
          {insight && <XrayPipe key={insight === cuePair ? `cue:${insight.id}` : insight.id} insight={insight} cue={insight === cuePair} />}
          <AgentCuePlayer />
          <AgentLand />
          <AgentStop />
          <CameraDirector />
          <ScreenProbe />
          {quality !== 'low' && (
            <Suspense fallback={null}>
              <Effects ao={L.ao} aoColor={L.aoColor} aoRadius={L.aoRadius} />
            </Suspense>
          )}
        </Canvas>
      </LabelLayer.Provider>
      <div ref={layer} className="label-layer" />
      <AgentTourChip />
    </div>
  )
}
