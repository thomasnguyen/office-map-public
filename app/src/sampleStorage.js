// App storage for "Load sample office", written against the KVS calls it needs so the unit tests can
// run it on an in-memory KVS (app/test/storage.test.mjs). src/index.js wires it to @forge/kvs.
// Per project: one batch per load (the ids that load created, under the load's own key, so no load
// ever overwrites another's) and a lock so only one load or undo runs at a time.

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const TOKEN = /^[a-f0-9]{32}$/
const ISSUE_ID = /^\d{1,18}$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const NOTE_ID = /^note-[a-z0-9-]{4,64}$/
const ROOM_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_BATCH = 200
const MAX_NOTES = 10
/** a load that dies half way leaves its lock; storage drops it after this */
export const LOCK_TTL = { value: 15, unit: 'MINUTES' }

/** The project the queue page is on. A payload that names a different one is refused. */
function projectKeyOf(req) {
  const fromPage = req.context?.extension?.project?.key
  const asked = req.payload?.projectKey
  if (typeof fromPage === 'string' && asked !== undefined && asked !== fromPage) throw new Error('project key does not match the page')
  const key = typeof fromPage === 'string' ? fromPage : asked
  if (typeof key !== 'string' || !PROJECT_KEY.test(key)) throw new Error('not a Jira project key')
  return key
}

function token(value) {
  if (typeof value !== 'string' || !TOKEN.test(value)) throw new Error('bad token')
  return value
}

const lockKey = (k) => `sample-office:${k}:lock`
const batchPrefix = (k) => `sample-office:${k}:batch:`

function checkBatch(batch, projectKey) {
  if (!batch || typeof batch !== 'object' || batch.v !== 1 || batch.projectKey !== projectKey) throw new Error('not a sample batch for this project')
  if (!Array.isArray(batch.issues) || batch.issues.length > MAX_BATCH) throw new Error('bad issue list')
  const issues = batch.issues.map((i) => {
    if (!i || !ISSUE_ID.test(String(i.id)) || !ISSUE_KEY.test(String(i.key))) throw new Error('bad issue in batch')
    return { id: String(i.id), key: String(i.key) }
  })
  // the room notes the load saved (brief 37), so the undo deletes those and no others; older batches have none
  if (batch.notes !== undefined && (!Array.isArray(batch.notes) || batch.notes.length > MAX_NOTES)) throw new Error('bad note list')
  const notes = (batch.notes ?? []).map((n) => {
    if (!n || typeof n.id !== 'string' || !NOTE_ID.test(n.id) || typeof n.roomId !== 'string' || !ROOM_ID.test(n.roomId)) throw new Error('bad note in batch')
    return { id: n.id, roomId: n.roomId }
  })
  return { v: 1, id: token(batch.id), projectKey, issues, ...(notes.length ? { notes } : {}), createdAt: String(batch.createdAt ?? '') }
}

/** The resolver's handlers, given @forge/kvs (or a stand-in with the same calls). */
export function sampleStorage(kvs, WhereConditions) {
  async function listBatches(k) {
    const out = []
    let cursor
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith(batchPrefix(k))).limit(20)
      if (cursor) q = q.cursor(cursor)
      const page = await q.getMany()
      out.push(...page.results.map((r) => r.value))
      cursor = page.nextCursor
    } while (cursor && out.length < 100)
    return out
  }

  return {
    sampleStatus: async (req) => {
      const k = projectKeyOf(req)
      const lock = await kvs.get(lockKey(k))
      return { batches: await listBatches(k), pending: lock ? { op: lock.op, startedAt: lock.startedAt } : null }
    },

    /** Take the lock ("fail if it exists" is atomic). A load is then refused while any batch exists. */
    beginSample: async (req) => {
      const k = projectKeyOf(req)
      const t = token(req.payload?.token)
      const op = req.payload?.op === 'remove' ? 'remove' : 'load'
      try {
        await kvs.set(lockKey(k), { token: t, op, startedAt: Date.now() }, { keyPolicy: 'FAIL_IF_EXISTS', ttl: LOCK_TTL })
      } catch (e) {
        if (await kvs.get(lockKey(k))) return { ok: false, why: 'busy' }
        throw e
      }
      // checked under the lock, so no other load can be writing a batch meanwhile
      if (op === 'load' && (await listBatches(k)).length) {
        await kvs.delete(lockKey(k))
        return { ok: false, why: 'exists' }
      }
      return { ok: true }
    },

    endSample: async (req) => {
      const k = projectKeyOf(req)
      const t = token(req.payload?.token)
      const lock = await kvs.get(lockKey(k))
      if (lock?.token === t) await kvs.delete(lockKey(k))
      return true
    },

    putSampleBatch: async (req) => {
      const k = projectKeyOf(req)
      const batch = checkBatch(req.payload?.batch, k)
      await kvs.set(batchPrefix(k) + batch.id, batch)
      return true
    },

    removeSampleBatch: async (req) => {
      const k = projectKeyOf(req)
      await kvs.delete(batchPrefix(k) + token(req.payload?.batchId))
      return true
    },
  }
}
