// Repeat problems by place: the thing a ticket list can't show you.
// Wording rule: the data can show that problems cluster in one spot; it can't diagnose the cause.
// So the hints say what is worth checking, never what the cause is.
import { FLOOR_NAMES, ROOMS, roomById, stackedRooms, type Room } from './data/office'
import { CATEGORIES, type Category, type Ticket } from './data/tickets'

import { REPEAT_MIN, WINDOW_DAYS, repeatGroups, repeatRequests, repeatTotal } from '../../../shared/insights.js'

/** three or more tickets of one kind in one room within WINDOW_DAYS counts as a repeat problem */
export { REPEAT_MIN, WINDOW_DAYS, repeatRequests, repeatTotal }

export interface Insight {
  id: string
  room: Room
  category: Category
  count: number
  stacked: { room: Room; count: number } | null
  title: string
  meta: string
  hint: string
}

const HINT: Record<Category, string> = {
  plumbing: 'Worth a plumber checking the drain line, not just clearing each blockage.',
  hvac: "Worth checking the room's air supply and thermostat zone.",
  electrical: 'Worth an electrician checking the circuit.',
  cleaning: 'Worth checking whether the cleaning schedule covers this room.',
  av: 'Equipment that keeps failing may be cheaper to replace.',
  furniture: 'Worth checking the rest of that batch.',
  other: '',
}

const STACKED_HINT: Partial<Record<Category, string>> = {
  plumbing: 'Bathrooms are usually stacked on the same pipes, so these may be one problem. Worth a plumber checking the drain stack.',
}

export function roomHeat(tickets: Ticket[], roomId: string, history: boolean): number {
  return tickets.filter((t) => t.roomId === roomId && (history ? t.daysAgo <= WINDOW_DAYS : t.status !== 'done')).length
}

export function computeInsights(tickets: Ticket[]): Insight[] {
  // the rule and the count are shared/insights.js's (lane 46): the chat, Rovo and this map say the same number
  return repeatGroups(tickets, ROOMS, stackedRooms).map(({ room, category, count, stacked }) => {
    let meta = `${count} ${CATEGORIES[category].noun} requests in ${WINDOW_DAYS} days`
    if (stacked) meta += ` · ${stacked.count} more directly ${stacked.room.floor < room.floor ? 'below' : 'above'}`
    return { id: `${room.id}:${category}`, room, category, count, stacked, title: `L${room.floor} ${room.name}`, meta, hint: (stacked && STACKED_HINT[category]) || HINT[category] }
  })
}

export function openDuplicate(tickets: Ticket[], roomId: string, category: Category): Ticket | undefined {
  return tickets.find((t) => t.roomId === roomId && t.category === category && t.status !== 'done')
}

export const roomLabel = (roomId: string | null) => {
  if (!roomId) return 'No location yet'
  const room = roomById(roomId)
  return `${FLOOR_NAMES[room.floor]} · ${room.name}`
}
