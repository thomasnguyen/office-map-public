// The room builder's edits, as pure functions on an OfficePlan (shared/plan.js): no React, no storage, so
// they are easy to test and a traced floor plan (brief 20) can go through the same checks. Every edit
// returns a new plan, or { error } in words when it can't be done (overlap, too small, off the footprint).
import { LIMITS, SAMPLE_PLAN, copyPlan, onSomeWall, overlaps, roomIdFor } from '../../../../shared/plan.js'
import type { FloorId, OfficePlan, Opening, Room, RoomKind } from '../data/office'

/** the grid rooms snap to, metres */
export const GRID = 0.5
/** how close to a wall a click has to be to add a door there, metres */
export const WALL_PICK = 0.45
export const DOOR_WIDTHS = [0.9, 1.2, 1.8] as const

export const snap = (v: number) => Math.round(v / GRID) * GRID
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const round = (v: number) => Math.round(v * 100) / 100

export interface Rect {
  x0: number
  z0: number
  x1: number
  z1: number
}
export type Edit = { plan: OfficePlan; error?: undefined } | { error: string; plan?: undefined }

export const blankPlan = (): OfficePlan => ({ building: '', planW: 20, planD: 12, floors: [{ id: 1, name: 'Ground floor' }], rooms: [], openings: [] })
export const samplePlan = (): OfficePlan => copyPlan(SAMPLE_PLAN)

/** a rectangle from two corners, snapped and kept inside the footprint */
export function rectFrom(plan: OfficePlan, ax: number, az: number, bx: number, bz: number): Rect {
  const x0 = clamp(snap(Math.min(ax, bx)), 0, plan.planW)
  const x1 = clamp(snap(Math.max(ax, bx)), 0, plan.planW)
  const z0 = clamp(snap(Math.min(az, bz)), 0, plan.planD)
  const z1 = clamp(snap(Math.max(az, bz)), 0, plan.planD)
  return { x0, z0, x1, z1 }
}

/** why a room can't have this rectangle, or null if it can */
export function rectProblem(plan: OfficePlan, floor: FloorId, r: Rect, ignoreId?: string): string | null {
  if (r.x1 - r.x0 < LIMITS.minRoom || r.z1 - r.z0 < LIMITS.minRoom) return `A room is at least ${LIMITS.minRoom} m across.`
  if (r.x0 < 0 || r.z0 < 0 || r.x1 > plan.planW || r.z1 > plan.planD) return 'That reaches outside the footprint.'
  const probe = { id: '', floor, name: '', kind: 'open' as RoomKind, ...r }
  const clash = plan.rooms.find((other) => other.id !== ignoreId && overlaps(other, probe))
  return clash ? `That would overlap ${clash.name}.` : null
}

const taken = (plan: OfficePlan, except?: string) => new Set(plan.rooms.filter((r) => r.id !== except).map((r) => r.id))

/** the next "Room 3" name on a floor */
function nextName(plan: OfficePlan): string {
  const names = new Set(plan.rooms.map((r) => r.name))
  for (let n = plan.rooms.length + 1; ; n++) if (!names.has(`Room ${n}`)) return `Room ${n}`
}

export function addRoom(plan: OfficePlan, floor: FloorId, r: Rect, name?: string, kind: RoomKind = 'meeting'): Edit & { id?: string } {
  if (plan.rooms.length >= LIMITS.maxRooms) return { error: `A plan can have up to ${LIMITS.maxRooms} rooms.` }
  const why = rectProblem(plan, floor, r)
  if (why) return { error: why }
  const roomName = (name ?? nextName(plan)).slice(0, LIMITS.name)
  const id = roomIdFor(roomName, floor, taken(plan))
  const room: Room = { id, floor, name: roomName, kind, x0: round(r.x0), z0: round(r.z0), x1: round(r.x1), z1: round(r.z1) }
  return { plan: { ...plan, rooms: [...plan.rooms, room] }, id }
}

/** move or resize a room; doors that no longer sit on a wall go */
export function setRoomRect(plan: OfficePlan, id: string, r: Rect): Edit {
  const room = plan.rooms.find((x) => x.id === id)
  if (!room) return { error: 'That room is gone.' }
  const why = rectProblem(plan, room.floor, r, id)
  if (why) return { error: why }
  const rooms = plan.rooms.map((x) => (x.id === id ? { ...x, x0: round(r.x0), z0: round(r.z0), x1: round(r.x1), z1: round(r.z1) } : x))
  return { plan: { ...plan, rooms, openings: plan.openings.filter((o) => onSomeWall(rooms, o)) } }
}

