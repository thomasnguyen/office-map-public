// The tour's plain parts (brief 36): which repeat problem step 2 opens, what step 3's line offers, where
// step 4 goes, and what's remembered per person.
import test from 'node:test'
import assert from 'node:assert/strict'
import { TOUR_STEPS, TOUR_PAIR, nextStep, readTour, reportFormPath, roomNoteStep, tourInsight } from '../static/office-map/src/data/tour.ts'

test('five steps, in the order the brief gives', () => {
  assert.deepEqual(TOUR_STEPS.map((s) => s.label), ['See both floors', 'Find the repeat problem', 'Read a room note', 'Report from the help center', 'Ask Office Map'])
})

test('step 2 opens the stacked bathrooms, else any stacked pair, else the first repeat problem', () => {
  const kitchen = { id: 'l1-kitchen:plumbing', stacked: null }
  const pair = { id: 'l1-harbour:hvac', stacked: { count: 1 } }
  const baths = { id: TOUR_PAIR, stacked: { count: 2 } }
  assert.equal(tourInsight([kitchen, pair, baths]), baths)
  assert.equal(tourInsight([kitchen, pair]), pair)
  assert.equal(tourInsight([kitchen]), kitchen)
  assert.equal(tourInsight([]), null)
})

test('step 3 offers Resolve only on an open sample request, and only while the room has no approved note', () => {
  const tickets = [
    { key: 'FAC-1', roomId: 'l1-harbour', status: 'open', sample: false },
    { key: 'FAC-2', roomId: 'l1-harbour', status: 'done', sample: true },
    { key: 'FAC-3', roomId: 'l1-harbour', status: 'open', sample: true },
    { key: 'FAC-4', roomId: 'l1-kitchen', status: 'open', sample: true },
  ]
  const none = { hasNote: false, sampleNote: false, resolveKey: 'FAC-3' }
  assert.deepEqual(roomNoteStep(tickets, []), none)
  // a draft isn't shown to reporters, so it doesn't count
  assert.deepEqual(roomNoteStep(tickets, [{ roomId: 'l1-harbour', status: 'active', approved: false }]), none)
  assert.deepEqual(roomNoteStep(tickets, [{ roomId: 'l1-harbour', status: 'active', approved: true, text: 'Rebalance the zone.' }]), { hasNote: true, sampleNote: false, resolveKey: null })
  assert.deepEqual(roomNoteStep(tickets, [{ roomId: 'l1-kitchen', status: 'active', approved: true }]), none)
  // a real request is never offered
  assert.deepEqual(roomNoteStep(tickets.slice(0, 2), []), { hasNote: false, sampleNote: false, resolveKey: null })
})

test('step 3 says so when the only note there is a sample one (brief 37)', () => {
  const seeded = { roomId: 'l1-harbour', status: 'active', approved: true, text: 'Sample note: Harbour shares an air zone with Summit.' }
  const fromSample = { roomId: 'l1-harbour', status: 'active', approved: true, text: 'Sample: asked building management.' }
  const real = { roomId: 'l1-harbour', status: 'active', approved: true, text: 'Rebalance the zone.' }
  assert.equal(roomNoteStep([], [seeded]).sampleNote, true)
  assert.equal(roomNoteStep([], [seeded, fromSample]).sampleNote, true)
  assert.equal(roomNoteStep([], [seeded, real]).sampleNote, false)
})

test("step 4 goes to the chosen space's report form, and never builds a path from anything but ids", () => {
  assert.equal(reportFormPath({ serviceDeskId: '5', requestTypeId: '44' }), '/servicedesk/customer/portal/5/create/44')
  assert.equal(reportFormPath({ serviceDeskId: '5', requestTypeId: null }), '/servicedesk/customer/portal/5')
  assert.equal(reportFormPath(null), '/servicedesk/customer/portals')
  assert.equal(reportFormPath({ serviceDeskId: '5/../x', requestTypeId: '44' }), '/servicedesk/customer/portals')
  assert.equal(reportFormPath({ serviceDeskId: '5', requestTypeId: 'x?y' }), '/servicedesk/customer/portal/5')
})

test('what is remembered: hidden and the ticked steps, and nothing else survives', () => {
  assert.deepEqual(readTour(null), { hidden: false, done: [] })
  assert.deepEqual(readTour('not json'), { hidden: false, done: [] })
  assert.deepEqual(readTour(JSON.stringify({ hidden: true, done: [3, 1, 1, 9, 'x'] })), { hidden: true, done: [1, 3] })
  assert.equal(nextStep([]), 1)
  assert.equal(nextStep([1, 2, 4]), 3)
  assert.equal(nextStep([1, 2, 3, 4, 5]), null)
})
