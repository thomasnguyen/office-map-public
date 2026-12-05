// "Load sample office" and its undo, against a fake Jira (static/office-map/src/data/fakeJira.ts) and an
// in-memory store with the same rules as the app's Forge storage. The undo deletes issues on someone's
// site, so most of these check what it must NOT delete.   npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SAMPLE_LABEL, SAMPLE_NOTE, SAMPLE_NOTE_PREFIX, SAMPLE_PREFIX, SampleLoadError, loadSampleOffice, memoryStore, newToken, parseBatch, pickIssueType, removeSampleOffice,
  sampleTickets, transitionFields, pickRequestType, requestBody, sampleWhere, pickTransition,
} from '../static/office-map/src/data/sample.ts'
import { SAMPLE_PROPERTY, fetchRequests } from '../static/office-map/src/data/jira.ts'
import { SEED_TICKETS } from '../static/office-map/src/data/tickets.ts'
import { ROOMS } from '../static/office-map/src/data/office.ts'
import { addIssue, emptyState, fakeJira } from '../static/office-map/src/data/fakeJira.ts'

const NOW = Date.parse('2026-12-03T12:00:00Z')
const DONE = SEED_TICKETS.filter((t) => t.status === 'done').length // 11
const PROGRESS = SEED_TICKETS.filter((t) => t.status === 'progress').length // 2
const MARK = { [SAMPLE_PROPERTY]: { v: 1, category: 'other', channel: 'portal' } }

/** A Facilities project that already has real requests, one of them labelled office-map-sample by hand. */
function siteWithRealRequests() {
  const state = emptyState()
  const real = [
    addIssue(state, 'FAC', 'Meeting room door sticks'),
    addIssue(state, 'FAC', 'Printer on level 2 jams', { labels: [SAMPLE_LABEL] }), // labelled by hand, not ours
    addIssue(state, 'FAC', 'Kitchen fridge is warm', { status: 'In progress', properties: { 'officeMap.location': { roomId: 'l1-kitchen', x: 2, z: 1 } } }),
    addIssue(state, 'HR', 'Sample: not a facilities request', { labels: [SAMPLE_LABEL], properties: { ...MARK } }),
    // looks exactly like a sample request (label, mark, prefix) but no load of ours made it
    addIssue(state, 'FAC', 'Sample: made by hand to look like one', { labels: [SAMPLE_LABEL], properties: { ...MARK } }),
  ]
  return { state, real }
}
const deletes = (calls) => calls.filter((c) => c.method === 'DELETE').map((c) => c.path)
const counts = (tickets) => tickets.reduce((o, t) => ((o[t.status] = (o[t.status] ?? 0) + 1), o), {})
const recorded = async (store, k = 'FAC') => (await store.status(k)).batches.flatMap((b) => b.issues)
/** a store whose put fails from call `from` on (1 = the pending marker, 2 = the first list of ids) */
function failingStore(from, inner = memoryStore()) {
  let n = 0
  return { ...inner, put: async (k, b) => (++n >= from ? Promise.reject(new Error('storage unavailable')) : inner.put(k, b)), inner }
}

test('loads the prototype office: 25 requests, labelled, "Sample:" summaries, spots, the same statuses', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(r.resolved, DONE)
  assert.equal(r.inProgress, PROGRESS)
  assert.deepEqual(r.notMoved, [])
  assert.equal(jira.calls.filter((c) => c.path === '/rest/api/3/issue/bulk').length, 1, 'one bulk create')
  const made = state.issues.filter((i) => r.created.some((c) => c.id === i.id))
  for (const i of made) {
    assert.ok(i.summary.startsWith(SAMPLE_PREFIX), i.summary)
    assert.deepEqual(i.labels, [SAMPLE_LABEL])
    assert.equal(i.properties[SAMPLE_PROPERTY].v, 1)
    assert.equal(i.properties[SAMPLE_PROPERTY].batch, (await store.status('FAC')).batches[0].id, 'the mark names the load')
  }
  assert.deepEqual(await recorded(store), r.created)
  assert.equal((await store.status('FAC')).pending, null, 'lock released')

  const tickets = await fetchRequests(jira.fetch, 'FAC', NOW)
  const ours = new Set(r.created.map((c) => c.key))
  const sample = tickets.filter((t) => ours.has(t.key))
  assert.ok(sample.every((t) => t.sample))
  assert.equal(sample.length, 25)
  assert.deepEqual(counts(sample), counts(SEED_TICKETS))
  for (const seed of SEED_TICKETS) {
    const t = sample.find((x) => x.summary === SAMPLE_PREFIX + seed.summary)
    assert.ok(t, seed.summary)
    assert.deepEqual([t.roomId, t.category, t.status, t.channel], [seed.roomId, seed.category, seed.status, seed.channel])
    if (seed.x != null) assert.deepEqual([t.x, t.z], [seed.x, seed.z])
  }
  // real requests are never shown as sample, even one that carries the label by hand
  assert.deepEqual(tickets.filter((t) => !t.sample).map((t) => t.key).sort(), ['FAC-1', 'FAC-2', 'FAC-3'])
})

