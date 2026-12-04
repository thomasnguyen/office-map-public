// The Confluence macro's backend: read-only access to approved room notes.
// Notes live in Forge KVS under `notes:<roomId>` as a JSON array of
// { id, roomId, text, author, fromKey, createdAt, approved } (the contract shared with brief 07's notes.js).
// Its own function, so the macro can't reach the sample-office storage calls. Only approved notes leave here.
import { makeResolver } from '@forge/resolver'
import { kvs, WhereConditions } from '@forge/kvs'
import { readPlan } from './officePlan.js'
import { readSpace } from './space.js'

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null)

export function approvedNotes(values) {
  const out = []
  for (const list of values) {
    if (!Array.isArray(list)) continue
    for (const n of list) {
      if (!n || n.approved !== true || typeof n.text !== 'string' || typeof n.roomId !== 'string') continue
      out.push({ id: str(n.id, 100), roomId: str(n.roomId, 100), text: str(n.text, 2000), author: str(n.author, 200), fromKey: str(n.fromKey, 60), createdAt: str(n.createdAt, 40), approved: true })
    }
  }
  return out.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
}

async function guideNotes() {
  const values = []
  let cursor
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('notes:')).limit(50)
    if (cursor) q = q.cursor(cursor)
    const page = await q.getMany()
    values.push(...page.results.map((r) => r.value))
    cursor = page.nextCursor
  } while (cursor && values.length < 500)
  return { notes: approvedNotes(values) }
}

// the office the map shows: the room builder's saved plan, or null for the sample office
const getOfficePlan = async () => (await readPlan(kvs)) ?? { plan: null, savedAt: null }

// a page has no project: the guide reads the service space an admin chose (brief 31), else FAC
const getSpace = async () => ({ space: await readSpace(kvs) })

export const handler = makeResolver({ guideNotes, getOfficePlan, getSpace })
