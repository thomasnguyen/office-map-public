// Types for matchRoom.js (shared by the page and the backend).
import type { FloorId, OfficePlan } from './plan'

export interface RoomMatch {
  roomId: string
  floor: FloorId
  /** 0.9 a room's name, 0.7 a word for its kind, 0.5 a fixture (sink, fridge); 0.1 less when no floor word was needed */
  confidence: number
  /** one sentence a facilities agent can read: what in the request picked the room */
  reason: string
}

export const KIND_WORDS: Record<string, string[]>
export function floorIn(text: string, plan: OfficePlan | Readonly<OfficePlan>): { floor: FloorId; word: string } | null
export function matchRoom(text: string, plan: OfficePlan | Readonly<OfficePlan>): RoomMatch | null
