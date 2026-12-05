// Brief 43: which room a request is about, from its words alone, on the sample office and on a room builder plan.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchRoom, floorIn } from '../shared/matchRoom.js'
import { SAMPLE_PLAN } from '../shared/plan.js'

const room = (text, plan = SAMPLE_PLAN) => matchRoom(text, plan)?.roomId ?? null

// a company's own plan from the room builder: other names, other floor names, two meeting rooms on one floor
const r = (id, floor, name, kind, x0, z0, x1, z1) => ({ id, floor, name, kind, x0, z0, x1, z1 })
const BUILDER = {
  building: 'Mill Street',
  planW: 30,
  planD: 16,
  floors: [
    { id: 1, name: 'Ground' },
    { id: 2, name: 'Mezzanine' },
  ],
  rooms: [
    r('l1-cafe', 1, 'Cafe', 'kitchen', 0, 0, 8, 6),
    r('l1-restrooms', 1, 'Restrooms', 'bath', 8, 0, 12, 6),
    r('l1-workshop', 1, 'Workshop', 'open', 12, 0, 30, 16),
    r('l2-studio', 2, 'Studio', 'open', 0, 0, 12, 10),
    r('l2-restrooms', 2, 'Restrooms', 'bath', 8, 0, 12, 6),
    r('l2-meeting-room-1', 2, 'Meeting room 1', 'meeting', 12, 0, 20, 8),
    r('l2-meeting-room-2', 2, 'Meeting room 2', 'meeting', 20, 0, 30, 8),
  ],
  openings: [],
}

test('the brief\'s own sentence: "the sink upstairs is leaking again" is Level 2 Bathrooms', () => {
  const m = matchRoom('Sample: the sink upstairs is leaking again', SAMPLE_PLAN)
  assert.equal(m.roomId, 'l2-bath')
  assert.equal(m.floor, 2)
  assert.match(m.reason, /"sink" and "upstairs": Level 2 Bathrooms/)
  assert.ok(m.confidence > 0 && m.confidence < 1)
})

test('a room name on one floor needs no floor word', () => {
  assert.equal(room('The aircon in Harbour is freezing'), 'l1-harbour')
  assert.equal(room('boardroom screen keeps flickering'), 'l2-board')
  assert.equal(matchRoom('Harbour is cold', SAMPLE_PLAN).confidence, 0.9)
})

test('floor words: upstairs, level 2, L1, ground floor, downstairs, second floor', () => {
  assert.equal(room('toilet blocked upstairs'), 'l2-bath')
  assert.equal(room('Level 2 bathroom tap dripping'), 'l2-bath')
  assert.equal(room('L1 bathrooms out of soap'), 'l1-bath')
  assert.equal(room('ground floor loo is blocked'), 'l1-bath')
  assert.equal(room('the restroom downstairs smells'), 'l1-bath')
  assert.equal(room('open office on the second floor is too hot'), 'l2-open')
})

test('common words for kinds: loo, restroom, washroom, kitchenette, lobby', () => {
  assert.equal(room('the loo upstairs won\'t flush'), 'l2-bath')
  assert.equal(room('washroom on level 1 has no paper towels'), 'l1-bath')
  assert.equal(room('the kitchenette fridge is warm'), 'l1-kitchen')
  assert.equal(room('lobby door is stuck'), 'l1-reception')
})

test('"upstairs" is never the Stairs, and "it" is never the IT room', () => {
  assert.equal(room('it is cold upstairs in the library'), 'l2-library')
  assert.equal(room('it is really loud in here'), null)
})

test('ambiguous: a room on both floors with no floor word gives null', () => {
  assert.equal(room('the bathroom tap is dripping'), null)
  assert.equal(room('open office is freezing'), null)
  assert.equal(room('the sink is leaking'), null)
})

test('nothing: no room, no kind, no fixture gives null', () => {
  assert.equal(room('my badge stopped working'), null)
  assert.equal(room(''), null)
  assert.equal(matchRoom('Harbour is cold', { floors: [], rooms: [] }), null)
})

test('a floor word that rules the named room out gives null, not the wrong floor', () => {
  assert.equal(room('the kitchen upstairs is out of milk'), null)
})

test('builder plan: its own room names and its own floor names', () => {
  assert.equal(room('Workshop lights flicker', BUILDER), 'l1-workshop')
  assert.equal(room('Mezzanine restrooms are out of order', BUILDER), 'l2-restrooms')
  assert.equal(room('the restrooms on the ground floor flooded', BUILDER), 'l1-restrooms')
})

test('builder plan: "upstairs" is its top floor, and a sink finds the only bathroom or kitchen there', () => {
  assert.equal(room('sink upstairs is leaking', BUILDER), 'l2-restrooms')
  assert.deepEqual(floorIn('upstairs', BUILDER), { floor: 2, word: 'upstairs' })
  assert.equal(floorIn('ground floor', BUILDER).floor, 1)
})

test('builder plan: two meeting rooms on one floor and no name gives null; the name picks one', () => {
  assert.equal(room('meeting room upstairs projector broken', BUILDER), null)
  assert.equal(room('Meeting room 2 projector broken', BUILDER), 'l2-meeting-room-2')
})

test('builder plan: a kind word with only one such room needs no floor word', () => {
  assert.equal(room('the coffee machine in the kitchen is broken', BUILDER), 'l1-cafe')
  assert.equal(room('fridge is leaking', BUILDER), 'l1-cafe')
})
