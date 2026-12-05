// Repeat problems by place, for the backend (Rovo actions). Same rule and wording as the page's
// static/office-map/src/insights.ts, which counts with repeatGroups below; test/rovo.test.mjs and
// test/repeat-count.test.mjs check both give the same answer.
// The data shows that problems cluster in one spot; it can't show the cause. Hints say what is worth checking.
import { ROOMS, stackedRooms, CATEGORY_NOUN } from './office.js'

export const WINDOW_DAYS = 90
export const REPEAT_MIN = 3

const HINT = {
  plumbing: 'Worth a plumber checking the drain line, not just clearing each blockage.',
  hvac: "Worth checking the room's air supply and thermostat zone.",
  electrical: 'Worth an electrician checking the circuit.',
  cleaning: 'Worth checking whether the cleaning schedule covers this room.',
  av: 'Equipment that keeps failing may be cheaper to replace.',
  furniture: 'Worth checking the rest of that batch.',
  other: '',
}
const STACKED_HINT = {
  plumbing: 'Bathrooms are usually stacked on the same pipes, so these may be one problem: worth a plumber checking the drain stack.',
}

/**
 * The repeat-problem rule, the one place it lives (lane 46): the page (insights.ts, the scene's pipe count)
 * and the backend (Rovo actions, the agent's chat) both count with it, so the chat's number and the map's
 * number are the same number. rooms: the office's rooms; stackedOf(room): the rooms directly above or below.
 * tickets: [{ roomId, category, daysAgo }]. Returns [{ room, category, count, stacked: { room, count } | null }].
 */
export function repeatGroups(tickets, rooms, stackedOf) {
  const recent = tickets.filter((t) => t.daysAgo <= WINDOW_DAYS && t.roomId)
  const out = []
  for (const room of rooms) {
    const byCat = new Map()
    for (const t of recent) if (t.roomId === room.id) byCat.set(t.category, (byCat.get(t.category) ?? 0) + 1)
    for (const [category, count] of byCat) {
      // "Other" is whatever the colour guess couldn't place: not one kind of problem, so never a repeat
      if (count < REPEAT_MIN || category === 'other') continue
      let stacked = null
      for (const other of stackedOf(room)) {
        const n = recent.filter((t) => t.roomId === other.id && t.category === category).length
        if (n > 0 && (!stacked || n > stacked.count)) stacked = { room: other, count: n }
      }
      out.push({ room, category, count, stacked })
    }
  }
  return out.sort((a, b) => repeatTotal(b) - repeatTotal(a))
}

/** The requests a repeat problem counts: its room and the stacked room, of its kind, in the window. */
export const repeatRequests = (tickets, g) =>
  tickets.filter((t) => (t.roomId === g.room.id || (g.stacked && t.roomId === g.stacked.room.id)) && t.category === g.category && t.daysAgo <= WINDOW_DAYS)

/** How many requests a repeat problem is: the room's plus the stacked room's. The chat and the map both say this. */
export const repeatTotal = (g) => g.count + (g.stacked?.count ?? 0)

/** tickets: [{ roomId, category, daysAgo }] */
export function computeInsights(tickets) {
  return repeatGroups(tickets, ROOMS, stackedRooms).map(({ room, category, count, stacked }) => {
    let meta = `${count} ${CATEGORY_NOUN[category]} requests in ${WINDOW_DAYS} days`
    if (stacked) meta += ` · ${stacked.count} more directly ${stacked.room.floor < room.floor ? 'below' : 'above'}`
    return { id: `${room.id}:${category}`, room, category, count, stacked, title: `L${room.floor} ${room.name}`, meta, hint: (stacked && STACKED_HINT[category]) || HINT[category] }
  })
}
