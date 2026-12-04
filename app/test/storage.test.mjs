// The app-storage resolver (src/sampleStorage.js) on an in-memory KVS that behaves like @forge/kvs for
// the calls it uses: get, set with keyPolicy FAIL_IF_EXISTS, delete, and a key-prefix query with cursors.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleStorage } from '../src/sampleStorage.js'

const tick = () => new Promise((r) => setTimeout(r, 0))
function fakeKvs() {
  const data = new Map()
  const sets = []
  const kvs = {
    data,
    sets,
    get: async (k) => (await tick(), data.get(k)),
    set: async (k, v, opts = {}) => {
      await tick()
      sets.push({ k, opts })
      if (opts.keyPolicy === 'FAIL_IF_EXISTS' && data.has(k)) throw Object.assign(new Error('Key already exists'), { code: 'KEY_ALREADY_EXISTS' })
      data.set(k, structuredClone(v))
    },
    delete: async (k) => (await tick(), data.delete(k)),
    query: () => {
      const q = { prefix: '', n: 20, after: 0 }
      const b = {
        where: (_p, c) => ((q.prefix = c.prefix), b),
        limit: (n) => ((q.n = n), b),
        cursor: (c) => ((q.after = Number(c)), b),
        getMany: async () => {
          await tick()
          const all = [...data.entries()].filter(([k]) => k.startsWith(q.prefix)).sort(([a], [b]) => a.localeCompare(b))
          const page = all.slice(q.after, q.after + q.n)
          return { results: page.map(([key, value]) => ({ key, value })), ...(q.after + q.n < all.length ? { nextCursor: String(q.after + q.n) } : {}) }
        },
      }
      return b
    },
  }
  return kvs
}
const Where = { beginsWith: (prefix) => ({ prefix }) }
const T = (n) => String(n).padStart(32, 'a').replace(/[^a-f0-9]/g, 'a')
const page = (payload, key = 'FAC') => ({ payload: { projectKey: key, ...payload }, context: { extension: { project: { key } } } })
const batch = (id, n = 2, projectKey = 'FAC') => ({ v: 1, id, projectKey, issues: Array.from({ length: n }, (_, i) => ({ id: String(10100 + i), key: `FAC-${i + 1}` })), createdAt: 'x' })

test('the lock: two loads begun at once, exactly one gets it; it is written with FAIL_IF_EXISTS and a TTL', async () => {
  for (let round = 0; round < 20; round++) {
    const kvs = fakeKvs()
    const h = sampleStorage(kvs, Where)
    const rs = await Promise.all([1, 2, 3].map((n) => h.beginSample(page({ token: T(n), op: 'load' }))))
    assert.equal(rs.filter((r) => r.ok).length, 1)
    assert.deepEqual(rs.filter((r) => !r.ok).map((r) => r.why), ['busy', 'busy'])
  }
  const kvs = fakeKvs()
  await sampleStorage(kvs, Where).beginSample(page({ token: T(1), op: 'load' }))
  assert.deepEqual(kvs.sets[0].opts, { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: 15, unit: 'MINUTES' } })
})

test('a load is refused while any batch exists; an undo is not', async () => {
  const kvs = fakeKvs()
  const h = sampleStorage(kvs, Where)
  assert.deepEqual(await h.beginSample(page({ token: T(1), op: 'load' })), { ok: true })
  await h.putSampleBatch(page({ batch: batch(T(1)) }))
  await h.endSample(page({ token: T(1) }))
  assert.deepEqual(await h.beginSample(page({ token: T(2), op: 'load' })), { ok: false, why: 'exists' })
  assert.equal(kvs.data.has('sample-office:FAC:lock'), false, 'a refused load leaves no lock')
  assert.deepEqual(await h.beginSample(page({ token: T(3), op: 'remove' })), { ok: true })
})

test('batches live under their own keys: a second batch never overwrites the first', async () => {
  const kvs = fakeKvs()
  const h = sampleStorage(kvs, Where)
  await h.putSampleBatch(page({ batch: batch(T(1), 25) }))
  await h.putSampleBatch(page({ batch: batch(T(2), 25) }))
  const s = await h.sampleStatus(page({}))
  assert.equal(s.batches.length, 2)
  assert.equal(s.batches.reduce((n, b) => n + b.issues.length, 0), 50)
  // more than one page of batches is still read in full
  for (let i = 3; i <= 45; i++) await h.putSampleBatch(page({ batch: batch(T(i), 1) }))
  assert.equal((await h.sampleStatus(page({}))).batches.length, 45)
})

test('only the lock holder releases it', async () => {
  const kvs = fakeKvs()
  const h = sampleStorage(kvs, Where)
  await h.beginSample(page({ token: T(1), op: 'load' }))
  await h.endSample(page({ token: T(2) }))
  assert.ok((await h.sampleStatus(page({}))).pending)
  await h.endSample(page({ token: T(1) }))
  assert.equal((await h.sampleStatus(page({}))).pending, null)
})

test('refuses bad input: another project than the page, malformed batches, no labelled flag kept', async () => {
  const h = sampleStorage(fakeKvs(), Where)
  await assert.rejects(h.sampleStatus({ payload: { projectKey: 'HR' }, context: { extension: { project: { key: 'FAC' } } } }), /does not match the page/)
  await assert.rejects(h.putSampleBatch(page({ batch: batch(T(1), 1, 'HR') })), /not a sample batch for this project/)
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(1)), id: '../lock' } })), /bad token/)
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(1)), issues: [{ id: '1 OR 1', key: 'FAC-1' }] } })), /bad issue/)
  await assert.rejects(h.putSampleBatch(page({ batch: batch(T(1), 201) })), /bad issue list/)
  await assert.rejects(h.removeSampleBatch(page({ batchId: 'lock' })), /bad token/)
  const kvs = fakeKvs()
  await sampleStorage(kvs, Where).putSampleBatch(page({ batch: { ...batch(T(1)), labelled: false } }))
  assert.equal('labelled' in kvs.data.get(`sample-office:FAC:batch:${T(1)}`), false)
})

test('a batch may list the room notes its load saved; anything that is not a note id and a room id is refused (brief 37)', async () => {
  const kvs = fakeKvs()
  const h = sampleStorage(kvs, Where)
  await h.putSampleBatch(page({ batch: { ...batch(T(1)), notes: [{ id: 'note-abc123-x1', roomId: 'l1-harbour', text: 'dropped' }] } }))
  const { batches } = await h.sampleStatus(page({}))
  assert.deepEqual(batches[0].notes, [{ id: 'note-abc123-x1', roomId: 'l1-harbour' }])
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(2)), notes: [{ id: 'notes:l1-kitchen', roomId: 'l1-harbour' }] } })), /bad note in batch/)
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(2)), notes: [{ id: 'note-abc123-x1', roomId: '../x' }] } })), /bad note in batch/)
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(2)), notes: Array.from({ length: 11 }, (_, i) => ({ id: `note-abc123-${i}`, roomId: 'l1-harbour' })) } })), /bad note list/)
  await assert.rejects(h.putSampleBatch(page({ batch: { ...batch(T(2)), notes: 'all' } })), /bad note list/)
})
