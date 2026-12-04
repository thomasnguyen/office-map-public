// "Load sample office" and its undo, against a fake Jira (static/office-map/src/data/fakeJira.ts) and an
// in-memory record store standing in for Forge app storage. The undo deletes issues on someone's site,
// so most of these check what it must NOT delete.   npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SAMPLE_LABEL, SAMPLE_PREFIX, loadSampleOffice, memoryStore, parseRecord, pickIssueType, removeSampleOffice, sampleTickets, transitionFields,
} from '../static/office-map/src/data/sample.ts'
import { SAMPLE_PROPERTY, fetchRequests } from '../static/office-map/src/data/jira.ts'
import { SEED_TICKETS } from '../static/office-map/src/data/tickets.ts'
import { addIssue, emptyState, fakeJira } from '../static/office-map/src/data/fakeJira.ts'

const NOW = Date.parse('2026-12-03T12:00:00Z')
const DONE = SEED_TICKETS.filter((t) => t.status === 'done').length // 11
const PROGRESS = SEED_TICKETS.filter((t) => t.status === 'progress').length // 2

/** A Facilities project that already has real requests, one of them labelled office-map-sample by hand. */
function siteWithRealRequests() {
  const state = emptyState()
  const real = [
    addIssue(state, 'FAC', 'Meeting room door sticks'),
    addIssue(state, 'FAC', 'Printer on level 2 jams', { labels: [SAMPLE_LABEL] }), // labelled by hand, not ours
    addIssue(state, 'FAC', 'Kitchen fridge is warm', { status: 'In progress', properties: { 'officeMap.location': { roomId: 'l1-kitchen', x: 2, z: 1 } } }),
    addIssue(state, 'HR', 'Sample: not a facilities request', { labels: [SAMPLE_LABEL], properties: { [SAMPLE_PROPERTY]: { v: 1, category: 'other', channel: 'portal' } } }),
  ]
  return { state, real }
}
const deletes = (calls) => calls.filter((c) => c.method === 'DELETE').map((c) => c.path)
const counts = (tickets) => tickets.reduce((o, t) => ((o[t.status] = (o[t.status] ?? 0) + 1), o), {})

test('loads the prototype office: 25 requests, labelled, "Sample:" summaries, spots, and the same statuses', async () => {
  const { state } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(r.labelled, true)
  assert.equal(r.resolved, SEED_TICKETS.filter((t) => t.status === 'done').length)
  assert.equal(r.inProgress, SEED_TICKETS.filter((t) => t.status === 'progress').length)
  assert.deepEqual(r.notMoved, [])
  assert.equal(jira.calls.filter((c) => c.path === '/rest/api/3/issue/bulk').length, 1, 'one bulk create')

  // every created request is marked three ways
  const made = state.issues.filter((i) => r.created.some((c) => c.id === i.id))
  for (const i of made) {
    assert.ok(i.summary.startsWith(SAMPLE_PREFIX), i.summary)
    assert.deepEqual(i.labels, [SAMPLE_LABEL])
    assert.equal(i.properties[SAMPLE_PROPERTY].v, 1)
  }
  // the record holds exactly what was created
  assert.deepEqual((await store.get('FAC')).issues, r.created)

  // read back the way the map reads it: same rooms, spots, kinds and statuses as the prototype
  const tickets = await fetchRequests(jira.fetch, 'FAC', NOW)
  const sample = tickets.filter((t) => t.sample)
  assert.equal(sample.length, 25)
  assert.deepEqual(counts(sample), counts(SEED_TICKETS))
  for (const seed of SEED_TICKETS) {
    const t = sample.find((x) => x.summary === SAMPLE_PREFIX + seed.summary)
    assert.ok(t, seed.summary)
    assert.deepEqual([t.roomId, t.x, t.z, t.category, t.status, t.channel], [seed.x == null ? null : seed.roomId, seed.x, seed.z, seed.category, seed.status, seed.channel])
  }
  // real requests are never shown as sample, even the one labelled by hand
  assert.deepEqual(tickets.filter((t) => !t.sample).map((t) => t.key).sort(), ['FAC-1', 'FAC-2', 'FAC-3'])
})

