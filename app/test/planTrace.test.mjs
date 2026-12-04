// Brief 20, the floor plan reader: the reply clean-up (shared/planTrace.js), the repair try, the proxy adapter
// and the queue's resolvers (src/planTrace.js), and the builder's merge (builder/model.ts withTrace). The mock
// adapter stands in for the model; nothing here touches a network.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkPlan, SAMPLE_PLAN, copyPlan } from '../shared/plan.js'
import { jsonIn, kindFor, mockAdapter, readReply, traceImage, traceRooms } from '../shared/planTrace.js'
import { checkTraceRequest, completionsUrl, planTrace, proxyAdapter, proxyFromEnv } from '../src/planTrace.js'
import { RECORDED } from '../shared/planTraceRecorded.js'
import { withTrace } from '../static/office-map/src/builder/model.ts'

const PNG = 'data:image/png;base64,iVBORw0KGgo='
const room = (name, box, kind = '') => ({ name, kind, box })
const read = (rooms, doors = [], front = null) => ({ isPlan: true, why: '', rooms, doors, front })

test('a reply in code fences with a trailing comma still parses', () => {
  assert.deepEqual(jsonIn('Sure!\n```json\n{"rooms": [1, 2,],}\n```'), { rooms: [1, 2] })
  const r = readReply('```{"is_floor_plan": true, "rooms": [{"name": "Kitchen", "kind": "kitchen", "box": [0, 0, 500, 500]}], "doors": [["Kitchen", "Hall"]], "front_door": {"room": "Kitchen", "side": "Bottom"}}```')
  assert.ok(r.ok)
  assert.equal(r.read.rooms[0].name, 'Kitchen')
  assert.deepEqual(r.read.front, { room: 'Kitchen', side: 's' })
  assert.equal(readReply('no json here').ok, false)
  assert.equal(readReply('{"is_floor_plan": true, "rooms": []}').ok, false)
})

test('duplicates, the box around the whole building and outdoor spaces are dropped; overlaps are trimmed', () => {
  const t = traceRooms(
    read([
      room('Whole floor', [0, 0, 1000, 600]),
      room('Kitchen', [0, 0, 300, 600]),
      room('Kitchen', [2, 1, 301, 600]),
      room('Open office', [250, 0, 1000, 600]),
      room('Balcony', [1000, 0, 1000, 600]),
      room('Terrace', [0, 600, 1000, 800]),
    ]),
    { floor: 1, planW: 20, width: 1000, height: 1000 },
  )
  assert.deepEqual(
    t.rooms.map((r) => r.name),
    ['Kitchen', 'Open office'],
  )
  assert.ok(t.dropped.includes('Whole floor'))
  assert.ok(t.dropped.includes('Terrace'))
  // depth follows the drawing: 600 of 1000 grid units tall over 1000 wide, on a square picture
  assert.equal(t.planD, 12)
  const plan = { building: 'T', planW: t.planW, planD: t.planD, floors: [{ id: 1, name: 'L1' }], rooms: t.rooms, openings: t.openings }
  assert.equal(checkPlan(plan).error, undefined)
})

test('doors land on shared walls and the front door on the outside; kinds come from names first', () => {
  const t = traceRooms(read([room('Reception', [0, 0, 500, 500]), room('Meeting room 1', [500, 0, 1000, 500], 'kitchen'), room('Unlabelled', [0, 500, 1000, 1000], 'lounge')], [['Reception', 'Meeting room 1'], ['Reception', 'Nowhere']], { room: 'Reception', side: 'w' }), {
    floor: 2,
    planW: 10,
    planD: 10,
    width: 800,
    height: 800,
    taken: ['l1-reception'],
  })
  assert.deepEqual(
    t.rooms.map((r) => [r.id, r.kind]),
    [
      ['l2-reception', 'reception'],
      ['l2-meeting-room-1', 'meeting'],
      ['l2-unlabelled', 'lounge'],
    ],
  )
  assert.deepEqual(t.openings, [
    { floor: 2, axis: 'z', x: 5, z: 2.5, width: 1 },
    { floor: 2, axis: 'z', x: 0, z: 2.5, width: 1.2 },
  ])
  assert.equal(kindFor('Gents WC', 'meeting', 9), 'bath')
  assert.equal(kindFor('Room 7', '', 60), 'meeting')
  assert.equal(kindFor('Area B', '', 60), 'open')
})

