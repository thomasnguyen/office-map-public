// The help center panel's backend (src/portal.js) and the shared helpers (shared/portal.js), on a fake
// Jira: the "already reported?" check reveals only what a customer may see, "Add me" adds only the
// caller and only to the request the check found, and the trigger copies the spot to officeMap.location.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  APP_PROPERTY_KEY, LOCATION_PROPERTY, SAMPLE_PROPERTY, categoryOfIssue, locationFromPanel, openInRoomJql, panelValue, parsePanelProperty,
} from '../shared/portal.js'
import { copySpot, portalResolvers } from '../src/portal.js'
import { fetchRequests } from '../static/office-map/src/data/jira.ts'

const ME = '557058:me-0001'
const CASSI = '557058:cassi-0002'

test('the panel property key is the app id from manifest.yml', () => {
  const m = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8').match(/ari:cloud:ecosystem::app\/([0-9a-f-]+)/)
  assert.equal(APP_PROPERTY_KEY, m[1])
})

test('panelValue rounds to centimetres and refuses spots off the plan or in unknown rooms', () => {
  assert.deepEqual(panelValue({ roomId: 'l1-kitchen', x: 2.3456, z: 1.004 }, 'plumbing'), { v: 1, roomId: 'l1-kitchen', x: 2.35, z: 1, category: 'plumbing' })
  assert.deepEqual(panelValue({ roomId: 'l2-board', x: 16, z: 3 }, null), { v: 1, roomId: 'l2-board', x: 16, z: 3 })
  assert.equal(panelValue({ roomId: 'l1-kitchen', x: 25, z: 1 }, 'plumbing'), null)
  assert.equal(panelValue({ roomId: 'l1-kitchen" OR project = HR', x: 1, z: 1 }, 'plumbing'), null)
  assert.equal(panelValue(null, 'plumbing'), null)
})

test('the panel property as JSM stored it on the demo site (FAC-307) reads back as the spot', () => {
  const stored = { fields: [{ key: 'officeMap', value: { v: 1, roomId: 'l1-kitchen', x: 2.11, z: 3.03, category: 'plumbing' } }], isValid: true }
  assert.deepEqual(parsePanelProperty(stored), { roomId: 'l1-kitchen', x: 2.11, z: 3.03, category: 'plumbing' })
  assert.deepEqual(locationFromPanel(stored), { roomId: 'l1-kitchen', x: 2.11, z: 3.03 })
})

test('the panel property is read back in every shape JSM might store it', () => {
  const value = { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5, category: 'plumbing' }
  const want = { roomId: 'l1-kitchen', x: 2.5, z: 1.5, category: 'plumbing' }
  assert.deepEqual(parsePanelProperty({ officeMap: value }), want)
  assert.deepEqual(parsePanelProperty([{ key: 'officeMap', value }]), want)
  assert.deepEqual(parsePanelProperty({ fields: [{ key: 'officeMap', value }] }), want)
  assert.deepEqual(parsePanelProperty(value), want)
  assert.equal(parsePanelProperty({ officeMap: { ...value, roomId: 'basement' } }), null)
  assert.equal(parsePanelProperty({ other: 1 }), null)
  assert.deepEqual(locationFromPanel({ officeMap: value }), { roomId: 'l1-kitchen', x: 2.5, z: 1.5 })
})

test('kind of problem: sample mark, then the panel, then the words', () => {
  assert.equal(categoryOfIssue({ fields: { summary: 'Kitchen tap drips' } }), 'plumbing')
  assert.equal(categoryOfIssue({ fields: { summary: 'Something odd' }, properties: { [APP_PROPERTY_KEY]: { officeMap: { roomId: 'l1-kitchen', x: 1, z: 1, category: 'electrical' } } } }), 'electrical')
  assert.equal(categoryOfIssue({ fields: { summary: 'Tap drips' }, properties: { [SAMPLE_PROPERTY]: { v: 1, category: 'cleaning' } } }), 'cleaning')
})

test('the JQL takes only a project key and a room id from the plan', () => {
  assert.equal(openInRoomJql('FAC', 'l1-kitchen'), 'project = "FAC" AND officeMapRoom = "l1-kitchen" AND statusCategory != Done ORDER BY created DESC')
  assert.throws(() => openInRoomJql('FAC', 'l1-kitchen" OR reporter = x'))
  assert.throws(() => openInRoomJql('fac" OR 1=1', 'l1-kitchen'))
})

test('the queue page shows a help center request at its panel spot before the trigger copies it', async () => {
  const issue = {
    key: 'FAC-9',
    fields: { summary: 'Light out', status: { name: 'Waiting for support', statusCategory: { key: 'new' } }, created: '2026-12-03T10:00:00Z', issuetype: { name: 'Report a maintenance issue' } },
    properties: { [APP_PROPERTY_KEY]: { officeMap: { v: 1, roomId: 'l2-board', x: 16.2, z: 3.1, category: 'av' } } },
  }
  const fetch = async () => ({ ok: true, status: 200, json: async () => ({ issues: [issue], isLast: true }), text: async () => '' })
  const [t] = await fetchRequests(fetch, 'FAC', Date.parse('2026-12-03T12:00:00Z'))
  assert.deepEqual([t.roomId, t.x, t.z, t.category], ['l2-board', 16.2, 3.1, 'av'])
})