/**
 * Rename a room. A room that has never been saved (`fresh`) takes a new id from its name, so JQL reads
 * officeMapRoom = "l1-kitchen", not "l1-room-3". A saved room keeps its id: requests and notes point at it.
 * Returns the room's id after the rename.
 */
export function renameRoom(plan: OfficePlan, id: string, name: string, fresh: boolean): { plan: OfficePlan; id: string } {
  const room = plan.rooms.find((x) => x.id === id)
  if (!room) return { plan, id }
  const clean = name.slice(0, LIMITS.name)
  const newId = fresh && clean.trim() ? roomIdFor(clean, room.floor, taken(plan, id)) : id
  return { plan: { ...plan, rooms: plan.rooms.map((x) => (x.id === id ? { ...x, id: newId, name: clean } : x)) }, id: newId }
}

export function setKind(plan: OfficePlan, id: string, kind: RoomKind): OfficePlan {
  return { ...plan, rooms: plan.rooms.map((x) => (x.id === id ? { ...x, kind } : x)) }
}

export function deleteRoom(plan: OfficePlan, id: string): OfficePlan {
  const rooms = plan.rooms.filter((x) => x.id !== id)
  return { ...plan, rooms, openings: plan.openings.filter((o) => onSomeWall(rooms, o)) }
}

/** The wall nearest a point on a floor, if one is within WALL_PICK: where a door would go. */
export function wallAt(plan: OfficePlan, floor: FloorId, x: number, z: number): { axis: 'x' | 'z'; x: number; z: number; lo: number; hi: number } | null {
  let best: { axis: 'x' | 'z'; x: number; z: number; lo: number; hi: number; d: number } | null = null
  for (const r of plan.rooms) {
    if (r.floor !== floor) continue
    const cands = [
      { axis: 'x' as const, c: r.z0, along: x, lo: r.x0, hi: r.x1, d: Math.abs(z - r.z0) },
      { axis: 'x' as const, c: r.z1, along: x, lo: r.x0, hi: r.x1, d: Math.abs(z - r.z1) },
      { axis: 'z' as const, c: r.x0, along: z, lo: r.z0, hi: r.z1, d: Math.abs(x - r.x0) },
      { axis: 'z' as const, c: r.x1, along: z, lo: r.z0, hi: r.z1, d: Math.abs(x - r.x1) },
    ]
    for (const e of cands) {
      if (e.d > WALL_PICK || e.along < e.lo || e.along > e.hi || e.hi - e.lo < LIMITS.minDoor) continue
      if (best && best.d <= e.d) continue
      best = e.axis === 'x' ? { axis: 'x', x: e.along, z: e.c, lo: e.lo, hi: e.hi, d: e.d } : { axis: 'z', x: e.c, z: e.along, lo: e.lo, hi: e.hi, d: e.d }
    }
  }
  if (!best) return null
  const { d: _d, ...wall } = best
  void _d
  return wall
}

/** the door a click would add on a wall: centred on the click, snapped to 10 cm, kept within the wall */
export function doorOn(wall: { axis: 'x' | 'z'; x: number; z: number; lo: number; hi: number }, floor: FloorId, width: number): Opening {
  const w = Math.min(width, wall.hi - wall.lo)
  const at = wall.axis === 'x' ? wall.x : wall.z
  const mid = clamp(Math.round(at * 10) / 10, wall.lo + w / 2, wall.hi - w / 2)
  return wall.axis === 'x' ? { floor, axis: 'x', x: round(mid), z: wall.z, width: w } : { floor, axis: 'z', x: wall.x, z: round(mid), width: w }
}

/** the door under a point, if any */
export function doorAt(plan: OfficePlan, floor: FloorId, x: number, z: number): number {
  return plan.openings.findIndex((o) => {
    if (o.floor !== floor) return false
    if (o.axis === 'x') return Math.abs(z - o.z) <= WALL_PICK && Math.abs(x - o.x) <= o.width / 2
    return Math.abs(x - o.x) <= WALL_PICK && Math.abs(z - o.z) <= o.width / 2
  })
}

