// Shared animation state for the 3D scene, read inside useFrame so nothing re-renders per frame.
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

export function stepLift(now: number) {
  const t = reducedMotion ? 1 : clamp01((now - lift.t0) / 400)
  lift.y = lift.from + (lift.to - lift.from) * (lift.to > lift.from ? easeSnap(t) : easeGlide(t))
}

/** 0 = normal, 1 = x-ray (everything outside the focus column is glass) */
export const xray = { v: 0, target: 0 }

export function stepXray(dt: number) {
  const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6)
  xray.v += (xray.target - xray.v) * k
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

const SINK_MS = 130
const RISE_MS = 300
/** the rooms of a floor rise one after another, left to right, over this long */
const WAVE_MS = 190
/** the first time the model stands up it takes its time: once per page */
const HERO = 2.3
let risen = false
type Presence = { v: number; from: number; to: number; t0: number }
export const presence: Record<number, Presence> = { 1: { v: 0, from: 0, to: 0, t0: 0 }, 2: { v: 0, from: 0, to: 0, t0: 0 } }

/** wait: start after the other floor has sunk, so two floors never stand in the same place */
export function setPresence(floor: number, on: boolean, wait: boolean) {
  const p = presence[floor]
  const to = on ? 1 : 0
  if (p.to === to) return
  p.from = p.v
  p.to = to
  p.t0 = performance.now() + (on && wait ? SINK_MS : 0)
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
    // sinking is a plain ease-in; rising lands with the glide curve
    p.v = p.from + (p.to - p.from) * (p.to > p.from ? 1 - Math.pow(1 - t, 4) : t * t)
    if (p.to === 1 && !risen && now - p.t0 > (RISE_MS + WAVE_MS) * HERO) risen = true
  }
}

// ---------- a machine that can't keep up ----------

/** set by the scene when it has dropped its extras (a software renderer, an old laptop): furniture then stops casting shadows too */
export const perf = { low: false }
