// Room memory: what the facilities team learned about a room, kept on the room. A note starts life as a
// resolution comment; the Office Map agent drafts it and a person approves it. Notes surface wherever the same
// kind of problem comes up in that room again: on new requests, in the help center, in Rovo, in Confluence.
import { FLOOR_NAMES, roomById, stackedRooms } from './office'
import { CATEGORIES, type Category, type Ticket } from './tickets'

export interface RoomNote {
  id: string
  roomId: string
  category: Category
  text: string
  /** the request whose resolution it came from */
  fromKey: string | null
  approvedBy: string
  daysAgo: number
  status: 'active' | 'retired'
  /** set when someone confirms it's still true */
  confirmed?: boolean
  /** false: a draft, seen only on the queue page. Missing (the sample office in this browser) counts as approved. */
  approved?: boolean
}

/** A note as app storage keeps it (src/notes.js): notes:<roomId> = StoredNote[] */
export interface StoredNote {
  id: string
  roomId: string
  text: string
  author: string
  fromKey: string | null
  createdAt: string
  approved: boolean
  category?: Category
}

const DAY = 86_400_000

export function fromStored(n: StoredNote, now = Date.now()): RoomNote {
  return {
    id: n.id,
    roomId: n.roomId,
    category: n.category && n.category in CATEGORIES ? n.category : 'other',
    text: n.text,
    fromKey: n.fromKey,
    approvedBy: n.author,
    daysAgo: Math.max(0, Math.floor((now - Date.parse(n.createdAt)) / DAY)) || 0,
    status: 'active',
    approved: n.approved,
  }
}

export const isApproved = (n: RoomNote) => n.approved !== false

const WINDOW_DAYS = 90

/**
 * The drafted note: a fixed template from the fix and the room's history (no model yet). A repeat problem
 * leads with what was done; how often it came back follows as small print. Ported from the prototype.
 */
export function draftRoomNote(t: Ticket, tickets: Ticket[], resolution: string): string {
  const room = roomById(t.roomId!)
  const all = tickets.filter((x) => x.daysAgo <= WINDOW_DAYS && x.category === t.category)
  const here = all.filter((x) => x.roomId === room.id).length
  const stacked = stackedRooms(room)
    .map((r) => ({ r, n: all.filter((x) => x.roomId === r.id).length }))
    .filter((x) => x.n > 0)[0]
  const what = t.summary.replace(/^Sample:\s*/, '').replace(/\s+again$/i, '').replace(/\.$/, '')
  const fix = resolution.trim().replace(/\s+/g, ' ')
  const end = /[.!]$/.test(fix) ? '' : '.'
  const done = fix ? `${fix.charAt(0).toUpperCase()}${fix.slice(1)}${end}` : ''
  const fixed = fix ? ` Last fix: ${fix.charAt(0).toLowerCase()}${fix.slice(1)}${end}` : ''
  if (here >= 3)
    return `${done || `${what}.`} Repeat problem: ${here} ${CATEGORIES[t.category].noun} requests here in ${WINDOW_DAYS} days${stacked ? `, plus ${stacked.n} in ${FLOOR_NAMES[stacked.r.floor]} ${stacked.r.name} directly ${stacked.r.floor < room.floor ? 'below' : 'above'}` : ''}.`
  return `${what}.${fixed}`
}

export const SEED_NOTES: RoomNote[] = [
  {
    id: 'note-harbour-air',
    roomId: 'l1-harbour',
    category: 'hvac',
    text: "Harbour shares an air zone with Summit, so it runs cold on busy mornings. Resetting the thermostat doesn't stick; building management has to rebalance the zone.",
    fromKey: 'FAC-119',
    approvedBy: 'Sam W. (Facilities)',
    daysAgo: 29,
    status: 'active',
  },
  {
    id: 'note-kitchen-dishwasher',
    roomId: 'l1-kitchen',
    category: 'plumbing',
    text: "The dishwasher's drain filter clogs. Cleaners clear it every Friday; if it stops draining midweek, clear the filter before calling a plumber.",
    fromKey: 'FAC-122',
    approvedBy: 'Mei L. (Facilities)',
    daysAgo: 20,
    status: 'active',
  },
]