test('undo deletes exactly the 25 it created; real requests survive, including one labelled office-map-sample by hand', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const { created } = await loadSampleOffice(jira.fetch, store, 'FAC')
  jira.calls.length = 0
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.deleted.length, 25)
  assert.deepEqual([r.gone, r.kept, r.failed], [[], [], []])
  assert.deepEqual(deletes(jira.calls).sort(), created.map((c) => `/rest/api/3/issue/${c.id}`).sort())
  assert.deepEqual(state.issues.map((i) => i.key), real.map((i) => i.key), 'all four real requests are still there')
  // the hand-labelled one was never even read
  assert.equal(jira.calls.some((c) => c.path.includes(`/issue/${real[1].id}`) || c.path.includes('FAC-2')), false)
  assert.equal(await store.get('FAC'), null, 'record cleared')
  // a second undo does nothing at all
  jira.calls.length = 0
  assert.deepEqual(await removeSampleOffice(jira.fetch, store, 'FAC'), { deleted: [], gone: [], kept: [], failed: [] })
  assert.equal(jira.calls.length, 0)
})

test('a stale key (deleted by hand already) is skipped, not an error, and nothing else is touched', async () => {
  const { state } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const { created } = await loadSampleOffice(jira.fetch, store, 'FAC')
  const stale = created[3]
  state.issues = state.issues.filter((i) => i.id !== stale.id)
  const before = state.issues.length
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.deepEqual(r.gone, [stale.key])
  assert.equal(r.deleted.length, 24)
  assert.equal(state.issues.length, before - 24)
  assert.equal(deletes(jira.calls).includes(`/rest/api/3/issue/${stale.id}`), false, 'no DELETE for the stale one')
  assert.equal(await store.get('FAC'), null)
})

test('the record alone is not enough: a recorded issue that lost its label or mark, or moved project, is kept', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const { created } = await loadSampleOffice(jira.fetch, store, 'FAC')
  const byId = (id) => state.issues.find((i) => i.id === id)
  byId(created[0].id).labels = [] // someone took the label off: it's theirs now
  delete byId(created[1].id).properties[SAMPLE_PROPERTY]
  byId(created[2].id).project = 'HR'
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.deleted.length, 22)
  assert.deepEqual(r.kept.map((k) => k.key).sort(), created.slice(0, 3).map((c) => c.key).sort())
  assert.match(r.kept.find((k) => k.key === created[0].key).why, /label was removed/)
  assert.match(r.kept.find((k) => k.key === created[2].key).why, /moved out of FAC/)
  for (const c of created.slice(0, 3)) assert.ok(byId(c.id), `${c.key} survives`)
  assert.ok(byId(real[1].id), 'hand-labelled real request survives')
})

test('a tampered record naming real requests deletes nothing', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  // FAC-2 carries the label by hand; FAC-1 carries nothing; HR-1 carries both marks but is in another project
  const store = memoryStore({ FAC: { v: 1, projectKey: 'FAC', labelled: true, issues: real.map((i) => ({ id: i.id, key: i.key })), createdAt: '' } })
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.deepEqual(r.deleted, [])
  assert.equal(r.kept.length, 4)
  assert.deepEqual(deletes(jira.calls), [])
  assert.equal(state.issues.length, 4)
})

test('a record for another project, or a malformed one, counts as no record', () => {
  const ok = { v: 1, projectKey: 'FAC', labelled: true, issues: [{ id: '10100', key: 'FAC-4' }], createdAt: '' }
  assert.ok(parseRecord(ok, 'FAC'))
  assert.equal(parseRecord(ok, 'HR'), null)
  assert.equal(parseRecord({ ...ok, issues: [{ id: '../10100', key: 'FAC-4' }] }, 'FAC'), null)
  assert.equal(parseRecord({ ...ok, issues: [{ id: '10100', key: 'FAC-4 OR 1=1' }] }, 'FAC'), null)
  assert.equal(parseRecord({ ...ok, issues: Array.from({ length: 201 }, (_, i) => ({ id: String(i), key: `FAC-${i}` })) }, 'FAC'), null)
  assert.equal(parseRecord('FAC-4', 'FAC'), null)
})

test('a failed delete stays in the record so the next undo tries again', async () => {
  const state = emptyState()
  const store = memoryStore()
  const { created } = await loadSampleOffice(fakeJira(state).fetch, store, 'FAC')
  const jira = fakeJira(state, { failDelete: { [created[5].id]: 403 } })
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.deleted.length, 24)
  assert.deepEqual(r.failed, [{ key: created[5].key, why: 'Jira says you lack the Delete issues permission' }])
  assert.deepEqual((await store.get('FAC')).issues, [created[5]])
  const again = await removeSampleOffice(fakeJira(state).fetch, store, 'FAC')
  assert.deepEqual(again.deleted, [created[5].key])
  assert.equal(state.issues.length, 0)
})

