// Shared animation state for the 3D scene, read inside useFrame so nothing re-renders per frame.
import { invalidate } from '@react-three/fiber'
import { FLOOR_GAP } from '../data/office'

/** a longer lens than three's default: the office reads as a model on a desk, not a room you stand in */
export const FOV = 30
/** how much further back the camera sits than it did at 38 degrees, to frame the same thing */
export const CAM_K = Math.tan((38 * Math.PI) / 360) / Math.tan((FOV * Math.PI) / 360)

export const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** ease-snap: cubic-bezier(0.34, 1.56, 0.64, 1), approximated as back-out */
export function easeSnap(t: number): number {
  // a hair of overshoot: the floor settles, it does not bounce
  const s = 0.35
  const x = t - 1
  return 1 + (s + 1) * x * x * x + s * x * x
}

/** ease-pop: a part arriving. It comes in fast, goes a sixth past its size and settles (never used on the way out) */
export function easePop(t: number): number {
  const s = 1.9
  const x = clamp01(t) - 1
  return 1 + (s + 1) * x * x * x + s * x * x
}

/** ease-glide: cubic-bezier(0.16, 1, 0.3, 1), approximated as expo-out */
export function easeGlide(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** Level 2's height: animated between 0 (one floor at a time) and FLOOR_GAP (both floors) */
export const lift = { y: 0, from: 0, to: 0, t0: 0 }

export function setLiftTarget(to: number) {
  if (to === lift.to) return
  lift.from = lift.y
  lift.to = to
  lift.t0 = performance.now()
}

/** Level 2 going up for Both floors, or coming back down */
export const LIFT_MS = 340

export function stepLift(now: number) {
  const t = reducedMotion ? 1 : clamp01((now - lift.t0) / LIFT_MS)
  lift.y = lift.from + (lift.to - lift.from) * (lift.to > lift.from ? easeSnap(t) : easeGlide(t))
}

/** 0 = normal, 1 = x-ray (everything outside the focus column is glass) */
export const xray = { v: 0, target: 0 }

export function stepXray(dt: number) {
  const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6)
  xray.v += (xray.target - xray.v) * k
  // it lands on its target instead of creeping towards it for ever, so the scene can come to rest
  if (Math.abs(xray.target - xray.v) < 0.0015) xray.v = xray.target
}

export const LIFT_MAX = FLOOR_GAP

/** flipping a material between solid and see-through needs a shader recompile: three bakes "opaque" into the program */
export function setTransparent(m: { transparent: boolean; needsUpdate: boolean }, on: boolean) {
  if (m.transparent === on) return
  m.transparent = on
  m.needsUpdate = true
}

/** frame-rate independent approach to a target: `rate` is roughly 1 / time-constant in seconds */
export const damp = (v: number, to: number, rate: number, dt: number) => v + (to - v) * (1 - Math.exp(-rate * dt))

/** a pin's fall, and the little squash after it lands, in ms */
export const DROP_MS = 320
export const SETTLE_MS = 130
/**
 * The same fall when a floor comes into view with its pins: shorter and from lower, because it happens on every
 * floor switch and the whole switch has to be over in about 400 ms. Each pin starts PIN_STEP_MS after the one before.
 */
export const SWITCH_DROP_MS = 170
export const SWITCH_SETTLE_MS = 60
export const PIN_WAIT_MS = 40
export const PIN_STEP_MS = 10
export const PIN_STEPS = 10

/** set by the camera: the ruler in front of the model is clear of the floor tabs and the map's bottom edge */
export const ruler = { fits: true }

/** a camera move the app makes (a floor tab, a room, a panel opening): this long, easing out, and then it is there */
export const CAM_MS = 380
/** ease-out, moving from the first frame: a quarter of the way after 26 ms, nine tenths after 166 ms */
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 4)

// ---------- the agent's moments (brief 44) ----------

/**
 * While the agent shows something on the map, the camera's moves are flights you can follow, not UI transitions:
 * this long each (0: the usual CAM_MS), easing in a little and landing softly.
 */
export const flight = { ms: 0 }
/** in gently, out softly: half the time is three quarters of the way */
export function easeFlight(t: number): number {
  const s = clamp01(t)
  const k = s * s * (3 - 2 * s)
  return 1 - (1 - k) * (1 - k)
}
/** the camera's own handles, set by the camera while it is mounted: where it is now, and going back there */
export type Eye = { shot: unknown; dist: number }
export const eye: { capture: (() => Eye) | null; restore: ((to: Eye, anim: boolean) => void) | null; grabbed: (() => void) | null } = { capture: null, restore: null, grabbed: null }