/** A fake Jira for the resolver: one portal (id 5, FAC), open issues with spots, participants. */
function fakeJira({ issues, participants = {}, participantStatus = 200 }) {
  const calls = []
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    if (path === '/rest/servicedeskapi/servicedesk/5') return res(200, { id: '5', projectKey: 'FAC' })
    if (path === '/rest/api/3/search/jql') {
      const { jql } = JSON.parse(init.body)
      const room = jql.match(/officeMapRoom = "([^"]+)"/)[1]
      const project = jql.match(/project = "([^"]+)"/)[1]
      const hits = issues.filter((i) => i.project === project && i.open && i.properties[LOCATION_PROPERTY]?.roomId === room)
      return res(200, { issues: hits.map(({ key, fields, properties }) => ({ key, fields, properties })), isLast: true })
    }
    const p = path.match(/^\/rest\/servicedeskapi\/request\/([^/]+)\/participant/)
    if (p) {
      const key = decodeURIComponent(p[1])
      participants[key] ??= []
      if (init.method === 'POST') {
        if (participantStatus !== 200) return res(participantStatus, { errorMessage: 'nope' })
        participants[key].push(...JSON.parse(init.body).accountIds)
      }
      return res(200, { values: participants[key].map((accountId) => ({ accountId, displayName: `name of ${accountId}`, emailAddress: 'x@example.com' })), isLastPage: true })
    }
    return res(404, {})
  }
  return { jira, calls, participants }
}

const open = (key, summary, roomId, extra = {}) => ({
  key,
  project: 'FAC',
  open: true,
  fields: { summary, status: { name: 'Waiting for support' }, issuetype: { name: 'Report a maintenance issue' }, reporter: { accountId: CASSI, displayName: 'Cassi Owens', emailAddress: 'cassi@example.com' } },
  properties: { [LOCATION_PROPERTY]: { roomId, x: 2, z: 2 } },
  ...extra,
})

const ctx = (accountId = ME) => ({ accountId, extension: { type: 'jiraServiceManagement:portalRequestCreatePropertyPanel', portal: { id: 5 }, request: { typeId: 44 } } })

test('the check finds the open request of the same kind in the room, and reveals only key, summary, status and room', async () => {
  const { jira } = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen'), open('FAC-8', 'Kitchen light flickers', 'l1-kitchen'), open('FAC-9', 'Bathroom tap drips', 'l1-bath')] })
  const { portalCheck } = portalResolvers(jira)
  const r = await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'plumbing' }, context: ctx() })
  assert.deepEqual(r, { duplicate: { key: 'FAC-7', summary: 'Kitchen tap drips', status: 'Waiting for support', roomId: 'l1-kitchen', you: null, canJoin: true } })
  assert.ok(!JSON.stringify(r).includes('Cassi') && !JSON.stringify(r).includes(CASSI) && !JSON.stringify(r).includes('@'), 'nothing about the reporter')
  assert.deepEqual(await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'cleaning' }, context: ctx() }), { duplicate: null })
  assert.equal((await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'electrical' }, context: ctx() })).duplicate.key, 'FAC-8')
})

test('the check tells the caller about themselves only: reporter, participant, or logged out', async () => {
  const { jira } = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen')], participants: { 'FAC-7': [ME] } })
  const { portalCheck } = portalResolvers(jira)
  assert.equal((await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'plumbing' }, context: ctx() })).duplicate.you, 'participant')
  assert.equal((await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'plumbing' }, context: ctx(CASSI) })).duplicate.you, 'reporter')
  const anon = await portalCheck({ payload: { roomId: 'l1-kitchen', category: 'plumbing' }, context: { extension: { portal: { id: 5 } } } })
  assert.deepEqual([anon.duplicate.you, anon.duplicate.canJoin], [null, false])
})

test('the check refuses a room or kind that is not on the plan, and needs the portal from the context', async () => {
  const { jira, calls } = fakeJira({ issues: [] })
  const { portalCheck } = portalResolvers(jira)
  await assert.rejects(portalCheck({ payload: { roomId: 'l1-kitchen" OR project = HR', category: 'plumbing' }, context: ctx() }))
  await assert.rejects(portalCheck({ payload: { roomId: 'l1-kitchen', category: 'votes' }, context: ctx() }))
  await assert.rejects(portalCheck({ payload: { roomId: 'l1-kitchen', category: 'plumbing' }, context: { accountId: ME, extension: {} } }))
  assert.equal(calls.length, 0, 'no Jira call for a refused ask')
})