test('loading twice is refused while sample requests exist', async () => {
  const state = emptyState()
  const store = memoryStore()
  await loadSampleOffice(fakeJira(state).fetch, store, 'FAC')
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), /already has 25 sample requests/)
  assert.equal(state.issues.length, 25)
})

test('transitions come from the workflow: a resolution screen is filled, a two-step workflow is walked', async () => {
  for (const opt of [{ resolutionScreen: true }, { workflow: 'via-progress' }, { workflow: 'via-progress', resolutionScreen: true }]) {
    const state = emptyState()
    const jira = fakeJira(state, opt)
    const r = await loadSampleOffice(jira.fetch, memoryStore(), 'FAC')
    assert.equal(r.resolved, DONE, JSON.stringify(opt))
    assert.deepEqual(r.notMoved, [])
    assert.equal(state.issues.filter((i) => i.status === 'Resolved').length, DONE)
    // transition ids were looked up, never assumed
    for (const post of jira.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/transitions'))) {
      assert.ok(['761', '891', '871', '31', '41'].includes(post.body.transition.id))
      if (post.body.transition.id === '761' || post.body.transition.id === '891' || post.body.transition.id === '41') {
        if (opt.resolutionScreen) assert.deepEqual(post.body.fields, { resolution: { id: '10001' } }, 'picks "Done"')
      }
    }
  }
})

test('a workflow with no Done status: the requests are still created and the ones that should be resolved stay open, named', async () => {
  const state = emptyState()
  const r = await loadSampleOffice(fakeJira(state, { workflow: 'no-done' }).fetch, memoryStore(), 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(r.resolved, 0)
  assert.equal(r.inProgress, PROGRESS)
  assert.equal(r.notMoved.length, DONE)
  assert.match(r.notMoved[0].why, /no transition to a Done status/)
})

test('no Labels field on the create screen: created without the label, undo relies on the record and the sample mark', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state, { labelsOnScreen: false })
  const store = memoryStore()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.labelled, false)
  assert.equal(r.created.length, 25)
  assert.equal((await store.get('FAC')).labelled, false)
  const u = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(u.deleted.length, 25)
  assert.deepEqual(state.issues.map((i) => i.key), real.map((i) => i.key))
})

test('a create screen with a field the sample cannot fill: refused before anything is created', async () => {
  const state = emptyState()
  const jira = fakeJira(state, { extraRequired: 'Building' })
  await assert.rejects(loadSampleOffice(jira.fetch, memoryStore(), 'FAC'), /need Building/)
  assert.equal(state.issues.length, 0)
  assert.equal(jira.calls.some((c) => c.method === 'POST'), false)
})

test('partly failed bulk create: the ones made are recorded and mapped to the right sample request', async () => {
  const state = emptyState()
  const store = memoryStore()
  const r = await loadSampleOffice(fakeJira(state, { failCreate: [0, 7] }).fetch, store, 'FAC')
  assert.equal(r.created.length, 23)
  assert.match(r.createErrors[0], /Summary is too long/)
  const order = sampleTickets()
  for (const i of state.issues) assert.ok(order.some((t, n) => n !== 0 && n !== 7 && SAMPLE_PREFIX + t.summary === i.summary))
  const resolvedNow = state.issues.filter((i) => i.status === 'Resolved').map((i) => i.summary.slice(SAMPLE_PREFIX.length))
  for (const s of resolvedNow) assert.equal(order.find((t) => t.summary === s).status, 'done')
  assert.equal((await store.get('FAC')).issues.length, 23)
})

test('if the record cannot be saved, the requests just created are deleted again', async () => {
  const state = emptyState()
  const store = { get: async () => null, set: async () => { throw new Error('storage unavailable') } }
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), /were deleted again/)
  assert.equal(state.issues.length, 0)
})

test('issue type: Service request first, never a sub-task', () => {
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Task' }, { id: '3', name: 'Service request' }]).id, '3')
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Incident' }]).id, '2')
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }]), null)
  assert.equal(transitionFields({ id: '1', name: 'x', fields: { customfield_1: { required: true } } }), null)
})
