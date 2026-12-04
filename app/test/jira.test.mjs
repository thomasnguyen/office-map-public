// Unit tests for the Jira side of the map: the JQL search, the request -> pin mapping and the
// officeMap.location property read/write. A fake Jira stands in for the Forge bridge's requestJira.
// Runs on Node 24, which strips TypeScript types itself:  npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  LOCATION_PROPERTY, fetchRequests, guessCategory, issueToTicket, parseLocation, propertyPath,
  readLocation, requestsJql, saveLocation, searchBody, statusOf,
} from '../static/office-map/src/data/jira.ts'
import { APP_PROPERTY_KEY } from '../shared/portal.js'

const NOW = Date.parse('2026-12-03T12:00:00Z')

/** A tiny Jira: issues with properties, the enhanced search and the issue property endpoints. */
function fakeJira({ issues, honourProperties = true, pageSize = 100, failSearch, failPut } = {}) {
  const props = new Map(issues.map((i) => [i.key, i.location]))
  const calls = []
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const fetch = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    if (path === '/rest/api/3/search/jql') {
      if (failSearch) return res(failSearch, { errorMessages: ['The value \'FAC\' does not exist for the field \'project\'.'] })
      const body = JSON.parse(init.body)
      const start = body.nextPageToken ? Number(body.nextPageToken) : 0
      const page = issues.slice(start, start + pageSize).map((i) => ({
        key: i.key,
        fields: i.fields,
        ...(honourProperties ? { properties: props.get(i.key) === undefined ? {} : { [LOCATION_PROPERTY]: props.get(i.key) } } : {}),
      }))
      const end = start + pageSize >= issues.length
      return res(200, { issues: page, isLast: end, ...(end ? {} : { nextPageToken: String(start + pageSize) }) })
    }
    const m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/properties\/([^/]+)$/)
    if (m) {
      const key = decodeURIComponent(m[1])
      assert.equal(decodeURIComponent(m[2]), LOCATION_PROPERTY)
      if (init.method === 'PUT') {
        if (failPut) return res(failPut, { errorMessages: ['You do not have permission to edit issue properties.'] })
        const existed = props.get(key) !== undefined
        props.set(key, JSON.parse(init.body))
        return res(existed ? 200 : 201, {})
      }
      const v = props.get(key)
      return v === undefined ? res(404, { errorMessages: ['not found'] }) : res(200, { key: LOCATION_PROPERTY, value: v })
    }
    return res(404, {})
  }
  return { fetch, calls, props }
}

const issue = (key, summary, statusName, cat, created, location) => ({
  key,
  location,
  fields: {
    summary,
    status: { name: statusName, statusCategory: { key: cat } },
    created,
    reporter: { displayName: 'Priya N.' },
    issuetype: { name: 'Report a maintenance issue' },
  },
})

const SITE = [
  issue('FAC-3', 'Harbour is freezing again', 'Waiting for support', 'new', '2026-12-02T09:00:00.000+0000', { roomId: 'l1-harbour', x: 17.5, z: 2 }),
  issue('FAC-2', 'Toilet 2 blocked', 'In progress', 'indeterminate', '2026-11-26T09:00:00.000+0000', undefined),
  issue('FAC-1', 'Lounge sofa has a stain', 'Resolved', 'done', '2026-11-01T09:00:00.000+0000', { roomId: 'l2-lounge', x: 3, z: 2.2 }),
]

test('JQL reads one project, newest first, and refuses anything that is not a project key', () => {
  assert.equal(requestsJql('FAC'), 'project = "FAC" ORDER BY created DESC')
  assert.throws(() => requestsJql('FAC" OR project = "HR'))
  assert.throws(() => requestsJql('fac'))
  const body = searchBody('FAC', 'tok')
  assert.deepEqual(body.properties, ['officeMap.location', 'officeMap.sample', APP_PROPERTY_KEY])
  assert.deepEqual(body.fields, ['summary', 'status', 'created', 'reporter', 'issuetype'])
  assert.equal(body.nextPageToken, 'tok')
  assert.equal('nextPageToken' in searchBody('FAC'), false)
})

test('property path is the issue property endpoint, key escaped', () => {
  assert.equal(propertyPath('FAC-12'), '/rest/api/3/issue/FAC-12/properties/officeMap.location')
  assert.equal(propertyPath('FAC/../x'), '/rest/api/3/issue/FAC%2F..%2Fx/properties/officeMap.location')
})

test('JSM status categories map to the three map states; the pill keeps Jira\'s own name', () => {
  assert.equal(statusOf({ statusCategory: { key: 'new' } }), 'open')
  assert.equal(statusOf({ statusCategory: { key: 'indeterminate' } }), 'progress')
  assert.equal(statusOf({ statusCategory: { key: 'done' } }), 'done')
  assert.equal(statusOf(undefined), 'open')
  const t = issueToTicket(SITE[1], NOW, null)
  assert.equal(t.statusName, 'In progress')
  assert.equal(t.status, 'progress')
})

