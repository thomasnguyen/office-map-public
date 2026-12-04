// The office plan (shared/plan.js), its storage and permission check (src/officePlan.js), and the backend's
// live rooms (shared/office.js), on an in-memory KVS and a fake Jira.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLAN_KEY, SAMPLE_PLAN, checkPlan, copyPlan, roomIdFor } from '../shared/plan.js'
import { officePlanStore, readPlan } from '../src/officePlan.js'
import { ROOMS, roomsIn, setOffice } from '../shared/office.js'
import * as page from '../static/office-map/src/data/office.ts'
import { parseLocation } from '../static/office-map/src/data/jira.ts'

const small = () => ({
  building: 'Mill Street office',
  planW: 14,
  planD: 9,
  floors: [{ id: 1, name: 'Ground floor' }],
  rooms: [
    { id: 'l1-kitchen', floor: 1, name: 'Kitchen', kind: 'kitchen', x0: 0, z0: 0, x1: 5, z1: 4 },
    { id: 'l1-desks', floor: 1, name: 'Desks', kind: 'open', x0: 5, z0: 0, x1: 14, z1: 6 },
    { id: 'l1-meeting-room-1', floor: 1, name: 'Meeting room 1', kind: 'meeting', x0: 0, z0: 4, x1: 5, z1: 9 },
    { id: 'l1-toilets', floor: 1, name: 'Toilets', kind: 'bath', x0: 5, z0: 6, x1: 9, z1: 9 },
  ],
  openings: [{ floor: 1, axis: 'x', x: 2.5, z: 9, width: 1.5 }],
})

function memoryKvs() {
  const data = new Map()
  return {
    data,
    get: async (k) => (data.has(k) ? structuredClone(data.get(k)) : undefined),
    set: async (k, v) => void data.set(k, structuredClone(v)),
    delete: async (k) => void data.delete(k),
  }
}

/** a Jira that answers mypermissions with what `perms` says, and records the calls */
function fakeJira(perms, { failAgentKey = false } = {}) {
  const calls = []
  const jira = async (path) => {
    calls.push(path)
    if (failAgentKey && path.includes('SERVICEDESK_AGENT')) return { ok: false, status: 400, json: async () => ({}) }
    const keys = new URL(`https://x${path}`).searchParams.get('permissions').split(',')
    return { ok: true, status: 200, json: async () => ({ permissions: Object.fromEntries(keys.map((k) => [k, { key: k, havePermission: !!perms[k] }])) }) }
  }
  return { jira, calls }
}

const queueReq = (payload) => ({ payload, context: { extension: { type: 'jiraServiceManagement:queuePage', project: { key: 'FAC' } } } })

test('the sample office passes its own checks', () => {
  const r = checkPlan(copyPlan(SAMPLE_PLAN))
  assert.equal(r.error, undefined)
  assert.equal(r.plan.rooms.length, 17)
  assert.equal(r.plan.openings.length, 16)
})

test('checkPlan keeps a small one-floor office and drops doors with no wall', () => {
  const p = small()
  p.openings.push({ floor: 1, axis: 'z', x: 12, z: 8, width: 1 })
  const r = checkPlan(p)
  assert.equal(r.error, undefined)
  assert.equal(r.plan.rooms.length, 4)
  assert.deepEqual(r.plan.openings, [{ floor: 1, axis: 'x', x: 2.5, z: 9, width: 1.5 }])
})

test('checkPlan says what is wrong, in words', () => {
  const bad = (f) => {
    const p = small()
    f(p)
    return checkPlan(p).error
  }
  assert.equal(bad((p) => (p.building = '  ')), 'Give the building a name.')
  assert.match(bad((p) => (p.planW = 200)), /between 6 and 80 metres/)
  assert.equal(bad((p) => (p.rooms[1].x0 = 4)), 'Desks overlaps Kitchen.')
  assert.equal(bad((p) => (p.rooms[1].x1 = 15)), 'Desks reaches outside the footprint.')
  assert.equal(bad((p) => (p.rooms[0].kind = 'pool')), 'Pick what kind of room Kitchen is.')
  assert.equal(bad((p) => (p.rooms[0].floor = 2)), "Kitchen is on a floor the plan doesn't have.")
  assert.equal(bad((p) => (p.rooms[0].id = 'l1-kitchen" OR project = HR')), "Kitchen has a room id Office Map can't use.")
  assert.equal(bad((p) => (p.rooms[0].id = 'l2-kitchen')), "Kitchen has a room id Office Map can't use.")
  assert.equal(bad((p) => (p.rooms = [])), 'Draw at least one room.')
  assert.equal(bad((p) => (p.floors = [{ id: 2, name: 'Upstairs' }])), 'Floors are numbered 1, then 2.')
  assert.equal(checkPlan(null).error, 'There is no plan to save.')
})

