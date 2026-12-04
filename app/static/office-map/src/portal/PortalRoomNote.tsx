// What facilities learned about the room, on the raise-request form: the newest approved room note for the
// room the reporter clicked (and the kind of problem, once they pick one). Approved notes only; drafts stay
// on the queue page (src/notes.js).
import { useEffect, useState } from 'react'
import { roomById, FLOOR_NAMES } from '../data/office'
import type { StoredNote } from '../data/notes'
import type { Category } from '../data/tickets'
import { RoomNote } from '../ui/Note'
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
  return (
    <div className="portal-room-note" data-testid="portal-room-note" data-note={note.id}>
      {/* the card's own header says it; no second heading above the card */}
      <RoomNote title="Facilities already know about this" text={note.text} meta={`Room note · ${FLOOR_NAMES[room.floor]} ${room.name} · from the facilities team, after an earlier fix here`} />
    </div>
  )
}
