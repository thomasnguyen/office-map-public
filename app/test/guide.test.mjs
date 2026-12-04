import test from 'node:test'
import assert from 'node:assert/strict'

// guide.js imports @forge/resolver and @forge/kvs at load; both load fine outside Forge
const { approvedNotes } = await import('../src/guide.js')

test('only approved notes reach the Confluence guide, newest first', () => {
  const out = approvedNotes([
    [
      { id: 'a', roomId: 'l1-kitchen', text: 'Old fix.', author: 'Mei', fromKey: 'FAC-1', createdAt: '2026-11-01T00:00:00Z', approved: true },
      { id: 'b', roomId: 'l1-kitchen', text: 'Draft.', approved: false },
    ],
    [{ id: 'c', roomId: 'l1-harbour', text: 'New fix.', author: 'Sam', fromKey: null, createdAt: '2026-12-01T00:00:00Z', approved: true }],
    'not a list',
  ])
  assert.deepEqual(out.map((n) => n.id), ['c', 'a'])
})
