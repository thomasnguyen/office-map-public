// drive.mjs action parsing for the actions brief 11 added: repeat, repeat:<n>, and room on either page.
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAction, parseCli } from '../e2e/drive.mjs'

test('repeat opens the list; repeat:<n> picks one', () => {
  assert.deepEqual(parseAction('repeat'), { name: 'repeat', n: 0 })
  assert.deepEqual(parseAction('repeat:2'), { name: 'repeat', n: 2 })
  assert.throws(() => parseAction('repeat:0'), /repeat or repeat:<1-9>/)
  assert.throws(() => parseAction('repeat:first'), /repeat or repeat:<1-9>/)
})

test('room takes a room id and nothing else', () => {
  assert.deepEqual(parseAction('room:l1-harbour'), { name: 'room', room: 'l1-harbour' })
  assert.throws(() => parseAction('room:Harbour'), /room:<roomId>/)
})

test('note takes make or remove; guide takes nothing', () => {
  assert.deepEqual(parseAction('note:make'), { name: 'note', op: 'make' })
  assert.deepEqual(parseAction('note:remove'), { name: 'note', op: 'remove' })
  assert.throws(() => parseAction('note:delete-all'), /note:make, note:remove/)
  assert.deepEqual(parseAction('note:remove:note-mx9gtlf5-m1i7hy@l1-harbour'), { name: 'note', op: 'remove', id: 'note-mx9gtlf5-m1i7hy', room: 'l1-harbour' })
  assert.deepEqual(parseCli(['--keep-note', 'note:make']).flags.keepNote, true)
  assert.deepEqual(parseAction('guide'), { name: 'guide' })
})

test('a chain keeps its order', () => {
  const { flags, actions } = parseCli(['--site', 'demo', 'queue', 'repeat', 'repeat:1', 'room:l1-harbour'])
  assert.equal(flags.site, 'demo')
  assert.deepEqual(actions.map((a) => a.name), ['queue', 'repeat', 'repeat', 'room'])
})

test('office takes open, setup or reset; rooms can have digits (builder ids)', () => {
  assert.deepEqual(parseAction('office:setup'), { name: 'office', op: 'setup' })
  assert.deepEqual(parseAction('office:reset'), { name: 'office', op: 'reset' })
  assert.deepEqual(parseAction('office:open'), { name: 'office', op: 'open' })
  assert.throws(() => parseAction('office:delete'), /office:open, office:setup, office:reset/)
  assert.deepEqual(parseAction('office:upload:mill-street.png@30'), { name: 'office', op: 'upload', file: 'mill-street.png', width: '30' })
  for (const op of ['fix', 'save', 'cancel']) assert.deepEqual(parseAction(`office:${op}`), { name: 'office', op })
  assert.throws(() => parseAction('office:upload:plan.png'), /office:upload/)
  assert.deepEqual(parseAction('room:l1-meeting-room-2'), { name: 'room', room: 'l1-meeting-room-2' })
})

test('addme takes nothing', () => {
  assert.deepEqual(parseAction('addme'), { name: 'addme' })
})

test('place:sample picks a sample request by itself', () => {
  assert.deepEqual(parseAction('place:sample@l1-meeting-room'), { name: 'place', key: 'sample', room: 'l1-meeting-room' })
})

test('space reads; change, choose[:type] and clear (brief 31)', () => {
  assert.deepEqual(parseAction('space'), { name: 'space', op: 'read' })
  assert.deepEqual(parseAction('space:change'), { name: 'space', op: 'change' })
  assert.deepEqual(parseAction('space:choose'), { name: 'space', op: 'choose' })
  assert.deepEqual(parseAction('space:choose:Report a maintenance issue'), { name: 'space', op: 'choose', type: 'Report a maintenance issue' })
  assert.deepEqual(parseAction('space:clear'), { name: 'space', op: 'clear' })
  assert.throws(() => parseAction('space:clear:x'), /space:choose/)
})

test('try takes nothing; tour takes a step, hide or show; only step 4 takes a file (brief 36)', () => {
  assert.deepEqual(parseAction('try'), { name: 'try' })
  assert.throws(() => parseAction('try:hard'), /try takes nothing/)
  assert.deepEqual(parseAction('tour:1'), { name: 'tour', n: 1 })
  assert.deepEqual(parseAction('tour:5'), { name: 'tour', n: 5 })
  assert.equal(parseAction('tour:4@/tmp/help.png').file, '/tmp/help.png')
  assert.deepEqual(parseAction('tour:hide'), { name: 'tour', op: 'hide' })
  assert.deepEqual(parseAction('tour:show'), { name: 'tour', op: 'show' })
  assert.throws(() => parseAction('tour:6'), /tour:<1-5>/)
  assert.throws(() => parseAction('tour:2@/tmp/x.png'), /tour:<1-5>/)
  assert.throws(() => parseAction('tour'), /tour:<1-5>/)
})
