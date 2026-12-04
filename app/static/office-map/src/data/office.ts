// The sample office: two floors on the same 20 m x 12 m footprint, in plan metres (x right, z down/front).
// In the real app this is what the floor plan reader produces from an uploaded picture.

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

export const PLAN_W = 20
export const PLAN_D = 12
export const WALL_H = 1.3
export const FLOOR_GAP = 4.4

export const FLOOR_NAMES: Record<FloorId, string> = { 1: 'Level 1', 2: 'Level 2' }

const r = (id: string, floor: FloorId, name: string, kind: RoomKind, x0: number, z0: number, x1: number, z1: number): Room => ({ id, floor, name, kind, x0, z0, x1, z1 })

export const ROOMS: Room[] = [
  r('l1-kitchen', 1, 'Kitchen', 'kitchen', 0, 0, 6, 5),
  r('l1-hall', 1, 'Stairs', 'hall', 0, 5, 6, 8),
  r('l1-reception', 1, 'Reception', 'reception', 0, 8, 6, 12),
  r('l1-open', 1, 'Open office', 'open', 6, 0, 15, 8),
  r('l1-harbour', 1, 'Harbour', 'meeting', 15, 0, 20, 4),
  r('l1-summit', 1, 'Summit', 'meeting', 15, 4, 20, 8),
  r('l1-booths', 1, 'Phone booths', 'booth', 6, 8, 10, 12),
  r('l1-bath', 1, 'Bathrooms', 'bath', 10, 8, 13.5, 12),
  r('l1-it', 1, 'Copy & IT', 'utility', 13.5, 8, 20, 12),

  r('l2-lounge', 2, 'Breakout lounge', 'lounge', 0, 0, 6, 5),
  r('l2-hall', 2, 'Stairs', 'hall', 0, 5, 6, 8),
  r('l2-library', 2, 'Quiet library', 'library', 0, 8, 6, 12),
  r('l2-open', 2, 'Open office', 'open', 6, 0, 15, 8),
  r('l2-board', 2, 'Boardroom', 'meeting', 15, 0, 20, 8),
  r('l2-print', 2, 'Print & storage', 'utility', 6, 8, 10, 12),
  r('l2-bath', 2, 'Bathrooms', 'bath', 10, 8, 13.5, 12),
  r('l2-wellness', 2, 'Wellness room', 'wellness', 13.5, 8, 20, 12),
]

const o = (floor: FloorId, axis: 'x' | 'z', x: number, z: number, width: number): Opening => ({ floor, axis, x, z, width })

export const OPENINGS: Opening[] = [
  o(1, 'x', 3, 12, 1.8), // front door
  o(1, 'x', 3, 5, 1.6),
  o(1, 'x', 3, 8, 1.6),
  o(1, 'z', 6, 6.5, 1.6),
  o(1, 'z', 15, 2, 1.0),
  o(1, 'z', 15, 6, 1.0),
  o(1, 'x', 8, 8, 1.0),
  o(1, 'x', 11.7, 8, 1.0),
  o(1, 'x', 14.3, 8, 0.9),

  o(2, 'x', 3, 5, 1.6),
  o(2, 'x', 3, 8, 1.6),
  o(2, 'z', 6, 6.5, 1.6),
  o(2, 'z', 15, 4, 1.2),
  o(2, 'x', 8, 8, 1.0),
  o(2, 'x', 11.7, 8, 1.0),
  o(2, 'x', 14.3, 8, 0.9),
]

export const roomById = (id: string) => ROOMS.find((room) => room.id === id)!

export function roomAt(floor: FloorId, x: number, z: number): Room | undefined {
  return ROOMS.find((room) => room.floor === floor && x >= room.x0 && x <= room.x1 && z >= room.z0 && z <= room.z1)
}

/** rooms on the other floor whose footprint overlaps this one: what is directly above or below */
export function stackedRooms(room: Room): Room[] {
  return ROOMS.filter((other) => other.floor !== room.floor && other.x0 < room.x1 && other.x1 > room.x0 && other.z0 < room.z1 && other.z1 > room.z0)
}

export const toWorldX = (x: number) => x - PLAN_W / 2
export const toWorldZ = (z: number) => z - PLAN_D / 2

/** the building as it would sit in Jira Assets: Building > Floor > Room objects */
export const BUILDING = 'Harbourside HQ'
export function assetKey(room: Room): string {
  return `OFC-${String(ROOMS.indexOf(room) + 101)}`
}
export function assetPath(room: Room): string {
  return `${BUILDING} › ${FLOOR_NAMES[room.floor]} › ${room.name}`
}