test('FAC-137 (room only in the prototype) lands in the Kitchen at its centre, so Kitchen plumbing stays a cluster of 3', async () => {
  const state = emptyState()
  const jira = fakeJira(state)
  await loadSampleOffice(jira.fetch, memoryStore(), 'FAC')
  const tickets = (await fetchRequests(jira.fetch, 'FAC', NOW)).filter((t) => t.sample)
  const tap = tickets.find((t) => t.summary === 'Sample: Kitchen tap drips all night')
  const kitchen = ROOMS.find((r) => r.id === 'l1-kitchen')
  assert.deepEqual([tap.roomId, tap.x, tap.z], ['l1-kitchen', (kitchen.x0 + kitchen.x1) / 2, (kitchen.z0 + kitchen.z1) / 2])
  assert.equal(tickets.filter((t) => t.roomId === 'l1-kitchen' && t.category === 'plumbing').length, 3)
  assert.equal(SEED_TICKETS.filter((t) => t.roomId === 'l1-kitchen' && t.category === 'plumbing').length, 3)
})

test('undo deletes exactly the 25 it created; real requests survive, including look-alikes', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const { created } = await loadSampleOffice(jira.fetch, store, 'FAC')
  jira.calls.length = 0
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.deleted.length, 25)
  assert.deepEqual([r.gone, r.kept, r.failed], [[], [], []])
  assert.deepEqual(deletes(jira.calls).sort(), created.map((c) => `/rest/api/3/issue/${c.id}`).sort())
  assert.deepEqual(state.issues.map((i) => i.key), real.map((i) => i.key), 'all five real requests are still there')
  for (const i of real) assert.equal(jira.calls.some((c) => c.path.includes(`/issue/${i.id}`) || c.path.includes(`/issue/${i.key}`)), false, `${i.key} never read`)
  assert.deepEqual((await store.status('FAC')).batches, [], 'list cleared')
  jira.calls.length = 0
  assert.deepEqual(await removeSampleOffice(jira.fetch, store, 'FAC'), { deleted: [], gone: [], kept: [], failed: [] })
  assert.equal(jira.calls.length, 0, 'a second undo makes no Jira calls')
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
})

test('being listed is not enough: lost label, lost mark, mark from another load, lost "Sample: " prefix or moved project means kept', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state)
  const store = memoryStore()
  const { created } = await loadSampleOffice(jira.fetch, store, 'FAC')
  const byId = (id) => state.issues.find((i) => i.id === id)
  byId(created[0].id).labels = []
  delete byId(created[1].id).properties[SAMPLE_PROPERTY]
  byId(created[4].id).properties[SAMPLE_PROPERTY] = { ...byId(created[4].id).properties[SAMPLE_PROPERTY], batch: newToken() }
  byId(created[2].id).project = 'HR'
  byId(created[3].id).summary = byId(created[3].id).summary.slice(SAMPLE_PREFIX.length) // someone took it over
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.deleted.length, 20)
  const why = Object.fromEntries(r.kept.map((k) => [k.key, k.why]))
  assert.match(why[created[0].key], /doesn't have the office-map-sample label/)
  assert.match(why[created[1].key], /sample mark/)
  assert.match(why[created[2].key], /moved out of FAC/)
  assert.match(why[created[3].key], /summary no longer starts with "Sample:"/)
  assert.match(why[created[4].key], /different load/)
  for (const c of created.slice(0, 5)) assert.ok(byId(c.id), `${c.key} survives`)
  for (const i of real) assert.ok(byId(i.id), `${i.key} survives`)
})

test('a tampered list naming real requests deletes nothing, even one that says labelled:false', async () => {
  const { state, real } = siteWithRealRequests()
  // in FAC, with the mark and "Sample: " but no label: the old labelled:false bypass would have deleted it
  const unlabelled = addIssue(state, 'FAC', 'Sample: no label on this one', { properties: { ...MARK } })
  const jira = fakeJira(state)
  const id = newToken()
  const store = memoryStore({
    [`FAC:batch:${id}`]: { v: 1, id, projectKey: 'FAC', labelled: false, issues: [...real, unlabelled].map((i) => ({ id: i.id, key: i.key })), createdAt: '' },
  })
  const r = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.deepEqual(r.deleted, [])
  assert.deepEqual(deletes(jira.calls), [])
  assert.equal(r.kept.length, 6)
  assert.match(r.kept.find((k) => k.key === unlabelled.key).why, /label/)
  // the look-alike has the label, a mark and "Sample: ", but its mark isn't from this batch
  assert.match(r.kept.find((k) => k.key === real[4].key).why, /different load/)
  assert.equal(state.issues.length, 6)
})