test('a reply that does not parse gets one repair try, without guided JSON, with the reason', async () => {
  const good = '{"is_floor_plan": true, "rooms": [{"name": "Kitchen", "kind": "kitchen", "box": [0, 0, 500, 500]}], "doors": []}'
  const m = mockAdapter({ 'a.png': ['{"rooms": [', good] })
  const r = await traceImage(m, { dataUrl: PNG, name: 'a.png' })
  assert.ok(r.ok)
  assert.equal(r.tries, 2)
  assert.deepEqual(
    m.calls.map((c) => [c.guided, c.turns]),
    [
      [true, 1],
      [false, 3],
    ],
  )
  const refused = await traceImage(mockAdapter({}, { status: 401, text: '', error: 'Unauthorized' }), { dataUrl: PNG })
  assert.equal(refused.status, 'unavailable')
  const notPlan = await traceImage(mockAdapter({}, '{"is_floor_plan": false, "not_a_plan_reason": "It is a photo of a cat.", "rooms": []}'), { dataUrl: PNG })
  assert.equal(notPlan.status, 'unreadable')
  assert.equal(notPlan.message, 'It is a photo of a cat.')
})

test('the recorded replies the preview uses read back into plans that pass the check', async () => {
  assert.ok(Object.keys(RECORDED).length >= 3)
  for (const name of Object.keys(RECORDED)) {
    const r = await traceImage(mockAdapter(RECORDED), { dataUrl: PNG, name })
    assert.ok(r.ok, name)
    const t = traceRooms(r.read, { floor: 1, planW: 20, width: 900, height: 656 })
    assert.equal(checkPlan({ building: 'B', planW: t.planW, planD: t.planD, floors: [{ id: 1, name: 'L1' }], rooms: t.rooms, openings: t.openings }).error, undefined, name)
  }
})

test('the proxy adapter posts to /v1/chat/completions with the bearer token and keeps it out of errors', async () => {
  assert.equal(completionsUrl('https://x.workers.dev/v1/'), 'https://x.workers.dev/v1/chat/completions')
  assert.equal(completionsUrl('https://x.workers.dev'), 'https://x.workers.dev/v1/chat/completions')
  assert.equal(proxyFromEnv({}), null)
  const sent = []
  const fetchOk = async (url, init) => (sent.push({ url, init }), new Response(JSON.stringify({ choices: [{ message: { content: '{"rooms": []}' } }] }), { status: 200 }))
  const a = proxyAdapter({ url: 'https://p.example/v1', token: 'SECRET-T', model: 'm', fetch: fetchOk })
  const r = await a.complete({ messages: [{ role: 'user', content: 'hi' }], guided: true })
  assert.equal(r.text, '{"rooms": []}')
  assert.equal(sent[0].url, 'https://p.example/v1/chat/completions')
  assert.equal(sent[0].init.headers.authorization, 'Bearer SECRET-T')
  const body = JSON.parse(sent[0].init.body)
  assert.equal(body.response_format.type, 'json_schema')
  assert.equal(body.max_tokens, 4096)
  const echo = proxyAdapter({ url: 'https://p.example', token: 'SECRET-T', model: 'm', fetch: async () => new Response('bad token SECRET-T', { status: 401 }) })
  const e = await echo.complete({ messages: [], guided: false })
  assert.equal(e.status, 401)
  assert.ok(!e.error.includes('SECRET-T'))
})

