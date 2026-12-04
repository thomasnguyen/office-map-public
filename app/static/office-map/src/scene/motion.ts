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
  const t = reducedMotion ? 1 : clamp01((now - lift.t0) / 900)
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