test('a batch for another project, or a malformed one, counts as no batch', () => {
  const id = newToken()
  const ok = { v: 1, id, projectKey: 'FAC', issues: [{ id: '10100', key: 'FAC-4' }], createdAt: '' }
  assert.ok(parseBatch(ok, 'FAC'))
  assert.equal(parseBatch(ok, 'HR'), null)
  assert.equal(parseBatch({ ...ok, id: '../x' }, 'FAC'), null)
  assert.equal(parseBatch({ ...ok, issues: [{ id: '../10100', key: 'FAC-4' }] }, 'FAC'), null)
  assert.equal(parseBatch({ ...ok, issues: [{ id: '10100', key: 'FAC-4 OR 1=1' }] }, 'FAC'), null)
  assert.equal(parseBatch({ ...ok, issues: Array.from({ length: 201 }, (_, i) => ({ id: String(i), key: `FAC-${i}` })) }, 'FAC'), null)
  assert.equal('labelled' in parseBatch({ ...ok, labelled: false }, 'FAC'), false, 'no flag survives parsing')
})

test('a failed delete stays on the list so the next undo tries again', async () => {
  const state = emptyState()
  const store = memoryStore()
  const { created } = await loadSampleOffice(fakeJira(state).fetch, store, 'FAC')
  const r = await removeSampleOffice(fakeJira(state, { failDelete: { [created[5].id]: 403 } }).fetch, store, 'FAC')
  assert.equal(r.deleted.length, 24)
  assert.deepEqual(r.failed, [{ key: created[5].key, why: 'Jira says you lack the Delete issues permission' }])
  assert.deepEqual(await recorded(store), [created[5]])
  const again = await removeSampleOffice(fakeJira(state).fetch, store, 'FAC')
  assert.deepEqual(again.deleted, [created[5].key])
  assert.equal(state.issues.length, 0)
})

test('loading twice is refused while sample requests exist', async () => {
  const state = emptyState()
  const store = memoryStore()
  await loadSampleOffice(fakeJira(state).fetch, store, 'FAC')
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), /already has sample requests/)
  assert.equal(state.issues.length, 25)
})

test('two loads at once: never two batches of 25, and undo leaves nothing behind', async () => {
  for (let round = 0; round < 20; round++) {
    const state = emptyState()
    const store = memoryStore()
    const jira = fakeJira(state)
    const results = await Promise.allSettled([loadSampleOffice(jira.fetch, store, 'FAC'), loadSampleOffice(jira.fetch, store, 'FAC')])
    const ok = results.filter((r) => r.status === 'fulfilled')
    assert.ok(ok.length <= 1, 'at most one load runs')
    for (const r of results.filter((x) => x.status === 'rejected')) assert.match(r.reason.message, /being loaded or removed|already has sample requests/)
    assert.equal(state.issues.length, 25 * ok.length)
    assert.equal((await recorded(store)).length, state.issues.length, 'everything created is listed')
    await removeSampleOffice(jira.fetch, store, 'FAC')
    assert.equal(state.issues.length, 0)
  }
  // a second load that starts while the first is creating is refused as busy
  const state = emptyState()
  const store = memoryStore()
  const jira = fakeJira(state)
  const slow = async (p, i) => (await new Promise((r) => setTimeout(r, 3)), jira.fetch(p, i)) // like a real site
  const first = loadSampleOffice(slow, store, 'FAC')
  await new Promise((r) => setTimeout(r, 5))
  assert.ok((await store.status('FAC')).pending, 'the first load holds the lock')
  await assert.rejects(loadSampleOffice(jira.fetch, store, 'FAC'), /being loaded or removed/)
  await assert.rejects(removeSampleOffice(jira.fetch, store, 'FAC'), /being loaded or removed/)
  await first
  assert.equal(state.issues.length, 25)
})

test('the pending marker: the batch is written before the first request is created', async () => {
  const state = emptyState()
  const store = memoryStore()
  const order = []
  const jira = fakeJira(state)
  const fetch = (p, i) => (order.push(p === '/rest/api/3/issue/bulk' ? 'create' : 'jira'), jira.fetch(p, i))
  const put = store.put
  store.put = async (k, b) => (order.push(`put:${b.issues.length}`), put(k, b))
  await loadSampleOffice(fetch, store, 'FAC')
  assert.ok(order.indexOf('put:0') < order.indexOf('create'))
  assert.equal(order[order.indexOf('create') + 1], 'put:25')
})

