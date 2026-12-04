// Room notes (src/notes.js) on an in-memory KVS: save, approve, delete, and drafts never leave the queue page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { notesStore, notesKey } from '../src/notes.js'

function fakeKvs() {
  const data = new Map()
  return {
    data,
    get: async (k) => structuredClone(data.get(k)),
    set: async (k, v) => void data.set(k, structuredClone(v)),
    delete: async (k) => void data.delete(k),
    query: () => {
      let prefix = ''
      const b = {
        where: (_p, c) => ((prefix = c.prefix), b),
        limit: () => b,
        cursor: () => b,
        getMany: async () => ({ results: [...data.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value })) }),
      }
      return b
    },
  }
}
const Where = { beginsWith: (prefix) => ({ prefix }) }
const queue = (payload) => ({ payload, context: { extension: { type: 'jiraServiceManagement:queuePage' } } })
const portal = (payload) => ({ payload, context: { extension: { type: 'jiraServiceManagement:portalRequestCreatePropertyPanel' } } })

test('a saved note is stored under notes:<roomId> in the shared shape', async () => {
  const kvs = fakeKvs()
  const s = notesStore(kvs, Where)
  const n = await s.saveRoomNote(queue({ roomId: 'l1-kitchen', text: '  Clear the  filter first. ', fromKey: 'FAC-12', category: 'plumbing', author: 'Sam', approved: true }))
  const stored = kvs.data.get(notesKey('l1-kitchen'))
  assert.equal(stored.length, 1)
  assert.deepEqual(Object.keys(stored[0]).sort(), ['approved', 'author', 'category', 'createdAt', 'fromKey', 'id', 'roomId', 'text'])
  assert.equal(stored[0].text, 'Clear the filter first.')
  assert.equal(n.id, stored[0].id)
})

test('drafts reach only the queue page; approving makes them public', async () => {
  const s = notesStore(fakeKvs(), Where)
  const d = await s.saveRoomNote(queue({ roomId: 'l1-kitchen', text: 'Draft.', approved: false }))
  assert.equal((await s.getRoomNotes(portal({ roomId: 'l1-kitchen', drafts: true }))).length, 0)
  assert.equal((await s.listNotes(portal({ drafts: true }))).length, 0)
  assert.equal((await s.getRoomNotes(queue({ roomId: 'l1-kitchen', drafts: true }))).length, 1)
  await s.approveRoomNote(queue({ roomId: 'l1-kitchen', id: d.id }))
  assert.equal((await s.getRoomNotes(portal({ roomId: 'l1-kitchen' })))[0].id, d.id)
  assert.equal((await s.listNotes({})).length, 1)
})

test('the help center cannot write, approve or delete', async () => {
  const s = notesStore(fakeKvs(), Where)
  await assert.rejects(s.saveRoomNote(portal({ roomId: 'l1-kitchen', text: 'x', approved: true })))
  await assert.rejects(s.deleteRoomNote(portal({ roomId: 'l1-kitchen', id: 'note-abcd' })))
  await assert.rejects(s.approveRoomNote(portal({ roomId: 'l1-kitchen', id: 'note-abcd' })))
})

test('delete removes only that note, and the key when the room has none left', async () => {
  const kvs = fakeKvs()
  const s = notesStore(kvs, Where)
  const a = await s.saveRoomNote(queue({ roomId: 'l2-loft', text: 'A.', approved: true }))
  const b = await s.saveRoomNote(queue({ roomId: 'l2-loft', text: 'B.', approved: true }))
  await s.deleteRoomNote(queue({ roomId: 'l2-loft', id: a.id }))
  assert.deepEqual((await s.getRoomNotes(queue({ roomId: 'l2-loft' }))).map((n) => n.id), [b.id])
  await s.deleteRoomNote(queue({ roomId: 'l2-loft', id: b.id }))
  assert.equal(kvs.data.has(notesKey('l2-loft')), false)
})

test('bad room ids and empty text are refused', async () => {
  const s = notesStore(fakeKvs(), Where)
  await assert.rejects(s.getRoomNotes(queue({ roomId: 'notes:../x' })))
  await assert.rejects(s.saveRoomNote(queue({ roomId: 'l1-kitchen', text: '   ' })))
})
