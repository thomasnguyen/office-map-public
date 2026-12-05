// The agent's moments on the map (brief 44): which rooms a cue means in this office. The camera's framing of a
// room and of a stacked pair, the pair that turns to glass, and the dev hook's cue. The timing is cuePlan.ts.
import { FLOOR_GAP, findRoom, stackedRooms, toWorldX, toWorldZ, type Room } from '../data/office'
import { CATEGORIES, type Category, type Ticket } from '../data/tickets'
import { REPEAT_MIN, WINDOW_DAYS, computeInsights, type Insight } from '../insights'
import type { AgentCue, Focus } from '../store'
import { readCue } from './cuePlan'

/** the camera's close-up of one room (the same framing a click on the room gets) */
export function roomFocus(room: Room): Focus {
  const span = Math.max(room.x1 - room.x0, room.z1 - room.z0)
  return { x: toWorldX((room.x0 + room.x1) / 2), y: 0, z: toWorldZ((room.z0 + room.z1) / 2), dist: Math.max(1.05, span / 4.5) }
}

/** the low side view of a stacked pair, both floors lifted apart (the same one "Repeat problems" opens) */
export function pairFocus(insight: Insight): Focus {
  const column = [insight.room, insight.stacked!.room]
  const x0 = Math.max(...column.map((r) => r.x0))
  const x1 = Math.min(...column.map((r) => r.x1))
  const z0 = Math.max(...column.map((r) => r.z0))
  const z1 = Math.min(...column.map((r) => r.z1))
  return { x: toWorldX((x0 + x1) / 2), y: FLOOR_GAP / 2, z: toWorldZ((z0 + z1) / 2), dist: 1.65, side: true }
}

/**
 * The stacked pair a room belongs to, as the repeat problem the two-floor view counts: the one "Repeat problems"
 * lists when there is one (of `category`, if given). A landing the agent called a repeat still gets its pair when
 * the list has none yet (`force`), but only a real one: the room above or below must have at least one request of
 * that kind in the window too. With none there, there is no pair, no pipe and no "one spot, two floors".
 */
export function pairFor(roomId: string, tickets: Ticket[], category?: Category, force = false): Insight | null {
  const listed = computeInsights(tickets).find((i) => i.stacked && (i.room.id === roomId || i.stacked.room.id === roomId) && (!category || i.category === category))
  if (listed || !force || !category) return listed ?? null
  const room = findRoom(roomId)
  if (!room) return null
  const n = (id: string) => tickets.filter((t) => t.roomId === id && t.category === category && t.daysAgo <= WINDOW_DAYS).length
  const other = stackedRooms(room).sort((a, b) => n(b.id) - n(a.id))[0]
  if (!other || n(other.id) < 1) return null
  return {
    id: `${room.id}:${category}`,
    room,
    category,
    count: n(room.id),
    stacked: { room: other, count: n(other.id) },
    title: `L${room.floor} ${room.name}`,
    meta: `${n(room.id)} ${CATEGORIES[category].noun} requests in ${WINDOW_DAYS} days`,
    hint: '',
  }
}

/**
 * The preview's dev hook (`?cue=land:<roomId>` and `?cue=tour:<a>,<b>,<c>`, see readCue) as a cue for this office,
 * so a cue can be shot without Jira or the agent. A landing with no key takes the room's newest open request; it is
 * a repeat when the room already has three of that kind in 90 days (or a stacked repeat problem), unless the cue
 * says `:repeat` or `:once`.
 */
export function parseCue(spec: string | null | undefined, tickets: Ticket[]): AgentCue | null {
  const cue = readCue(spec)
  if (!cue) return null
  if (cue.kind === 'tour') {
    const stops = cue.stops.filter((id) => findRoom(id))
    return stops.length ? { kind: 'tour', stops } : null
  }
  const room = findRoom(cue.roomId)
  if (!room) return null
  const inRoom = tickets.filter((t) => t.roomId === room.id)
  const newest = [...inRoom].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.daysAgo - b.daysAgo)[0]
  const t = inRoom.find((x) => x.key === cue.key) ?? newest
  const many = !!t && inRoom.filter((x) => x.category === t.category && x.daysAgo <= WINDOW_DAYS).length >= REPEAT_MIN
  const repeat = cue.repeat ?? (many || (!!t && !!pairFor(room.id, tickets, t.category)))
  return { kind: 'land', key: t?.key ?? '', roomId: room.id, floor: room.floor, repeat }
}