test('transitions come from the workflow: a resolution screen is filled, a two-step workflow is walked', async () => {
  for (const opt of [{ resolutionScreen: true }, { workflow: 'via-progress' }, { workflow: 'via-progress', resolutionScreen: true }]) {
    const state = emptyState()
    const jira = fakeJira(state, opt)
    const r = await loadSampleOffice(jira.fetch, memoryStore(), 'FAC')
    assert.equal(r.resolved, DONE, JSON.stringify(opt))
    assert.deepEqual(r.notMoved, [])
    assert.equal(state.issues.filter((i) => i.status === 'Resolved').length, DONE)
    for (const post of jira.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/transitions'))) {
      assert.ok(['761', '891', '871', '31', '41'].includes(post.body.transition.id))
      if (['761', '891', '41'].includes(post.body.transition.id) && opt.resolutionScreen) assert.deepEqual(post.body.fields, { resolution: { id: '10001' } }, 'picks "Done"')
    }
  }
})

test('a workflow with no Done status: the requests are still created and the ones to resolve stay open, named', async () => {
  const r = await loadSampleOffice(fakeJira(emptyState(), { workflow: 'no-done' }).fetch, memoryStore(), 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(r.resolved, 0)
  assert.equal(r.inProgress, PROGRESS)
  assert.equal(r.notMoved.length, DONE)
  assert.match(r.notMoved[0].why, /no transition to a Done status/)
})

test('no Labels field on the create screen: the label is added with an edit, and undo works as usual', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state, { labelsOnScreen: false })
  const store = memoryStore()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(jira.calls.filter((c) => c.method === 'PUT' && /\/issue\/\d+\?notifyUsers=false$/.test(c.path)).length, 25)
  for (const c of r.created) assert.deepEqual(state.issues.find((i) => i.id === c.id).labels, [SAMPLE_LABEL])
  assert.equal((await removeSampleOffice(jira.fetch, store, 'FAC')).deleted.length, 25)
  assert.deepEqual(state.issues.map((i) => i.key), real.map((i) => i.key))
})

test('a project that will not take the label at all: load refused, everything it made deleted, nothing left listed', async () => {
  const { state, real } = siteWithRealRequests()
  const store = memoryStore()
  await assert.rejects(loadSampleOffice(fakeJira(state, { labelsOnScreen: false, labelsOnEdit: false }).fetch, store, 'FAC'), (e) => {
    assert.match(e.message, /won't take the label office-map-sample/)
    assert.match(e.message, /25 of the 25 sample requests just created were deleted again/)
    assert.equal(e.remaining, 0)
    return true
  })
  assert.deepEqual(state.issues.map((i) => i.key), real.map((i) => i.key))
  assert.deepEqual(await store.status('FAC'), { batches: [], pending: null })
})

test('label refused AND some deletes refused: says how many remain and that Remove will not delete them', async () => {
  const state = emptyState()
  const store = memoryStore()
  const jira = fakeJira(state, { labelsOnScreen: false, labelsOnEdit: false, failDelete: { 'FAC-3': 403, 'FAC-9': 403 } })
  await assert.rejects(loadSampleOffice(jira.fetch, store, 'FAC'), (e) => {
    assert.ok(e instanceof SampleLoadError)
    assert.equal(e.remaining, 2)
    assert.match(e.message, /23 of the 25 .* deleted again\. 2 remain in FAC \(FAC-3, FAC-9\): Jira says you lack the Delete issues permission/)
    assert.match(e.message, /still on Office Map's list: "Remove sample requests" deletes the ones that carry the office-map-sample label and leaves any without it alone/)
    return true
  })
  assert.equal(state.issues.length, 2)
  assert.deepEqual((await recorded(store)).map((i) => i.key), ['FAC-3', 'FAC-9'], 'leftovers stay listed')
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), /already has sample requests/, 'a second load is refused meanwhile')
  // neither carries the label, so Remove leaves both alone and never sends a DELETE
  const jira2 = fakeJira(state)
  const r = await removeSampleOffice(jira2.fetch, store, 'FAC')
  assert.deepEqual([r.deleted, r.kept.map((k) => k.key).sort()], [[], ['FAC-3', 'FAC-9']])
  assert.deepEqual(deletes(jira2.calls), [])
  assert.equal(state.issues.length, 2)
})