test('Add me adds the caller, and only the caller, as a request participant', async () => {
  const fake = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen')] })
  const { portalJoin } = portalResolvers(fake.jira)
  const r = await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-7', accountIds: ['someone-else'] }, context: ctx() })
  assert.deepEqual(r, { ok: true, key: 'FAC-7', added: true })
  const posts = fake.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/participant'))
  assert.deepEqual(posts.map((c) => [c.path, c.body]), [['/rest/servicedeskapi/request/FAC-7/participant', { accountIds: [ME] }]])
})

test('Add me refuses a request the check would not return for that room and kind', async () => {
  const fake = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen'), open('FAC-9', 'Bathroom tap drips', 'l1-bath')] })
  const { portalJoin } = portalResolvers(fake.jira)
  const other = await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-9' }, context: ctx() })
  assert.equal(other.ok, false)
  const done = await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-1' }, context: ctx() })
  assert.equal(done.ok, false)
  assert.equal(fake.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/participant')).length, 0)
})

test('Add me: logged out is refused, already on it sends nothing, a Jira refusal is reported', async () => {
  const fake = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen')], participants: { 'FAC-7': [ME] } })
  const { portalJoin } = portalResolvers(fake.jira)
  const anon = await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-7' }, context: { extension: { portal: { id: 5 } } } })
  assert.equal(anon.ok, false)
  assert.deepEqual(await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-7' }, context: ctx() }), { ok: true, key: 'FAC-7', already: 'participant' })
  assert.deepEqual(await portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-7' }, context: ctx(CASSI) }), { ok: true, key: 'FAC-7', already: 'reporter' })
  assert.equal(fake.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/participant')).length, 0)

  const refused = fakeJira({ issues: [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen')], participantStatus: 403 })
  const r = await portalResolvers(refused.jira).portalJoin({ payload: { roomId: 'l1-kitchen', category: 'plumbing', key: 'FAC-7' }, context: ctx() })
  assert.deepEqual(r, { ok: false, why: "Jira didn't add you to FAC-7 (HTTP 403)." })
})

/** Properties of one issue, for the trigger. `appearsAfter` 404s the panel property for that many reads. */
function propertyJira({ panel, location, appearsAfter = 0 }) {
  const calls = []
  let reads = 0
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    if (path === `/rest/api/3/issue/10500/properties/${APP_PROPERTY_KEY}`) {
      if (panel === undefined || reads++ < appearsAfter) return res(404, {})
      return res(200, { key: APP_PROPERTY_KEY, value: panel })
    }
    if (path === `/rest/api/3/issue/10500/properties/${LOCATION_PROPERTY}`) {
      if (init.method === 'PUT') {
        location = JSON.parse(init.body)
        return res(201, {})
      }
      return location ? res(200, { value: location }) : res(404, {})
    }
    return res(404, {})
  }
  return { jira, calls, get location() { return location } }
}

const created = (projectTypeKey = 'service_desk') => ({ eventType: 'avi:jira:created:issue', issue: { id: '10500', key: 'FAC-500', fields: { project: { key: 'FAC', projectTypeKey } } } })

test('the trigger copies the panel spot to officeMap.location, waiting for the property to land', async () => {
  const fake = propertyJira({ panel: { officeMap: { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5, category: 'plumbing' } }, appearsAfter: 2 })
  const r = await copySpot(fake.jira, { tries: 5, delayMs: 1 })(created())
  assert.deepEqual(r, { copied: true, value: { roomId: 'l1-kitchen', x: 2.5, z: 1.5 } })
  assert.deepEqual(fake.location, { roomId: 'l1-kitchen', x: 2.5, z: 1.5 })
})

test('the trigger never overwrites a spot, skips other project types, and gives up quietly without a panel property', async () => {
  const placed = propertyJira({ panel: { officeMap: { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5 } }, location: { roomId: 'l2-board', x: 16, z: 3 } })
  assert.equal((await copySpot(placed.jira, { delayMs: 1 })(created())).copied, false)
  assert.deepEqual(placed.location, { roomId: 'l2-board', x: 16, z: 3 })

  const software = propertyJira({ panel: { officeMap: { v: 1, roomId: 'l1-kitchen', x: 2.5, z: 1.5 } } })
  assert.equal((await copySpot(software.jira, { delayMs: 1 })(created('software'))).copied, false)
  assert.equal(software.calls.length, 0)

  const none = propertyJira({})
  assert.deepEqual(await copySpot(none.jira, { tries: 3, delayMs: 1 })(created()), { copied: false, why: 'no panel property' })
  assert.equal(none.calls.filter((c) => c.method === 'PUT').length, 0)
})

test('manifest: the help center panel has its own resolver, customers but not anonymous visitors, and the trigger', () => {
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8')
  const panel = manifest.match(/jiraServiceManagement:portalRequestCreatePropertyPanel:\n([\s\S]*?)\n  \S/)[1]
  assert.match(panel, /function: portal-resolver/)
  assert.match(panel, /- customer/)
  assert.doesNotMatch(panel, /anonymous/)
  assert.match(manifest, /- key: portal-resolver\n\s+handler: index\.portalHandler/)
  assert.match(manifest, /function: copy-spot\n\s+events:\n\s+- avi:jira:created:issue/)
})
