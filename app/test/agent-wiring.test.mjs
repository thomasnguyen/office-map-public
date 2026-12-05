// Lane 45: the help center spot that arrives after the agent placed by text, and the queue page's live wiring.
import test from 'node:test'
import assert from 'node:assert/strict'
import { APP_PROPERTY_KEY, LOCATION_PROPERTY } from '../shared/portal.js'
import { copySpot } from '../src/portal.js'

function propertyJira({ panel, location, appearsAfter = 0 }) {
  const calls = []
  let reads = 0
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET' })
    if (path === `/rest/api/3/issue/10500/properties/${APP_PROPERTY_KEY}`) {
      if (panel === undefined || reads++ < appearsAfter) return res(404, {})
      return res(200, { key: APP_PROPERTY_KEY, value: panel })
    }
    if (path === `/rest/api/3/issue/10500/properties/${LOCATION_PROPERTY}`) {
      if (init.method === 'PUT') return (location = JSON.parse(init.body)), res(201, {})
      return location ? res(200, { value: location }) : res(404, {})
    }
    return res(404, {})
  }
  return { jira, calls, get location() { return location }, set location(v) { location = v } }
}
const created = () => ({ eventType: 'avi:jira:created:issue', issue: { id: '10500', key: 'FAC-500', fields: { project: { key: 'FAC', projectTypeKey: 'service_desk' } } } })
const PANEL = { officeMap: { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5, category: 'plumbing' } }
const AGENT = { roomId: 'l2-bath', x: 10, z: 9, placedBy: 'agent', reason: 'said "upstairs" and "sink"' }

test("a help center spot that lands after the agent placed by text replaces the agent's spot", async () => {
  const fake = propertyJira({ panel: PANEL, appearsAfter: 3 })
  const place = async () => ((fake.location = AGENT), { placed: true, key: 'FAC-500', roomId: 'l2-bath' })
  const r = await copySpot(fake.jira, { tries: 3, delayMs: 1, lateDelayMs: 1, place, isFacilities: async () => true })(created())
  assert.equal(r.copied, true)
  assert.equal(r.late, true)
  assert.deepEqual(fake.location, { roomId: 'l1-kitchen', x: 2.5, z: 1.5 })
  assert.equal(r.replaced.placedBy, 'agent')
})

test("a late help center spot never replaces a spot a person placed", async () => {
  const fake = propertyJira({ panel: PANEL, appearsAfter: 3 })
  // the agent placed, then facilities dragged it by hand before the panel's property came
  const place = async () => ((fake.location = { roomId: 'l2-board', x: 16, z: 3 }), { placed: true })
  const r = await copySpot(fake.jira, { tries: 3, delayMs: 1, lateDelayMs: 1, place, isFacilities: async () => true })(created())
  assert.equal(r.copied, false)
  assert.deepEqual(fake.location, { roomId: 'l2-board', x: 16, z: 3 })
  assert.equal(fake.calls.filter((c) => c.method === 'PUT').length, 0)
})

test('the panel spot found in time still overwrites an agent spot but never a person\'s', async () => {
  const agent = propertyJira({ panel: PANEL, location: AGENT })
  assert.equal((await copySpot(agent.jira, { delayMs: 1 })(created())).copied, true)
  const person = propertyJira({ panel: PANEL, location: { roomId: 'l2-board', x: 16, z: 3 } })
  assert.equal((await copySpot(person.jira, { delayMs: 1 })(created())).copied, false)
})

// ---------- the queue page's side (static/office-map/src/agent/rules.ts, data/jira.ts) ----------
const { arrivals, isRepeat, tourStops } = await import('../static/office-map/src/agent/rules.ts')
const { agentPlaced, spotOf, adfText } = await import('../static/office-map/src/data/jira.ts')

test('the live check lands only what the agent just pinned, and reloads for any new request', () => {
  const shown = [{ key: 'FAC-1', roomId: 'l1-kitchen' }, { key: 'FAC-2', roomId: null }]
  const agent = { reason: 'The request says sink: upstairs.' }
  assert.deepEqual(arrivals(shown, [{ key: 'FAC-1', roomId: 'l1-kitchen', agent: null }]), { reload: false, lands: [] })
  // FAC-2 was waiting with no spot; the agent pinned it a few seconds later
  const r = arrivals(shown, [{ key: 'FAC-2', roomId: 'l2-bath', agent }])
  assert.equal(r.reload, true)
  assert.deepEqual(r.lands.map((x) => x.key), ['FAC-2'])
  // a brand-new request with no spot yet: shown, nothing lands
  assert.deepEqual(arrivals(shown, [{ key: 'FAC-3', roomId: null, agent: null }]), { reload: true, lands: [] })
  // an agent pin already on the page doesn't land again
  assert.deepEqual(arrivals([{ key: 'FAC-4', roomId: 'l2-bath' }], [{ key: 'FAC-4', roomId: 'l2-bath', agent }]).lands, [])
})

test('repeat uses the insights rule: this room, this kind', () => {
  const insights = [{ id: 'l2-bath:plumbing', room: { id: 'l2-bath' }, category: 'plumbing', stacked: { room: { id: 'l1-bath' } } }]
  assert.equal(isRepeat(insights, { roomId: 'l2-bath', category: 'plumbing' }), true)
  assert.equal(isRepeat(insights, { roomId: 'l2-bath', category: 'hvac' }), false)
  assert.equal(isRepeat(insights, { roomId: 'l1-bath', category: 'plumbing' }), false)
})

test("the chat tours the rooms an answer names, repeat problem first, no repeats, at most 4", () => {
  const tickets = [{ key: 'FAC-10', roomId: 'l2-open' }, { key: 'FAC-11', roomId: 'l2-bath' }, { key: 'FAC-12', roomId: 'l2-board' }]
  const insights = [{ id: 'l2-bath:plumbing', room: { id: 'l2-bath' }, category: 'plumbing', stacked: { room: { id: 'l1-bath' } } }]
  const reply = {
    actions: [{ key: 'get-open-requests' }, { key: 'get-repeat-problems' }],
    cards: [
      { type: 'requests', requests: tickets.map((t) => ({ key: t.key })) },
      { type: 'insights', insights: [{ id: 'l2-bath:plumbing' }] },
    ],
  }
  assert.deepEqual(tourStops(reply, tickets, insights), ['l2-bath', 'l1-bath', 'l2-open', 'l2-board'])
  assert.deepEqual(tourStops({ actions: [{ key: 'get-room-notes' }], cards: reply.cards }, tickets, insights), [])
})

test("an agent's spot gives way to the help center panel's; a person's never does", () => {
  const panel = { officeMap: { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5 } }
  const props = (loc) => ({ 'officeMap.location': loc, [APP_PROPERTY_KEY]: panel })
  assert.equal(spotOf(props({ roomId: 'l2-bath', x: 10, z: 9, placedBy: 'agent' })).roomId, 'l1-kitchen')
  assert.equal(spotOf(props({ roomId: 'l2-board', x: 16, z: 3 })).roomId, 'l2-board')
  assert.deepEqual(agentPlaced({ placedBy: 'agent', reason: 'x' }), { reason: 'x' })
  assert.equal(agentPlaced({ roomId: 'a' }), null)
  assert.equal(adfText({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '7th plumbing request. (Office Map agent)' }] }] }), '7th plumbing request. (Office Map agent)')
})