// ---------- room hover: the room under the pointer rises a few centimetres ----------

export const HOVER_LIFT = 0.05
export const hover = { room: null as string | null }
const roomLifts: Record<string, number> = {}
/** 0..1: how far this room has risen */
export const roomRise = (id: string | undefined) => (id ? (roomLifts[id] ?? 0) : 0)

export function stepRooms(dt: number) {
  if (hover.room && !(hover.room in roomLifts)) roomLifts[hover.room] = 0
  for (const id in roomLifts) {
    const to = id === hover.room ? 1 : 0
    const v = reducedMotion ? to : damp(roomLifts[id], to, 22, dt)
    roomLifts[id] = Math.abs(v - to) < 0.002 ? to : v
  }
}

// ---------- floor switch: the old floor's walls sink into the plan, the new floor's rise out of it ----------

// A floor switch is a UI transition, not a show: click to still in about 400 ms (wait 40 + wave 100 + rise 230).
// Before brief 27 it was 80 + 190 + 300, and the pins and the camera ran on for up to 1.1 s.
const SINK_MS = 110
/** how long the next floor waits for the old one: by then the old walls are under a third of their height */
const WAIT_MS = 40
const RISE_MS = 230
/** the rooms of a floor rise one after another, left to right, over this long */
const WAVE_MS = 100
/** the first time the model stands up it takes its time (about 1.1 s): once per page */
const HERO = 3.4
let risen = false
type Presence = { v: number; from: number; to: number; t0: number }
export const presence: Record<number, Presence> = { 1: { v: 0, from: 0, to: 0, t0: 0 }, 2: { v: 0, from: 0, to: 0, t0: 0 } }

/**
 * A floor that joins the two-floor glass view waits this long before it stands up: by then the office is glass
 * (the x-ray is five sixths of the way), so the new floor never shows as a solid plate across the picture.
 */
export const GLASS_WAIT_MS = 320

/**
 * wait: start after the other floor has sunk, so two floors never stand in the same place.
 * after: and this much later still (see GLASS_WAIT_MS).
 */
export function setPresence(floor: number, on: boolean, wait: boolean, after = 0) {
  const p = presence[floor]
  const to = on ? 1 : 0
  if (p.to === to) return
  p.from = p.v
  p.to = to
  p.t0 = performance.now() + (on && wait ? WAIT_MS : 0) + (on ? after : 0)
}

/**
 * How far one room's walls and furniture have risen out of the plan, 0..1. `along` is where the room sits in the
 * wave (0 = first, 1 = last), so a floor stands up as a sweep across the plan and not as one block.
 */
export function standing(floor: number, along: number, now: number): number {
  const p = presence[floor]
  if (reducedMotion) return p.to
  if (p.to <= p.from) return p.v
  const k = risen ? 1 : HERO
  const t = clamp01((now - p.t0 - along * WAVE_MS * k) / (RISE_MS * k))
  return p.from + (p.to - p.from) * (1 - Math.pow(1 - t, 4))
}

export function stepPresence(now: number) {
  for (const f of [1, 2]) {
    const p = presence[f]
    if (reducedMotion) {
      p.v = p.to
      continue
    }
    const t = clamp01((now - p.t0) / (p.to > p.from ? RISE_MS : SINK_MS))
    // both answer the click on the very next frame and ease out: a floor on its way down has lost a third of its
    // height 16 ms after the click (as an ease-in it had lost a hundredth, and the switch read as a beat late)
    p.v = p.from + (p.to - p.from) * (p.to > p.from ? 1 - Math.pow(1 - t, 4) : 1 - Math.pow(1 - t, 3))
    if (p.to === 1 && !risen && now - p.t0 > (RISE_MS + WAVE_MS) * HERO) risen = true
  }
}

// ---------- a machine that can't keep up ----------

/** set by the scene when it has dropped its extras (a software renderer, an old laptop): furniture then stops casting shadows too */
export const perf = { low: false }