/** Click on a wall: remove the door that's there, or add one. Null when the click isn't near a wall. */
export function toggleDoor(plan: OfficePlan, floor: FloorId, x: number, z: number, width: number): { plan: OfficePlan; added: boolean } | null {
  const hit = doorAt(plan, floor, x, z)
  if (hit >= 0) return { plan: { ...plan, openings: plan.openings.filter((_, i) => i !== hit) }, added: false }
  const wall = wallAt(plan, floor, x, z)
  if (!wall) return null
  if (plan.openings.length >= LIMITS.maxOpenings) return null
  return { plan: { ...plan, openings: [...plan.openings, doorOn(wall, floor, width)] }, added: true }
}

/** One floor or two. Going down to one needs Level 2 to be empty first. */
export function setFloorCount(plan: OfficePlan, n: 1 | 2): Edit {
  if (n === plan.floors.length) return { plan }
  if (n === 2) return { plan: { ...plan, floors: [plan.floors[0], { id: 2, name: plan.floors[0].name === 'Level 1' ? 'Level 2' : 'First floor' }] } }
  if (plan.rooms.some((r) => r.floor === 2)) return { error: `Delete the rooms on ${plan.floors[1].name} first.` }
  return { plan: { ...plan, floors: [plan.floors[0]], openings: plan.openings.filter((o) => o.floor === 1) } }
}

export function renameFloor(plan: OfficePlan, id: FloorId, name: string): OfficePlan {
  return { ...plan, floors: plan.floors.map((f) => (f.id === id ? { ...f, name: name.slice(0, LIMITS.floorName) } : f)) }
}

/** The footprint can grow freely; it can't shrink past a room. Returns the size it ended up with. */
export function setFootprint(plan: OfficePlan, w: number, d: number): OfficePlan {
  const needW = Math.max(LIMITS.minSide, ...plan.rooms.map((r) => r.x1))
  const needD = Math.max(LIMITS.minSide, ...plan.rooms.map((r) => r.z1))
  const planW = clamp(snap(Number.isFinite(w) ? w : plan.planW), needW, LIMITS.maxSide)
  const planD = clamp(snap(Number.isFinite(d) ? d : plan.planD), needD, LIMITS.maxSide)
  return { ...plan, planW, planD }
}

/** Rooms on the plan before that the new plan doesn't have (by id: a renamed room is the same room). */
export function removedRooms(before: Room[], after: OfficePlan): Room[] {
  const ids = new Set(after.rooms.map((r) => r.id))
  return before.filter((r) => !ids.has(r.id))
}

/** "3 requests are placed in Kitchen": requests that point at a removed room, by room. */
export function requestsInRemoved<T extends { key: string; roomId: string | null }>(tickets: T[], removed: Room[]): { room: Room; keys: string[] }[] {
  return removed.map((room) => ({ room, keys: tickets.filter((t) => t.roomId === room.id).map((t) => t.key) })).filter((x) => x.keys.length > 0)
}

/** what the floor plan reader hands back (src/planTrace.js, shared/planTrace.js traceRooms) */
export interface Traced {
  planW: number
  planD: number
  rooms: Room[]
  openings: Opening[]
  /** where the uploaded picture sits on the footprint, metres */
  image: { x: number; z: number; w: number; d: number }
  dropped: string[]
}

/**
 * A traced floor put into the plan being edited: its rooms and doors replace that floor's, the other floor
 * stays. The footprint becomes the traced one, grown if the other floor needs more room. A plan with no
 * building name takes the picture's file name, so the draft passes the check and opens.
 */
export function withTrace(plan: OfficePlan, floor: FloorId, t: Traced, fileName: string): OfficePlan {
  const others = plan.rooms.filter((r) => r.floor !== floor)
  const planW = Math.max(t.planW, ...others.map((r) => r.x1))
  const planD = Math.max(t.planD, ...others.map((r) => r.z1))
  const fromFile = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, LIMITS.building)
  return {
    ...plan,
    building: plan.building.trim() || fromFile || 'Our office',
    planW,
    planD,
    rooms: [...others, ...t.rooms.map((r) => ({ ...r, floor }))],
    openings: [...plan.openings.filter((o) => o.floor !== floor), ...t.openings.map((o) => ({ ...o, floor }))],
  }
}
