// Room notes: what fixed a room, kept on the room in app storage (Forge KVS), one key per room:
//   notes:<roomId> = [{ id, roomId, text, author, fromKey, createdAt, approved, category? }]
// Only approved notes are shown to reporters (help center), on Confluence and in Rovo. Drafts are seen
// only on the Jira queue page, by the agents who resolve requests. Written against the KVS calls it needs
// so app/test/notes.test.mjs can run it on an in-memory KVS; src/index.js wires it to @forge/kvs.

const ROOM_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const NOTE_ID = /^note-[a-z0-9-]{4,64}$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const CATEGORIES = new Set(['hvac', 'plumbing', 'electrical', 'cleaning', 'av', 'furniture', 'other'])
const MAX_TEXT = 1200
const MAX_PER_ROOM = 50

export const notesKey = (roomId) => `notes:${roomId}`

function roomIdOf(v) {
  if (typeof v !== 'string' || !ROOM_ID.test(v)) throw new Error('not a room id')
  return v
}

function noteIdOf(v) {
  if (typeof v !== 'string' || !NOTE_ID.test(v)) throw new Error('not a note id')
  return v
}

/** drafts and approving are for the Jira queue page only, never the help center or Confluence */
function onQueuePage(req) {
  const type = req.context?.extension?.type
  return typeof type === 'string' && type.includes('queuePage')
}

function newId() {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

const approvedOnly = (notes) => notes.filter((n) => n && n.approved === true)
/** newest first */
const newest = (notes) => [...notes].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))

export function notesStore(kvs, WhereConditions) {
  const read = async (roomId) => {
    const v = await kvs.get(notesKey(roomId))
    return Array.isArray(v) ? v : []
  }
  const write = async (roomId, notes) => (notes.length ? kvs.set(notesKey(roomId), notes) : kvs.delete(notesKey(roomId)))

  async function all() {
    const out = []
    let cursor
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith('notes:')).limit(20)
      if (cursor) q = q.cursor(cursor)
      const page = await q.getMany()
      for (const r of page.results) if (Array.isArray(r.value)) out.push(...r.value)
      cursor = page.nextCursor
    } while (cursor && out.length < 2000)
    return out
  }

  return {
    /** a room's approved notes, newest first; the queue page may ask for drafts too */
    getRoomNotes: async (req) => {
      const roomId = roomIdOf(req.payload?.roomId)
      const notes = await read(roomId)
      return newest(req.payload?.drafts && onQueuePage(req) ? notes : approvedOnly(notes))
    },

    /** every room's approved notes, newest first; the queue page may ask for drafts too */
    listNotes: async (req) => {
      const notes = await all()
      return newest(req?.payload?.drafts && onQueuePage(req) ? notes : approvedOnly(notes))
    },

    saveRoomNote: async (req) => {
      if (!onQueuePage(req)) throw new Error('room notes are written from the queue page')
      const p = req.payload ?? {}
      const roomId = roomIdOf(p.roomId)
      const text = typeof p.text === 'string' ? p.text.trim().replace(/\s+/g, ' ') : ''
      if (!text || text.length > MAX_TEXT) throw new Error('a note needs some text, up to 1200 characters')
      const fromKey = typeof p.fromKey === 'string' && ISSUE_KEY.test(p.fromKey) ? p.fromKey : null
      const author = typeof p.author === 'string' && p.author.trim() ? p.author.trim().slice(0, 80) : 'Facilities'
      const note = {
        id: newId(),
        roomId,
        text,
        author,
        fromKey,
        createdAt: new Date().toISOString(),
        approved: p.approved === true,
        ...(CATEGORIES.has(p.category) ? { category: p.category } : {}),
      }
      const notes = [note, ...(await read(roomId))].slice(0, MAX_PER_ROOM)
      await write(roomId, notes)
      return note
    },

    /**
     * A draft from the Office Map agent (Rovo or the in-app chat). Always unapproved: nobody but facilities
     * on the queue page sees it until they approve it there.
     */
    addDraft: async ({ roomId: rawRoom, text: rawText, fromKey: rawKey, author, category }) => {
      const roomId = roomIdOf(rawRoom)
      const text = typeof rawText === 'string' ? rawText.trim().replace(/\s+/g, ' ') : ''
      if (!text || text.length > MAX_TEXT) throw new Error('a note needs some text, up to 1200 characters')
      const note = {
        id: newId(),
        roomId,
        text,
        author: typeof author === 'string' && author.trim() ? author.trim().slice(0, 80) : 'Office Map agent',
        fromKey: typeof rawKey === 'string' && ISSUE_KEY.test(rawKey) ? rawKey : null,
        createdAt: new Date().toISOString(),
        approved: false,
        ...(CATEGORIES.has(category) ? { category } : {}),
      }
      await write(roomId, [note, ...(await read(roomId))].slice(0, MAX_PER_ROOM))
      return note
    },

    approveRoomNote: async (req) => {
      if (!onQueuePage(req)) throw new Error('room notes are approved from the queue page')
      const roomId = roomIdOf(req.payload?.roomId)
      const id = noteIdOf(req.payload?.id)
      const notes = await read(roomId)
      const hit = notes.find((n) => n.id === id)
      if (!hit) throw new Error('no such note')
      hit.approved = true
      await write(roomId, notes)
      return hit
    },

    deleteRoomNote: async (req) => {
      if (!onQueuePage(req)) throw new Error('room notes are deleted from the queue page')
      const roomId = roomIdOf(req.payload?.roomId)
      const id = noteIdOf(req.payload?.id)
      const notes = await read(roomId)
      await write(
        roomId,
        notes.filter((n) => n.id !== id),
      )
      return true
    },
  }
}

// The shared contract for other modules (the Confluence macro, Rovo): plain calls on @forge/kvs that return
// approved notes only. Loaded lazily so the unit tests never need @forge/kvs.
const live = async () => {
  const { kvs, WhereConditions } = await import('@forge/kvs')
  return notesStore(kvs, WhereConditions)
}
/** a room's approved notes, newest first */
export const getRoomNotes = async (roomId) => (await live()).getRoomNotes({ payload: { roomId } })
/** every room's approved notes, newest first */
export const listNotes = async () => (await live()).listNotes({ payload: {} })