// ---------- drawing only when something moves ----------
//
// The canvas runs with frameloop="demand": a frame is drawn when somebody asks for one, and never otherwise.
// - `stir()`: "I am still moving", called from inside a useFrame by whatever has not reached its target yet.
// - `wake(ms)`: something changed outside the frame loop (the store, the pointer, a texture arriving, a resize).
//   Draws for at least `ms`, so a React commit that lands a frame late is still picked up.
// - `ambient(fps)`: slow motion that never ends (the repeat-room breath, the draft pin's pulse) asks for frames
//   at its own low rate, and only while somebody is using the page.
// - `cast()`: a shadow caster moved. The shadow map is redrawn on those frames only; turning the camera reuses it.
// Nothing is drawn while the tab is hidden or the map is scrolled out of sight (see Pacer in Scene.tsx).

export const pace = {
  /** keep drawing until this time (performance.now) */
  awakeUntil: 0,
  /** redraw the shadow map on the next frame, and on every frame until castUntil */
  shadows: true,
  castUntil: 0,
  shadowsSoon: false,
  /** frames since the shadow map was last drawn */
  shadowAge: 0,
  /** compile every material in the scene on the next frame, shown or not, so no floor switch waits for a shader */
  compile: false,
  /** the tab is showing and the map is on screen */
  shown: true,
  /** somebody asked for a full-rate frame during this frame / the one before (the governor times only those) */
  hot: false,
  wasHot: false,
  /** the camera moved since the frame before */
  eyeMoving: false,
  /** the last time anybody touched the page */
  lastInput: typeof performance === 'undefined' ? 0 : performance.now(),
  /** the breath has come to rest and is waiting for somebody to come back */
  resting: false,
  /** frames drawn so far (the label tidy reads it to know the picture changed) */
  frames: 0,
  /** 1 while somebody is about, easing to 0 once the page has been left alone: what endless motion is scaled by */
  lively: 1,
}

export function stir() {
  pace.hot = true
  if (pace.shown) invalidate()
}

export function cast(ms = 0) {
  pace.shadows = true
  if (ms) pace.castUntil = Math.max(pace.castUntil, performance.now() + ms)
}

/**
 * A shadow changed in a way that can wait a few frames: a wall that stopped casting as the camera came round, a
 * pin that changed size with the zoom. While the camera turns these arrive on most frames, one wall at a time;
 * they are gathered up and drawn at most every sixth frame, and always once the camera has come to rest.
 */
export function castSoon() {
  pace.shadowsSoon = true
}

export function wake(ms = 0) {
  pace.awakeUntil = Math.max(pace.awakeUntil, performance.now() + ms)
  if (pace.shown) invalidate()
}

let ambientTimer = 0
export function ambient(fps: number) {
  if (ambientTimer || !pace.shown) return
  ambientTimer = window.setTimeout(() => {
    ambientTimer = 0
    if (pace.shown) invalidate()
  }, 1000 / fps)
}

/** slow, endless motion runs while somebody is using the page and for this long after their last move */
export const REST_AFTER_MS = 20_000
let livelyAt = 0
/** stepped once a frame (Drivers), on its own clock: its frames can be a fifteenth of a second apart */
export function lively(now: number) {
  const dt = Math.min(0.25, (now - livelyAt) / 1000)
  livelyAt = now
  const to = now - pace.lastInput < REST_AFTER_MS ? 1 : 0
  pace.lively = reducedMotion ? 0 : Math.abs(pace.lively - to) < 0.004 ? to : damp(pace.lively, to, 2.2, dt)
  pace.resting = pace.lively === 0
}
/** called on any pointer or key event in the page */
export function touched() {
  pace.lastInput = performance.now()
  if (pace.resting) {
    pace.resting = false
    wake()
  }
}

/** true while a floor is sinking or rising (the wave included), Level 2 is lifting, or the x-ray is fading */
export function shellMoving(now: number): boolean {
  if (reducedMotion) return false
  if (now - lift.t0 < LIFT_MS + 34) return true
  if (xray.v !== xray.target) return true
  for (const f of [1, 2]) {
    const p = presence[f]
    if (p.v !== p.to) return true
    if (now - p.t0 < (p.to > p.from ? (RISE_MS + WAVE_MS) * (risen ? 1 : HERO) : SINK_MS) + 34) return true
  }
  return false
}

/** true while a room is rising under the pointer or settling back */
export function roomsMoving(): boolean {
  for (const id in roomLifts) if (roomLifts[id] !== (id === hover.room ? 1 : 0)) return true
  return false
}
