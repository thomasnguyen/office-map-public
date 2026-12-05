// Brief 43: the agent places a request with no spot by its words, on a fake Jira. Never overwrites a spot;
// a repeat problem gets one hedged internal comment; no match means no pin and no comment.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { placeOnMap, repeatComment } from '../src/placeOnMap.js'
import { copySpot } from '../src/portal.js'
import { LOCATION_PROPERTY, APP_PROPERTY_KEY } from '../shared/portal.js'

const NOW = Date.parse('2026-12-05T10:00:00Z')
const daysAgo = (d) => new Date(NOW - d * 86_400_000).toISOString()

function fakeJira({ summary, location = null, others = [] }) {
  const calls = []
  let spot = location
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => (body === undefined ? '' : JSON.stringify(body)) })
  const jira = async (path, init = {}) => {
    const method = init.method ?? 'GET'
    calls.push({ path, method, body: init.body ? JSON.parse(init.body) : undefined })
    if (path.startsWith('/rest/api/3/issue/FAC-900?') || path.startsWith('/rest/api/3/issue/10900?'))
      return res(200, { id: '10900', key: 'FAC-900', fields: { summary, project: { key: 'FAC' }, issuetype: { name: 'Service request' }, created: daysAgo(0) }, properties: spot ? { [LOCATION_PROPERTY]: spot } : {} })
    if (path === `/rest/api/3/issue/FAC-900/properties/${LOCATION_PROPERTY}`) {
      if (method === 'PUT') return (spot = JSON.parse(init.body)), res(201)
      return spot ? res(200, { value: spot }) : res(404, {})
    }
    if (path === '/rest/api/3/search/jql') return res(200, { issues: others, isLast: true })
    if (path === '/rest/api/3/issue/FAC-900/comment') return res(201, { id: '1' })
    if (path === `/rest/api/3/issue/10900/properties/${APP_PROPERTY_KEY}`) return res(404, {})
    return res(404, {})
  }
  return { jira, calls, get spot() { return spot } }
}

const other = (key, roomId, summary, d) => ({ key, fields: { summary, created: daysAgo(d), issuetype: { name: 'Service request' } }, properties: { [LOCATION_PROPERTY]: { roomId, x: 1, z: 1 } } })
const PLUMBING_HISTORY = [other('FAC-801', 'l2-bath', 'Toilet blocked', 20), other('FAC-802', 'l2-bath', 'Tap dripping', 50), other('FAC-803', 'l1-bath', 'Sink leaking', 30)]

test('places "the sink upstairs is leaking again" in Level 2 Bathrooms, marked placedBy agent, with a land cue', async () => {
  const fake = fakeJira({ summary: 'Sample: the sink upstairs is leaking again' })
  const r = await placeOnMap({ jira: fake.jira, now: NOW })({ issue: 'FAC-900' })
  assert.equal(r.placed, true)
  assert.equal(fake.spot.roomId, 'l2-bath')
  assert.equal(fake.spot.placedBy, 'agent')
  assert.match(fake.spot.reason, /sink/)
  assert.deepEqual([fake.spot.x, fake.spot.z], [11.75, 10])
  assert.deepEqual(r.cue, { kind: 'land', key: 'FAC-900', roomId: 'l2-bath', floor: 2, repeat: false })
  assert.equal(fake.calls.filter((c) => c.path.endsWith('/comment')).length, 0)
})

test('the 3rd plumbing request in a room gets one internal, hedged comment about the bathrooms below', async () => {
  const fake = fakeJira({ summary: 'Sample: the sink upstairs is leaking again', others: PLUMBING_HISTORY })
  const r = await placeOnMap({ jira: fake.jira, now: NOW })({ issue: 'FAC-900' })
  assert.equal(r.repeat, true)
  assert.equal(r.cue.repeat, true)
  const posts = fake.calls.filter((c) => c.path.endsWith('/comment'))
  assert.equal(posts.length, 1)
  assert.deepEqual(posts[0].body.properties, [{ key: 'sd.public.comment', value: { internal: true } }])
  assert.match(r.comment, /^3rd plumbing request in Level 2 Bathrooms in 90 days\./)
  assert.match(r.comment, /may be one problem/)
  assert.doesNotMatch(r.comment, /\b(is|are) (one problem|caused)/)
})

test('never overwrites a spot that is already there, and writes nothing', async () => {
  const fake = fakeJira({ summary: 'the sink upstairs is leaking', location: { roomId: 'l1-kitchen', x: 2, z: 2 } })
  const r = await placeOnMap({ jira: fake.jira, now: NOW })({ issue: 'FAC-900' })
  assert.deepEqual([r.placed, r.why], [false, 'already has a spot'])
  assert.deepEqual(fake.spot, { roomId: 'l1-kitchen', x: 2, z: 2 })
  assert.equal(fake.calls.filter((c) => c.method !== 'GET' && c.path !== '/rest/api/3/search/jql').length, 0)
})

test('no match: no pin and no comment', async () => {
  const fake = fakeJira({ summary: 'the bathroom tap is dripping', others: PLUMBING_HISTORY })
  const r = await placeOnMap({ jira: fake.jira, now: NOW })({ issue: 'FAC-900' })
  assert.deepEqual([r.placed, r.why], [false, 'no room matched'])
  assert.equal(fake.calls.filter((c) => c.method !== 'GET').length, 0)
})

test('the create trigger places a request with no help center spot, in a Facilities project only', async () => {
  const fake = fakeJira({ summary: 'the sink upstairs is leaking again' })
  const place = (args) => placeOnMap({ jira: fake.jira, now: NOW })(args)
  const event = (key) => ({ issue: { id: '10900', key: 'FAC-900', fields: { project: { key, name: key === 'FAC' ? 'Facilities' : 'HR', projectTypeKey: 'service_desk' } } } })
  const isFacilities = async (p) => p.key === 'FAC'
  const hr = await copySpot(fake.jira, { tries: 1, delayMs: 1, place, isFacilities })(event('HR'))
  assert.equal(hr.placed, undefined)
  assert.equal(fake.spot, null)
  const fac = await copySpot(fake.jira, { tries: 2, delayMs: 1, place, isFacilities })(event('FAC'))
  assert.equal(fac.placed.placed, true)
  assert.equal(fake.spot.roomId, 'l2-bath')
})

test('repeatComment without a stacked room quotes the hint, never a cause', () => {
  const insight = { room: { id: 'l1-harbour', floor: 1, name: 'Harbour', kind: 'meeting' }, category: 'hvac', count: 4, stacked: null, hint: "Worth checking the room's air supply and thermostat zone." }
  assert.equal(repeatComment(insight), "4th heating & cooling request in Level 1 Harbour in 90 days. Worth checking the room's air supply and thermostat zone. (Office Map agent)")
})

test('manifest: place-on-map is an UPDATE action on the agent, with the new starter', () => {
  const m = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8')
  assert.match(m, /- key: place-on-map\n\s+name: [^\n]+\n\s+function: fn-place-on-map\n\s+actionVerb: UPDATE/)
  assert.match(m, /actions:[\s\S]*?- place-on-map/)
  assert.match(m, /- What's going on upstairs\?/)
  assert.match(m, /- key: fn-place-on-map\n\s+handler: index\.rovoPlaceOnMap/)
})
