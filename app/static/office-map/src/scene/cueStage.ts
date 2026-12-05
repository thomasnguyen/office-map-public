// What the scene draws for the agent's cue right now (brief 44): the landing, the stacked pair on stage, the
// tour's stop. Set by the player in AgentCue.tsx; read by the pieces there, by the camera and by the pins.
import { create } from 'zustand'
import type { FloorId, Room } from '../data/office'
import type { Insight } from '../insights'
import { wake } from './motion'

/** one landing: where, and when each beat happens (performance.now) */
export interface Landing {
  key: string
  floor: FloorId
  x: number
  z: number
  t0: number
  beam: number
  drop: number
  impact: number
  label: number
  labelOff: number
  /** the label steps out while the office is glass (the pins fan apart there), and comes back after */
  hush: [number, number] | null
}
export interface Stop {
  room: Room
  n: number
  of: number
  glass: boolean
}
/** what the scene draws for the cue right now */
export const useCueStage = create<{ land: Landing | null; column: Insight | null; stop: Stop | null }>(() => ({ land: null, column: null, stop: null }))
export const stage = (patch: Partial<{ land: Landing | null; column: Insight | null; stop: Stop | null }>) => {
  useCueStage.setState(patch)
  wake(300)
}