test('one label edit refused plus a refused delete elsewhere: the labelled leftover is removed by undo, the unlabelled one never deleted', async () => {
  const state = emptyState()
  const store = memoryStore()
  // FAC-7 won't take the label; rollback can't delete FAC-3 (labelled) or FAC-7 (unlabelled)
  const jira = fakeJira(state, { labelsOnScreen: false, failLabelEdit: ['FAC-7'], failDelete: { 'FAC-3': 403, 'FAC-7': 403 } })
  await assert.rejects(loadSampleOffice(jira.fetch, store, 'FAC'), (e) => {
    assert.equal(e.remaining, 2)
    assert.match(e.message, /23 of the 25 .* 2 remain in FAC \(FAC-3, FAC-7\)/)
    assert.match(e.message, /leaves any without it alone/)
    return true
  })
  assert.deepEqual(state.issues.find((i) => i.key === 'FAC-3').labels, [SAMPLE_LABEL])
  assert.deepEqual(state.issues.find((i) => i.key === 'FAC-7').labels, [])
  assert.deepEqual((await recorded(store)).map((i) => i.key).sort(), ['FAC-3', 'FAC-7'])
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), /already has sample requests/)
  const undo = fakeJira(state) // deletes allowed now
  const r = await removeSampleOffice(undo.fetch, store, 'FAC')
  assert.deepEqual(r.deleted, ['FAC-3'])
  assert.deepEqual(r.kept.map((k) => k.key), ['FAC-7'])
  assert.match(r.kept[0].why, /label/)
  const fac7 = state.issues.find((i) => i.key === 'FAC-7')
  assert.ok(fac7, 'FAC-7 still on the site')
  assert.equal(deletes(undo.calls).includes(`/rest/api/3/issue/${fac7.id}`), false, 'FAC-7 never sent a DELETE')
  assert.deepEqual((await store.status('FAC')).batches, [], 'list empty afterwards')
})

test('a field the sample cannot fill: refused before anything is created', async () => {
  const state = emptyState()
  const jira = fakeJira(state, { extraRequired: 'Building' })
  await assert.rejects(loadSampleOffice(jira.fetch, memoryStore(), 'FAC'), /need Building/)
  assert.equal(state.issues.length, 0)
  assert.equal(jira.calls.some((c) => c.method === 'POST'), false)
})

test('partly failed bulk create: the ones made are listed and mapped to the right sample request', async () => {
  const state = emptyState()
  const store = memoryStore()
  const r = await loadSampleOffice(fakeJira(state, { failCreate: [0, 7] }).fetch, store, 'FAC')
  assert.equal(r.created.length, 23)
  assert.match(r.createErrors[0], /Summary is too long/)
  const order = sampleTickets()
  for (const i of state.issues) assert.ok(order.some((t, n) => n !== 0 && n !== 7 && SAMPLE_PREFIX + t.summary === i.summary))
  for (const i of state.issues.filter((x) => x.status === 'Resolved')) assert.equal(order.find((t) => SAMPLE_PREFIX + t.summary === i.summary).status, 'done')
  assert.equal((await recorded(store)).length, 23)
})

