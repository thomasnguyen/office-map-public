// The office the map shows, in plan metres (x right, z down/front). These exports are live: they start as
// the invented sample office, and setOffice() swaps in a company's own plan (saved by the room builder in
// Forge KVS, read at startup by data/plan.ts) before the first render. Everything that imports ROOMS,
// OPENINGS, PLAN_W, PLAN_D, BUILDING or FLOOR_NAMES sees the current plan, so the scene needs no changes.
// The plan's shape and its checks live in shared/plan.js, shared with the backend.
import { SAMPLE_PLAN, copyPlan } from '../../../../shared/plan.js'
import type { FloorId, Opening, OfficePlan, Room, RoomKind } from '../../../../shared/plan.js'

export type { FloorId, Opening, OfficePlan, Room, RoomKind }

export const WALL_H = 1.3
export const FLOOR_GAP = 5.2

/** the sample office, never changed */
export const SAMPLE: Readonly<OfficePlan> = SAMPLE_PLAN

export let PLAN_W = SAMPLE.planW
export let PLAN_D = SAMPLE.planD
/** the building as it would sit in Jira Assets: Building > Floor > Room objects */
export let BUILDING = SAMPLE.building
/** the floors the plan has, bottom first: [1] or [1, 2] */
export let FLOORS: FloorId[] = [1, 2]
/** one object, changed in place, so a module that kept a reference still reads the current names */
export const FLOOR_NAMES: Record<FloorId, string> = { 1: 'Level 1', 2: 'Level 2' }
export let ROOMS: Room[] = copyPlan(SAMPLE).rooms
export let OPENINGS: Opening[] = copyPlan(SAMPLE).openings
/** 'sample' until a saved plan is loaded */
export let OFFICE_SOURCE: 'sample' | 'saved' = 'sample'

let rev = 0
const listeners = new Set<() => void>()

/**
 * Show this plan everywhere (null: back to the sample office). Call it before the first render; after
 * that, whatever drew the old plan has to redraw (the builder's preview watches onOfficeChange).
 * The plan must already have passed checkPlan.
 */
export function setOffice(plan: OfficePlan | null, source: 'sample' | 'saved' = plan ? 'saved' : 'sample') {
  const p = copyPlan(plan ?? SAMPLE)
  PLAN_W = p.planW
  PLAN_D = p.planD
  BUILDING = p.building
  FLOORS = p.floors.map((f) => f.id)
  FLOOR_NAMES[1] = p.floors.find((f) => f.id === 1)?.name ?? 'Level 1'
  FLOOR_NAMES[2] = p.floors.find((f) => f.id === 2)?.name ?? 'Level 2'
  ROOMS = p.rooms
  OPENINGS = p.openings
  OFFICE_SOURCE = plan ? source : 'sample'
  rev++
  for (const fn of listeners) fn()
}

/** the plan on show right now, as a fresh copy */
export function currentPlan(): OfficePlan {
  return copyPlan({
    building: BUILDING,
    planW: PLAN_W,
    planD: PLAN_D,
    floors: FLOORS.map((id) => ({ id, name: FLOOR_NAMES[id] })),
    rooms: ROOMS,
    openings: OPENINGS,
  })
}

/** bumps on every setOffice */
export const officeRev = () => rev
export function onOfficeChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** How much bigger (or smaller) than the 20 m x 12 m sample the footprint is: the camera backs off by this. */
export const planScale = () => Math.max(0.55, PLAN_W / 20, PLAN_D / 12)

/** Undefined when the plan has no such room (a request or note left over from a deleted room). */
export const findRoom = (id: string | null | undefined): Room | undefined => (id ? ROOMS.find((room) => room.id === id) : undefined)
export const roomById = (id: string) => findRoom(id)!

export function roomAt(floor: FloorId, x: number, z: number): Room | undefined {
  return ROOMS.find((room) => room.floor === floor && x >= room.x0 && x <= room.x1 && z >= room.z0 && z <= room.z1)
}

/** rooms on the other floor whose footprint overlaps this one: what is directly above or below */
export function stackedRooms(room: Room): Room[] {
  return ROOMS.filter((other) => other.floor !== room.floor && other.x0 < room.x1 && other.x1 > room.x0 && other.z0 < room.z1 && other.z1 > room.z0)
}

export const toWorldX = (x: number) => x - PLAN_W / 2
export const toWorldZ = (z: number) => z - PLAN_D / 2

export function assetKey(room: Room): string {
  return `OFC-${String(ROOMS.indexOf(room) + 101)}`
}
export function assetPath(room: Room): string {
  return `${BUILDING} › ${FLOOR_NAMES[room.floor]} › ${room.name}`
}
