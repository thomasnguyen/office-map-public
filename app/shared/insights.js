// Repeat problems by place, for the backend (Rovo actions). Same rule and wording as the page's
// static/office-map/src/insights.ts; test/rovo.test.mjs checks both give the same answer on the sample office.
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

/** tickets: [{ roomId, category, daysAgo }] */
export function computeInsights(tickets) {
  const recent = tickets.filter((t) => t.daysAgo <= WINDOW_DAYS && t.roomId)
  const out = []
  for (const room of ROOMS) {
    const byCat = new Map()
    for (const t of recent) if (t.roomId === room.id) byCat.set(t.category, (byCat.get(t.category) ?? 0) + 1)
    for (const [category, count] of byCat) {
      if (count < REPEAT_MIN || category === 'other') continue
      let stacked = null
      for (const other of stackedRooms(room)) {
        const n = recent.filter((t) => t.roomId === other.id && t.category === category).length
        if (n > 0 && (!stacked || n > stacked.count)) stacked = { room: other, count: n }
      }
      let meta = `${count} ${CATEGORY_NOUN[category]} requests in ${WINDOW_DAYS} days`
      if (stacked) meta += ` · ${stacked.count} more directly ${stacked.room.floor < room.floor ? 'below' : 'above'}`
      out.push({ id: `${room.id}:${category}`, room, category, count, stacked, title: `L${room.floor} ${room.name}`, meta, hint: (stacked && STACKED_HINT[category]) || HINT[category] })
    }
  }
  return out.sort((a, b) => b.count + (b.stacked?.count ?? 0) - (a.count + (a.stacked?.count ?? 0)))
}