test('storage fails after create: every request just created is deleted again, and the message says so', async () => {
  const state = emptyState()
  const store = failingStore(2)
  await assert.rejects(loadSampleOffice(fakeJira(state).fetch, store, 'FAC'), (e) => {
    assert.match(e.message, /Couldn't save the list of sample requests \(storage unavailable\)\. 25 of the 25 .* deleted again\.$/)
    assert.equal(e.remaining, 0)
    return true
  })
  assert.equal(state.issues.length, 0)
  assert.equal((await store.status('FAC')).pending, null, 'lock released')
})

test('storage fails AND some deletes are refused (403): the message counts what remains and says it is not listed', async () => {
  const state = emptyState()
  const store = failingStore(2)
  const jira = fakeJira(state, { failDelete: { 'FAC-1': 403, 'FAC-2': 403, 'FAC-3': 403 } })
  await assert.rejects(loadSampleOffice(jira.fetch, store, 'FAC'), (e) => {
    assert.equal(e.remaining, 3)
    assert.match(e.message, /22 of the 25 sample requests just created were deleted again\. 3 remain in FAC \(FAC-1, FAC-2, FAC-3\): Jira says you lack the Delete issues permission\./)
    assert.match(e.message, /couldn't list them either/)
    return true
  })
  assert.equal(state.issues.length, 3, 'exactly the three the message names')
})

test('storage fails once, deletes refused: what remains stays listed and a later undo removes it', async () => {
  const state = emptyState()
  const inner = memoryStore()
  let n = 0
  const store = { ...inner, put: async (k, b) => (++n === 2 ? Promise.reject(new Error('storage blip')) : inner.put(k, b)) }
  await assert.rejects(loadSampleOffice(fakeJira(state, { failDelete: { 'FAC-4': 403 } }).fetch, store, 'FAC'), (e) => {
    assert.equal(e.remaining, 1)
    assert.match(e.message, /still on Office Map's list, so "Remove sample requests" can try again/)
    return true
  })
  assert.deepEqual((await recorded(inner)).map((i) => i.key), ['FAC-4'])
  assert.deepEqual((await removeSampleOffice(fakeJira(state).fetch, inner, 'FAC')).deleted, ['FAC-4'])
  assert.equal(state.issues.length, 0)
})

test('issue type: Service request first, never a sub-task', () => {
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Task' }, { id: '3', name: 'Service request' }]).id, '3')
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Incident' }]).id, '2')
  assert.equal(pickIssueType([{ id: '1', name: 'Sub-task', subtask: true }]), null)
  assert.equal(transitionFields({ id: '1', name: 'x', fields: { customfield_1: { required: true } } }), null)
})

// Lane 21: a service desk project gets real customer requests, so the help center can see them.
test('service desk: raised as "Report a maintenance issue" requests, marked, labelled, and undo still removes only them', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state, { serviceDesk: true })
  const store = memoryStore()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(r.created.length, 25)
  assert.equal(r.resolved, DONE)
  assert.equal(r.inProgress, PROGRESS)
  assert.equal(jira.calls.filter((c) => c.path === '/rest/api/3/issue/bulk').length, 0, 'no bulk create')
  const posts = jira.calls.filter((c) => c.path === '/rest/servicedeskapi/request')
  assert.equal(posts.length, 25)
  for (const c of posts) {
    assert.equal(c.body.serviceDeskId, '3')
    assert.equal(c.body.requestTypeId, '11', 'the maintenance type, looked up by name')
    assert.equal(c.body.raiseOnBehalfOf, undefined, 'raised by the signed-in user')
  }
  const batchId = (await store.status('FAC')).batches[0].id
  const made = state.issues.filter((i) => r.created.some((c) => c.id === i.id))
  assert.equal(made.length, 25)
  for (const i of made) {
    assert.equal(i.requestTypeId, '11')
    assert.equal(i.reporter, '', 'no reporter: the loading admin gets "Add me" in the help center, not "You raised"')
    assert.ok(SEED_TICKETS.some((t) => t.reporter === i.properties[SAMPLE_PROPERTY].reporter), 'the made-up reporter is in the mark')
    assert.ok(i.summary.startsWith(SAMPLE_PREFIX))
    assert.deepEqual(i.labels, [SAMPLE_LABEL])
    assert.equal(i.properties[SAMPLE_PROPERTY].batch, batchId)
  }
  const kitchen = made.filter((i) => i.properties['officeMap.location']?.roomId === 'l1-kitchen')
  assert.ok(kitchen.length > 0, 'spots set after create')
  assert.deepEqual((await recorded(store)).map((x) => x.id).sort(), r.created.map((x) => x.id).sort(), 'every id recorded')
  assert.deepEqual(r.reporterKept, [])
  const shown = (await fetchRequests(jira.fetch, 'FAC', NOW)).filter((t) => r.created.some((c) => c.key === t.key))
  assert.equal(shown.length, 25)
  assert.ok(shown.every((t) => t.reporter !== 'Unknown' && SEED_TICKETS.some((s) => s.reporter === t.reporter)), 'the queue shows the made-up reporters')
  assert.ok(jira.calls.every((c) => c.method !== 'PUT' || c.path.includes('/properties/') || c.path.includes('notifyUsers=false')), 'edits never notify')

  const out = await removeSampleOffice(jira.fetch, store, 'FAC')
  assert.equal(out.deleted.length, 25)
  assert.deepEqual(state.issues.map((i) => i.id).sort(), real.map((i) => i.id).sort(), 'only the real requests are left')
})

test('service desk: a request that will not take the label takes the whole load back out', async () => {
  const { state, real } = siteWithRealRequests()
  const jira = fakeJira(state, { serviceDesk: true, labelsOnEdit: false })
  const store = memoryStore()
  await assert.rejects(loadSampleOffice(jira.fetch, store, 'FAC'), (e) => e instanceof SampleLoadError && e.remaining === 0 && /won't take the label/.test(e.message))
  assert.deepEqual(state.issues.map((i) => i.id).sort(), real.map((i) => i.id).sort())
  assert.deepEqual((await store.status('FAC')).batches, [])
})

test('pickRequestType: maintenance first, never a type with a required field the sample cannot fill', () => {
  const f = (fieldId, required = false) => ({ fieldId, required })
  assert.equal(pickRequestType([
    { id: '1', name: 'Report a maintenance issue', fields: [f('summary', true), f('customfield_1', true)] },
    { id: '2', name: 'Report a broken thing', fields: [f('summary', true)] },
  ]).id, '2')
  assert.equal(pickRequestType([{ id: '3', name: 'Book a room', fields: [f('customfield_2', true)] }]), null)
})

// brief 33: a fresh site's Facilities template. "Report a maintenance issue" also requires a select, a location
// text field and the priority (the form as thomasnguyen.atlassian.net returned it on Dec 4, 2026). Before, the
// sample skipped it for "Manage maintenance issue", a Case with no path to Done, so nothing resolved.
const FACILITIES_TEMPLATE = [
  { id: '3', name: 'Report a maintenance issue', fields: [
    { fieldId: 'summary', required: true },
    { fieldId: 'customfield_10052', required: true, jiraSchema: { type: 'option', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:select' },
      validValues: [{ value: '10020', label: 'Major repair' }, { value: '10021', label: 'Minor repair' }, { value: '10022', label: 'A safety hazard' }] },
    { fieldId: 'customfield_10051', required: true, jiraSchema: { type: 'string', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:textfield' } },
    { fieldId: 'description', required: true },
    { fieldId: 'priority', required: true, jiraSchema: { type: 'priority', system: 'priority' },
      validValues: ['Highest', 'High', 'Medium', 'Low', 'Lowest'].map((label, i) => ({ value: String(i + 1), label })) },
    { fieldId: 'attachment', required: false },
  ] },
  { id: '2', name: 'Manage maintenance issue', fields: [{ fieldId: 'summary', required: true }, { fieldId: 'description', required: true }] },
]

test('pickRequestType: the Facilities template maintenance form is filled in, not skipped', () => {
  assert.equal(pickRequestType(FACILITIES_TEMPLATE).id, '3')
  // a required field of a kind it can't fill (a user picker) still rules a type out
  assert.equal(pickRequestType([{ id: '9', name: 'Report a maintenance issue', fields: [{ fieldId: 'customfield_1', required: true, jiraSchema: { type: 'user' } }] }]), null)
})

test('requestBody fills the select, the location text and the priority', () => {
  const t = sampleTickets().find((x) => x.roomId === 'l1-kitchen')
  const plan = { serviceDeskId: '1', requestType: { id: '3', name: 'Report a maintenance issue' }, description: true, labels: false,
    extra: [{ fieldId: 'customfield_10052', value: { id: '10021' } }, { fieldId: 'customfield_10051', where: true }, { fieldId: 'priority', value: { id: '3' } }] }
  const v = requestBody(t, plan).requestFieldValues
  assert.deepEqual(v.customfield_10052, { id: '10021' })
  assert.equal(v.customfield_10051, 'Level 1 · Kitchen')
  assert.equal(v.customfield_10051, sampleWhere(t))
  assert.deepEqual(v.priority, { id: '3' })
  assert.ok(v.summary.startsWith(SAMPLE_PREFIX))
})

test('transitionFields: a required Resolution with nothing to pick goes without one (a site with no resolutions)', () => {
  // the "Resolved" transition on thomasnguyen.atlassian.net's Facilities template, Dec 4, 2026
  const t = { id: '121', name: 'Resolved', to: { name: 'Done', statusCategory: { key: 'done' } },
    fields: { resolution: { required: true, schema: { type: 'resolution', system: 'resolution' }, allowedValues: [] } } }
  assert.deepEqual(transitionFields(t), {})
  assert.equal(pickTransition([t], 'done').id, '121')
})

// ---- the seeded room note (brief 37) ----
/** room notes in memory, with the queue page's calls; `fail` makes save or remove throw */
function memoryNotes(fail = {}) {
  const kept = []
  return {
    kept,
    save: async (n) => {
      if (fail.save) throw new Error('storage is down')
      const note = { ...n, id: `note-test-${kept.length + 1}` }
      kept.push(note)
      return note
    },
    remove: async (_roomId, id) => {
      if (fail.remove) throw new Error('storage is down')
      const i = kept.findIndex((n) => n.id === id)
      if (i >= 0) kept.splice(i, 1)
    },
    // the page's notes API lists every room's notes
    list: async () => kept.map((n) => ({ roomId: n.roomId, text: n.text, approved: n.approved })),
  }
}

test('the sample office seeds one approved room note on Harbour, labelled, from its resolved sample request', async () => {
  const state = emptyState()
  const jira = fakeJira(state)
  const store = memoryStore()
  const notes = memoryNotes()
  const r = await loadSampleOffice(jira.fetch, store, 'FAC', () => {}, null, notes)
  assert.equal(notes.kept.length, 1)
  const [note] = notes.kept
  assert.equal(note.roomId, 'l1-harbour')
  assert.equal(note.approved, true)
  assert.equal(note.category, 'hvac')
  assert.ok(note.text.startsWith(SAMPLE_NOTE_PREFIX), 'labelled as a sample note')
  assert.match(note.author, /sample/)
  // it names the request made from the seed's resolved Harbour request
  const requests = await fetchRequests(jira.fetch, 'FAC')
  const from = requests.find((t) => t.key === note.fromKey)
  assert.equal(from.summary, `${SAMPLE_PREFIX}${SEED_TICKETS.find((t) => t.key === SAMPLE_NOTE.fromSeed).summary}`)
  assert.equal(from.status, 'done')
  assert.deepEqual(r.note, { id: note.id, roomId: 'l1-harbour' })
  // and the batch lists it, so the undo can find it
  const { batches } = await store.status('FAC')
  assert.deepEqual(batches[0].notes, [{ id: note.id, roomId: 'l1-harbour' }])
  assert.equal(batches[0].issues.length, 25)
})

test('the undo deletes the note the sample made and no other note', async () => {
  const jira = fakeJira(emptyState())
  const store = memoryStore()
  const notes = memoryNotes()
  notes.kept.push({ id: 'note-real-0001', roomId: 'l1-harbour', text: 'Rebalance the zone.', approved: true })
  await loadSampleOffice(jira.fetch, store, 'FAC', () => {}, null, notes)
  assert.equal(notes.kept.length, 2)
  const out = await removeSampleOffice(jira.fetch, store, 'FAC', () => {}, notes)
  assert.equal(out.deleted.length, 25)
  assert.equal(out.notes, 1)
  assert.deepEqual(notes.kept.map((n) => n.id), ['note-real-0001'])
  assert.deepEqual((await store.status('FAC')).batches, [])
})

test('a note that cannot be deleted stays listed, so the next undo tries again', async () => {
  const jira = fakeJira(emptyState())
  const store = memoryStore()
  const notes = memoryNotes()
  await loadSampleOffice(jira.fetch, store, 'FAC', () => {}, null, notes)
  const out = await removeSampleOffice(jira.fetch, store, 'FAC', () => {}, memoryNotes({ remove: true }))
  assert.equal(out.deleted.length, 25)
  assert.equal(out.noteFailed.length, 1)
  const { batches } = await store.status('FAC')
  assert.equal(batches.length, 1)
  assert.equal(batches[0].issues.length, 0)
  assert.equal(batches[0].notes.length, 1)
  const again = await removeSampleOffice(jira.fetch, store, 'FAC', () => {}, notes)
  assert.equal(again.notes, 1)
  assert.equal(notes.kept.length, 0)
  assert.deepEqual((await store.status('FAC')).batches, [])
})

test('no room notes passed, or the save fails: the load still succeeds, with no note and nothing listed', async () => {
  const plain = await loadSampleOffice(fakeJira(emptyState()).fetch, memoryStore(), 'FAC')
  assert.equal('note' in plain, false)
  const store = memoryStore()
  const r = await loadSampleOffice(fakeJira(emptyState()).fetch, store, 'FAC', () => {}, null, memoryNotes({ save: true }))
  assert.equal(r.created.length, 25)
  assert.equal(r.note, null)
  assert.match(r.noteError, /storage is down/)
  assert.equal((await store.status('FAC')).batches[0].notes, undefined)
})

test('parseBatch keeps well-formed note refs and drops the rest', () => {
  const ok = { v: 1, id: 'a'.repeat(32), projectKey: 'FAC', issues: [{ id: '10100', key: 'FAC-4' }], createdAt: 'x' }
  assert.deepEqual(parseBatch({ ...ok, notes: [{ id: 'note-abc123-x1', roomId: 'l1-harbour' }, { id: '../notes:l1-kitchen', roomId: 'l1-harbour' }, { id: 'note-abc123-x2', roomId: 'L1 Harbour' }, null] }, 'FAC').notes, [{ id: 'note-abc123-x1', roomId: 'l1-harbour' }])
  assert.equal('notes' in parseBatch(ok, 'FAC'), false)
})

test("a second space's sample office doesn't put the same note on Harbour twice (rooms are shared across a site's spaces)", async () => {
  const store1 = memoryStore()
  const store2 = memoryStore()
  const shared = memoryNotes()
  // the fake Jira only has FAC; two separate Jiras and stores stand in for the two spaces, the notes are the shared part
  const first = await loadSampleOffice(fakeJira(emptyState()).fetch, store1, 'FAC', () => {}, null, shared)
  const second = await loadSampleOffice(fakeJira(emptyState()).fetch, store2, 'FAC', () => {}, null, shared)
  assert.ok(first.note)
  assert.equal(second.note, null)
  assert.equal(second.noteError, undefined)
  assert.equal(shared.kept.length, 1)
  assert.equal((await store2.status('FAC')).batches[0].notes, undefined)
})