test('roomIdFor makes a JQL-safe id from the name, unique on the plan', () => {
  assert.equal(roomIdFor('Meeting room 2', 1, []), 'l1-meeting-room-2')
  assert.equal(roomIdFor('Café & Bar!', 2, []), 'l2-cafe-bar')
  assert.equal(roomIdFor('Kitchen', 1, ['l1-kitchen', 'l1-kitchen-2']), 'l1-kitchen-3')
  assert.equal(roomIdFor('***', 1, []), 'l1-room')
})

test('only admins and agents can save; the plan is checked again on the server', async () => {
  const kvs = memoryKvs()
  const customer = officePlanStore(kvs, fakeJira({}).jira)
  await assert.rejects(customer.saveOfficePlan(queueReq({ plan: small() })), /Only a Jira admin or one of this project's agents/)
  assert.equal(kvs.data.size, 0)

  const agent = officePlanStore(kvs, fakeJira({ SERVICEDESK_AGENT: true }).jira, () => new Date('2026-12-04T01:00:00Z'))
  assert.deepEqual(await agent.officePlanAccess(queueReq()), { admin: false, agent: true, canEdit: true })
  const bad = small()
  bad.rooms[1].x0 = 4
  await assert.rejects(agent.saveOfficePlan(queueReq({ plan: bad })), /Desks overlaps Kitchen/)
  const saved = await agent.saveOfficePlan(queueReq({ plan: small() }))
  assert.equal(saved.savedAt, '2026-12-04T01:00:00.000Z')
  assert.equal(kvs.data.get(PLAN_KEY).building, 'Mill Street office')
  assert.equal((await agent.getOfficePlan()).plan.rooms.length, 4)

  await agent.resetOfficePlan(queueReq())
  assert.equal(kvs.data.size, 0)
  assert.deepEqual(await agent.getOfficePlan(), { plan: null, savedAt: null })
})

test('saving is refused outside the queue page, whoever asks', async () => {
  const s = officePlanStore(memoryKvs(), fakeJira({ ADMINISTER: true }).jira)
  await assert.rejects(s.saveOfficePlan({ payload: { plan: small() }, context: { extension: { type: 'macro' } } }), /Only a Jira admin/)
})

test('a site without JSM still lets a Jira admin in', async () => {
  const { jira, calls } = fakeJira({ ADMINISTER: true }, { failAgentKey: true })
  const s = officePlanStore(memoryKvs(), jira)
  assert.deepEqual(await s.officePlanAccess(queueReq()), { admin: true, agent: false, canEdit: true })
  assert.equal(calls.length, 2)
})

test('a broken plan in storage falls back to the sample office', async () => {
  const kvs = memoryKvs()
  await kvs.set(PLAN_KEY, { building: 'x' })
  assert.equal(await readPlan(kvs), null)
})

test('the backend and the page both switch to a saved plan, and back', () => {
  const plan = checkPlan(small()).plan
  setOffice(plan)
  page.setOffice(plan)
  try {
    assert.deepEqual(ROOMS.map((r) => r.id), ['l1-kitchen', 'l1-desks', 'l1-meeting-room-1', 'l1-toilets'])
    assert.deepEqual(roomsIn('the toilets').map((r) => r.id), ['l1-toilets'])
    assert.equal(page.PLAN_W, 14)
    assert.deepEqual(page.FLOORS, [1])
    assert.equal(page.FLOOR_NAMES[1], 'Ground floor')
    assert.equal(page.OFFICE_SOURCE, 'saved')
    // a request pinned in a room the plan no longer has reads as "No location yet"
    assert.equal(parseLocation({ roomId: 'l1-harbour', x: 16, z: 2 }), null)
    assert.deepEqual(parseLocation({ roomId: 'l1-toilets', x: 6, z: 7 }), { roomId: 'l1-toilets', x: 6, z: 7 })
  } finally {
    setOffice(null)
    page.setOffice(null)
  }
  assert.equal(ROOMS.length, 17)
  assert.equal(page.ROOMS.length, 17)
  assert.equal(page.FLOOR_NAMES[2], 'Level 2')
  assert.equal(page.OFFICE_SOURCE, 'sample')
})