test('a stored spot is used only if the room exists and x, z are numbers', () => {
  assert.deepEqual(parseLocation({ roomId: 'l1-harbour', x: 1, z: 2 }), { roomId: 'l1-harbour', x: 1, z: 2 })
  assert.equal(parseLocation({ roomId: 'no-such-room', x: 1, z: 2 }), null)
  assert.equal(parseLocation({ roomId: 'l1-harbour', x: '1', z: 2 }), null)
  assert.equal(parseLocation({ roomId: 'l1-harbour', x: NaN, z: 2 }), null)
  assert.equal(parseLocation(null), null)
  assert.equal(parseLocation('l1-harbour'), null)
})

test('pin colour guess from the words; unknown words are Other', () => {
  assert.equal(guessCategory('Harbour is freezing again'), 'hvac')
  assert.equal(guessCategory('Toilet 2 blocked'), 'plumbing')
  assert.equal(guessCategory("Summit screen won't pick up HDMI"), 'av')
  assert.equal(guessCategory('Light flickering above pod 3'), 'electrical')
  assert.equal(guessCategory('Lounge sofa has a big stain'), 'cleaning')
  assert.equal(guessCategory('Desk 2.14 wobbles'), 'furniture')
  assert.equal(guessCategory('Request a move'), 'other')
})

test('requests from the search become tickets with their spots; no spot means "Place on map"', async () => {
  const jira = fakeJira({ issues: SITE })
  const tickets = await fetchRequests(jira.fetch, 'FAC', NOW)
  assert.equal(jira.calls.length, 1, 'one search call, spots came back with it')
  assert.deepEqual(jira.calls[0].body.properties, ['officeMap.location', 'officeMap.sample', APP_PROPERTY_KEY])
  assert.deepEqual(tickets.map((t) => t.key), ['FAC-3', 'FAC-2', 'FAC-1'])
  const [a, b, c] = tickets
  assert.deepEqual([a.roomId, a.x, a.z], ['l1-harbour', 17.5, 2])
  assert.deepEqual([b.roomId, b.x, b.z], [null, null, null])
  assert.deepEqual([c.roomId, c.status, c.statusName], ['l2-lounge', 'done', 'Resolved'])
  assert.equal(a.daysAgo, 1)
  assert.equal(b.daysAgo, 7)
  assert.equal(a.reporter, 'Priya N.')
})

test('pages through the search with nextPageToken', async () => {
  const many = Array.from({ length: 230 }, (_, i) => issue(`FAC-${i + 1}`, 'Desk wobbles', 'Waiting for support', 'new', '2026-12-01T00:00:00.000+0000', undefined))
  const jira = fakeJira({ issues: many })
  const tickets = await fetchRequests(jira.fetch, 'FAC', NOW)
  assert.equal(tickets.length, 230)
  assert.deepEqual(jira.calls.map((c) => c.body?.nextPageToken), [undefined, '100', '200'])
})

test('if Jira ignores `properties` in the search, each spot is read from the issue', async () => {
  const jira = fakeJira({ issues: SITE, honourProperties: false })
  const tickets = await fetchRequests(jira.fetch, 'FAC', NOW)
  assert.equal(jira.calls.length, 4, 'search + one property read per request')
  assert.deepEqual(tickets.map((t) => t.roomId), ['l1-harbour', null, 'l2-lounge'])
  assert.equal(await readLocation(jira.fetch, 'FAC-2'), null, '404 is "no spot"')
})

test('placing writes officeMap.location, and the next load (a reload) shows the pin', async () => {
  const jira = fakeJira({ issues: SITE })
  const saved = await saveLocation(jira.fetch, 'FAC-2', { roomId: 'l2-bath', x: 11.43219, z: 10.9 })
  assert.deepEqual(saved, { roomId: 'l2-bath', x: 11.43, z: 10.9 })
  const put = jira.calls.at(-1)
  assert.equal(put.method, 'PUT')
  assert.equal(put.path, '/rest/api/3/issue/FAC-2/properties/officeMap.location')
  assert.deepEqual(put.body, { roomId: 'l2-bath', x: 11.43, z: 10.9 })
  const after = await fetchRequests(jira.fetch, 'FAC', NOW)
  assert.deepEqual(after.find((t) => t.key === 'FAC-2'), { ...issueToTicket(SITE[1], NOW, saved) })
  assert.equal(after.find((t) => t.key === 'FAC-2').roomId, 'l2-bath')
})

test('a spot outside the plan is refused before any call', async () => {
  const jira = fakeJira({ issues: SITE })
  await assert.rejects(saveLocation(jira.fetch, 'FAC-2', { roomId: 'roof', x: 1, z: 1 }), /not a spot on the map/)
  assert.equal(jira.calls.length, 0)
})

test('Jira errors come back in words, with the HTTP status', async () => {
  await assert.rejects(fetchRequests(fakeJira({ issues: SITE, failSearch: 400 }).fetch, 'FAC'), (e) => {
    assert.equal(e.status, 400)
    assert.match(e.message, /Searching FAC requests failed \(HTTP 400\): The value 'FAC' does not exist/)
    return true
  })
  await assert.rejects(saveLocation(fakeJira({ issues: SITE, failPut: 403 }).fetch, 'FAC-2', { roomId: 'l2-bath', x: 1, z: 1 }), /HTTP 403\): You do not have permission/)
})
