// The agent's moments on the map (brief 44), the plain parts: when each beat of a cue happens, and how a cue is
// written in the address bar. Nothing is imported here, so test/agent-cue.test.mjs can run it. Which rooms a cue
// means in this office is cueRooms.ts.

/** a camera move while a cue plays: a flight to the room, and the shorter hop between a tour's stops */
export const FLIGHT_MS = 900
export const HOP_MS = 760

/** the way back from the glass view to the room: a short turn, so a shorter and quieter move than the flight in */
export const BACK_MS = 680

/**
 * When each beat of a landing happens, in ms from the cue. The camera leaves at once; the plumb line comes down as
 * it arrives and stands on the spot for a moment by itself, the pin falls along it, and the label follows the pin by
 * a breath. With a repeat problem the office then turns to glass for about three seconds and settles back, and the
 * label returns for a last look. The first three seconds are the landing alone (the proof loop is cut there).
 */
export function landPlan(glass: boolean, still = false) {
  // reduced motion: no flight and no fall, so the end state is there at once: the room, the pin, the label
  const beam = still ? 0 : 560
  const drop = still ? 0 : 1000
  // (the pin's own fall is 320 ms: see DROP_MS)
  const impact = still ? 0 : drop + 320
  const label = still ? 0 : impact + 60
  if (!glass) return { beam, drop, impact, label, glass: null, back: null, labelOff: label + 2600, end: label + 3000 }
  const turn = label + 1650
  const back = turn + 3000
  const settle = still ? 0 : BACK_MS
  return { beam, drop, impact, label, glass: turn, back, labelOff: back + settle + 1300, end: back + settle + 1700 }
}

/** how long the tour stays at a stop: a room, or a stacked pair (both floors have to lift and the pipe has to draw) */
export const STOP_MS = 1500
export const STOP_GLASS_MS = 2600

/** when the tour reaches each stop, and when it turns for home, in ms from the cue */
export function tourPlan(glassAt: boolean[]): { at: number[]; home: number; end: number } {
  const at: number[] = []
  let t = 0
  for (const glass of glassAt) {
    at.push(t)
    t += glass ? STOP_GLASS_MS : STOP_MS
  }
  return { at, home: t, end: t + HOP_MS + 120 }
}

/**
 * How the preview's dev hook is written: `land:<roomId>[:<KEY>][:repeat|:once]` and `tour:<a>,<b>,<c>`.
 * Only the writing is read here; whether the rooms exist is the office's to say (cueRooms.ts).
 */
export type CueSpec = { kind: 'land'; roomId: string; key: string | null; repeat: boolean | null } | { kind: 'tour'; stops: string[] }
export function readCue(spec: string | null | undefined): CueSpec | null {
  if (!spec) return null
  const [kind, first = '', ...flags] = spec.trim().split(':')
  if (kind === 'tour') {
    const stops = first.split(',').map((s) => s.trim()).filter(Boolean)
    return stops.length && !flags.length ? { kind, stops } : null
  }
  if (kind !== 'land' || !first) return null
  const key = flags.find((f) => f !== 'repeat' && f !== 'once') ?? null
  return { kind, roomId: first, key, repeat: flags.includes('repeat') ? true : flags.includes('once') ? false : null }
}
