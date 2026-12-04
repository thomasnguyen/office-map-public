// Room memory: what the facilities team learned about a room, kept on the room. A note starts life as a
// resolution comment; the Office Map agent drafts it and a person approves it. Notes surface wherever the same
// kind of problem comes up in that room again: on new requests, in the help center, in Rovo, in Confluence.
import type { Category } from './tickets'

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
