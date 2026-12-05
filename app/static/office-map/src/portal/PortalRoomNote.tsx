// What facilities learned about the room, on the raise-request form: the newest approved room note for the
// room the reporter clicked (and the kind of problem, once they pick one). Approved notes only; drafts stay
// on the queue page (src/notes.js).
import { useEffect, useState } from 'react'
import { roomById, FLOOR_NAMES } from '../data/office'
import type { StoredNote } from '../data/notes'
import { CATEGORIES, type Category } from '../data/tickets'
import { RoomNote } from '../ui/Note'
import { CategoryIcon } from '../ui/Queue'
import { roomNotes } from './api'

export function PortalRoomNote({ roomId, category }: { roomId: string | null; category: Category | null }) {
  const [notes, setNotes] = useState<{ roomId: string; list: StoredNote[] } | null>(null)
  useEffect(() => {
    if (!roomId) return setNotes(null)
    let live = true
    roomNotes(roomId)
      .then((list) => live && setNotes({ roomId, list }))
      .catch((e) => console.error('[office-map] could not read the room notes:', e))
    return () => {
      live = false
    }
  }, [roomId])
  if (!roomId || notes?.roomId !== roomId) return null
  const approved = notes.list.filter((n) => n.approved)
  const note = (category && approved.find((n) => n.category === category)) || (category ? approved.find((n) => !n.category) : approved[0])
  if (!note) return null
  const room = roomById(roomId)
  const about = note.category && note.category in CATEGORIES ? note.category : null
  const added = Number.isNaN(Date.parse(note.createdAt)) ? null : new Date(note.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <div className="portal-room-note" data-testid="portal-room-note" data-note={note.id}>
      {/* the card's own header says it; no second heading above the card */}
      <RoomNote title="Facilities already know about this" text={note.text} />
      {/* where the note came from, as a short ledger at the foot of the column: only what the note itself carries */}
      <dl className="portal-note-facts">
        <div>
          <dt>Room note</dt>
          <dd>
            {FLOOR_NAMES[room.floor]} · {room.name}
          </dd>
        </div>
        {about && (
          <div>
            <dt>About</dt>
            <dd>
              <CategoryIcon category={about} size={14} />
              {CATEGORIES[about].label}
            </dd>
          </div>
        )}
        <div>
          <dt>From</dt>
          <dd>The facilities team, after an earlier fix here</dd>
        </div>
        {added && (
          <div>
            <dt>Added</dt>
            <dd>{added}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
