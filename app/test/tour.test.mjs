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

// ---- Apps › Office Map (brief 38): the page's plain parts ----
test("a space's queue page comes from the Apps page's own Forge id; a bad key goes nowhere", async () => {
  const { queuePagePath, mainSpace } = await import('../static/office-map/src/data/home.ts')
  const app = '06b9f6b6-329e-4c9a-8dc7-a6d22117d0df'
  const env = 'fa81cb42-22e8-4845-bf75-f2be72045fc7'
  assert.equal(queuePagePath(`ari:cloud:ecosystem::extension/${app}/${env}/static/office-map-home`, 'FAC'), `/jira/servicedesk/projects/FAC/queues/apps/${app}/${env}`)
  assert.equal(queuePagePath(undefined, 'FAC'), '/jira/servicedesk/projects/FAC/queues')
  assert.equal(queuePagePath(`ari:cloud:ecosystem::extension/${app}/${env}/static/x`, 'FAC/../../admin'), null)
  // the one filled button: the space Office Map uses, or the only space; with several and none chosen, none
  const spaces = [{ key: 'FAC', name: 'Facilities' }, { key: 'WOR', name: 'Workplace' }]
  assert.equal(mainSpace({ admin: true, spaces, chosen: 'WOR' }), 'WOR')
  assert.equal(mainSpace({ admin: true, spaces, chosen: null }), null)
  assert.equal(mainSpace({ admin: true, spaces, chosen: 'GONE' }), null)
  assert.equal(mainSpace({ admin: true, spaces: spaces.slice(0, 1), chosen: null }), 'FAC')
})

test("a create call that ends early isn't a refusal: the page looks for the new space (seen on the fresh site)", async () => {
  const { createRefused, newSpace, refusalText } = await import('../static/office-map/src/data/home.ts')
  // the bridge puts its own words in front of ours: the refusal is found anyway, and shown without them
  const bridged = "There was an error invoking the function - Jira didn't create the space (HTTP 400): A project with that name already exists. To make one by hand: Spaces › +, then the Facilities template."
  assert.equal(createRefused(bridged), true)
  assert.equal(refusalText(bridged), "Jira didn't create the space (HTTP 400): A project with that name already exists. To make one by hand: Spaces › +, then the Facilities template.")
  assert.equal(refusalText('Failed to fetch'), null)
  assert.equal(createRefused('Failed to fetch'), false)
  assert.equal(createRefused('There was an error invoking the function - Function timed out'), false)
  assert.equal(createRefused("Jira didn't create the space (HTTP 400): The project type service_desk is not licensed."), true)
  assert.equal(createRefused('Only a Jira admin can create a space. To make one by hand: Spaces › +, then the Facilities template.'), true)
  assert.equal(createRefused('The keys FAC to FAC9 are all taken on this site.'), true)
  const wor = { key: 'WOR', name: 'Workplace' }
  assert.equal(newSpace([wor], [wor]), null)
  assert.deepEqual(newSpace([wor], [wor, { key: 'FAC', name: 'Facilities' }]), { key: 'FAC', name: 'Facilities' })
  assert.deepEqual(newSpace([wor], [{ key: 'ITS', name: 'IT Support' }, { key: 'FACS', name: 'Facilities 2' }, wor]), { key: 'FACS', name: 'Facilities 2' })
  assert.deepEqual(newSpace([], [{ key: 'ITS', name: 'IT Support' }]), { key: 'ITS', name: 'IT Support' })
})