function fakeKvs() {
  const m = new Map()
  return { m, get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k) }
}
const asAgent = async () => new Response(JSON.stringify({ permissions: { SERVICEDESK_AGENT: { havePermission: true } } }), { status: 200 })
const asCustomer = async () => new Response(JSON.stringify({ permissions: {} }), { status: 200 })
const req = (payload) => ({ payload, context: { accountId: 'acc-1', extension: { type: 'jiraServiceManagement:queuePage', project: { key: 'FAC' } } } })
const job = { image: PNG, width: 900, height: 656, planW: 20, planD: null, floor: 1, taken: [], name: 'harbourside-level-1.png' }

test('start, consume, status: a trace is queued, run by the consumer, and handed over once', async () => {
  const kvs = fakeKvs()
  const pushed = []
  const t = planTrace({ kvs, queue: { push: async (e) => void pushed.push(e) }, jiraAsUser: asAgent, provider: () => mockAdapter(RECORDED) })
  const started = await t.resolvers.startPlanTrace(req(job))
  assert.equal(started.state, 'running')
  assert.equal(pushed.length, 1)
  assert.ok(JSON.stringify(pushed[0]).length < 200 * 1024)
  assert.equal((await t.resolvers.planTraceStatus(req({ id: started.id }))).state, 'running')
  await t.consume(pushed[0])
  const done = await t.resolvers.planTraceStatus(req({ id: started.id }))
  assert.equal(done.state, 'done')
  assert.equal(done.traced.rooms.length, 9)
  assert.equal(done.by, undefined)
  assert.equal((await t.resolvers.planTraceStatus(req({ id: started.id }))).state, 'failed')
  assert.equal(kvs.m.size, 0)
})

test('only admins and agents may trace; no proxy configured says so; bad pictures are refused', async () => {
  const kvs = fakeKvs()
  const queue = { push: async () => {} }
  await assert.rejects(planTrace({ kvs, queue, jiraAsUser: asCustomer, provider: () => mockAdapter(RECORDED) }).resolvers.startPlanTrace(req(job)), /Only a Jira admin/)
  const off = await planTrace({ kvs, queue, jiraAsUser: asAgent, provider: () => null }).resolvers.startPlanTrace(req(job))
  assert.equal(off.status, 'unavailable')
  assert.match(checkTraceRequest({ ...job, image: 'data:image/gif;base64,AAAA' }).error, /PNG, JPEG or one-page PDF/)
  assert.match(checkTraceRequest({ ...job, image: `data:image/png;base64,${'A'.repeat(200_000)}` }).error, /too big/)
  assert.match(checkTraceRequest({ ...job, planW: 3 }).error, /width/)
})

test("withTrace replaces the traced floor's rooms and keeps the other floor", () => {
  const plan = copyPlan(SAMPLE_PLAN)
  const traced = { planW: 18, planD: 10, rooms: [{ id: 'l2-big-room', floor: 2, name: 'Big room', kind: 'open', x0: 0, z0: 0, x1: 18, z1: 10 }], openings: [], image: { x: 0, z: 0, w: 18, d: 10 }, dropped: [] }
  const next = withTrace(plan, 2, traced, 'level-2.png')
  assert.equal(next.rooms.filter((r) => r.floor === 2).length, 1)
  assert.equal(next.rooms.filter((r) => r.floor === 1).length, 9)
  // the footprint can't shrink past Level 1's rooms
  assert.deepEqual([next.planW, next.planD], [20, 12])
  assert.equal(checkPlan(next).error, undefined)
  const blank = withTrace({ building: '', planW: 20, planD: 12, floors: [{ id: 1, name: 'Ground floor' }], rooms: [], openings: [] }, 1, { ...traced, rooms: [{ ...traced.rooms[0], id: 'l1-big-room', floor: 1 }] }, 'mill_street-plan.pdf')
  assert.equal(blank.building, 'mill street plan')
  assert.deepEqual([blank.planW, blank.planD], [18, 10])
})
