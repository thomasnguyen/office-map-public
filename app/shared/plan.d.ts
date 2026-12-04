// Types for plan.js (shared by the page and the backend).
export type FloorId = 1 | 2
export type RoomKind = 'open' | 'meeting' | 'kitchen' | 'bath' | 'reception' | 'hall' | 'booth' | 'utility' | 'lounge' | 'wellness' | 'library'

export interface Room {
  id: string
  floor: FloorId
  name: string
  kind: RoomKind
  x0: number
  z0: number
  x1: number
  z1: number
}

/** a gap in a wall: axis 'x' sits on a wall running along x (constant z), 'z' on a wall running along z */
export interface Opening {
  floor: FloorId
  axis: 'x' | 'z'
  x: number
  z: number
  width: number
}

/** What `office:plan` in Forge KVS holds, and what the builder edits. */
export interface OfficePlan {
  building: string
  planW: number
  planD: number
  floors: { id: FloorId; name: string }[]
  rooms: Room[]
  openings: Opening[]
}

export const PLAN_KEY: string
export const ROOM_KINDS: RoomKind[]
export const KIND_LABEL: Record<RoomKind, string>
export const LIMITS: {
  minSide: number
  maxSide: number
  minRoom: number
  maxRooms: number
  maxOpenings: number
  minDoor: number
  maxDoor: number
  name: number
  building: number
  floorName: number
}
export const ROOM_ID: RegExp
export const SAMPLE_PLAN: Readonly<OfficePlan>
export function copyPlan(plan: OfficePlan | Readonly<OfficePlan>): OfficePlan
export function overlaps(a: Room, b: Room): boolean
export function roomIdFor(name: string, floor: FloorId, taken: Iterable<string> | Set<string>): string
export function onSomeWall(rooms: Room[], op: Opening): boolean
export function checkPlan(raw: unknown): { plan: OfficePlan; error?: undefined } | { error: string; plan?: undefined }
