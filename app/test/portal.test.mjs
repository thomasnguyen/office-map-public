// The help center panel's backend (src/portal.js) and the shared helpers (shared/portal.js), on a fake
// Jira: the "already reported?" check reveals a request only to a caller who can already open it in the
// help center (asked as the caller), refuses by default otherwise, "Add me" adds only the caller, and the
// trigger copies the spot to officeMap.location.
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
  assert.equal(panelValue({ roomId: 'l1-kitchen', x: 25, z: 1 }, 'plumbing', { planW: 20, planD: 12 }), null)
  assert.equal(panelValue({ roomId: 'l1-kitchen', x: 95, z: 1 }, 'plumbing'), null)
  assert.deepEqual(panelValue({ roomId: 'l1-meeting-room-2', x: 31, z: 1 }, null, { planW: 40, planD: 20 }), { v: 1, roomId: 'l1-meeting-room-2', x: 31, z: 1 })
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

/**
 * A fake Jira for the resolver: portal 5 is FAC ("Facilities"), portal 1 is ITS ("IT Support").
 * `issues` are what the app's search sees. `sees` is what the caller can open in the help center
 * (asUser GET /request/{key}): a map key -> { serviceDeskId, statusCategory }, or a function that throws.
 */
function fakeJira({ issues, participants = {}, participantStatus = 200, sees = {}, listAfterAdd = true, mapped = {} }) {
  const calls = []
  const userCalls = []
  const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const DESKS = { 5: { id: '5', projectKey: 'FAC', projectName: 'Facilities' }, 1: { id: '1', projectKey: 'ITS', projectName: 'IT Support' } }
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    const sd = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)$/)
    if (sd) return DESKS[sd[1]] ? res(200, DESKS[sd[1]]) : res(404, {})
    if (path === '/rest/api/3/search/jql') {
      const { jql } = JSON.parse(init.body)
      const project = jql.match(/project = "([^"]+)"/)[1]
      if (/IS NOT EMPTY/.test(jql)) return res(200, { issues: (mapped[project] ?? []).map((key) => ({ key })), isLast: true })
      const room = jql.match(/officeMapRoom = "([^"]+)"/)[1]
      // like the real index: the search can hand back more than it should (a stale index); the resolver re-checks
      const hits = issues.filter((i) => i.properties[LOCATION_PROPERTY]?.roomId === room)
      return res(200, { issues: hits.map(({ key, fields, properties }) => ({ key, fields, properties })), isLast: true })
    }
    const p = path.match(/^\/rest\/servicedeskapi\/request\/([^/?]+)\/participant/)
    if (p) {
      const key = decodeURIComponent(p[1])
      participants[key] ??= []
      if (init.method === 'POST') {
        if (participantStatus !== 200) return res(participantStatus, { errorMessage: 'nope' })
        if (listAfterAdd) participants[key].push(...JSON.parse(init.body).accountIds)
        return res(200, {})
      }
      return res(200, { values: participants[key].map((accountId) => ({ accountId, displayName: `name of ${accountId}`, emailAddress: 'x@example.com' })), isLastPage: true })
    }
    return res(404, {})
  }
  const asUser = async (path, init = {}) => {
    userCalls.push({ path, method: init.method ?? 'GET' })
    const m = path.match(/^\/rest\/servicedeskapi\/request\/([^/?]+)$/)
    const key = m && decodeURIComponent(m[1])
    const seen = key && sees[key]
    if (typeof seen === 'function') return seen()
    if (!seen) return res(404, { errorMessage: 'The request does not exist or you do not have permission to see it.' })
    return res(200, { issueKey: key, serviceDeskId: seen.serviceDeskId ?? '5', currentStatus: { status: 'Waiting for support', statusCategory: seen.statusCategory ?? 'NEW' } })
  }
  return { jira, asUser, calls, userCalls, participants }
}

const open = (key, summary, roomId, extra = {}) => ({
  key,
  fields: {
    summary,
    project: { key: 'FAC' },
    status: { name: 'Waiting for support', statusCategory: { key: 'new' } },
    issuetype: { name: 'Report a maintenance issue' },
    reporter: { accountId: CASSI, displayName: 'Cassi Owens', emailAddress: 'cassi@example.com' },
  },
  properties: { [LOCATION_PROPERTY]: { roomId, x: 2, z: 2 } },
  ...extra,
})
const SEEN = { serviceDeskId: '5', statusCategory: 'NEW' }

const ctx = (accountId = ME, portal = 5) => ({ accountId, extension: { type: 'jiraServiceManagement:portalRequestCreatePropertyPanel', portal: { id: portal }, request: { typeId: 44 } } })
const ask = (roomId, category, extra = {}) => ({ roomId, category, ...extra })
const KITCHEN_TAP = [open('FAC-7', 'Kitchen tap drips', 'l1-kitchen'), open('FAC-8', 'Kitchen light flickers', 'l1-kitchen'), open('FAC-9', 'Bathroom tap drips', 'l1-bath')]
const leaks = (r) => ['FAC-7', 'Kitchen tap', 'Cassi', CASSI, '@'].filter((s) => JSON.stringify(r).includes(s))

test('a request the caller can already open: key, summary, status, room and "Add me"; nothing about anyone else', async () => {
  const { jira, asUser, userCalls } = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': SEEN, 'FAC-8': SEEN } })
  const { portalCheck } = portalResolvers(jira, asUser)
  const r = await portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() })
  assert.deepEqual(r, { duplicate: { key: 'FAC-7', summary: 'Kitchen tap drips', status: 'Waiting for support', roomId: 'l1-kitchen', you: null, canJoin: true }, nearby: true })
  assert.ok(!JSON.stringify(r).includes('Cassi') && !JSON.stringify(r).includes(CASSI) && !JSON.stringify(r).includes('@'), 'nothing about the reporter')
  assert.deepEqual(userCalls.map((c) => c.path), ['/rest/servicedeskapi/request/FAC-7'], 'visibility asked as the caller')
  assert.deepEqual(await portalCheck({ payload: ask('l1-kitchen', 'cleaning'), context: ctx() }), { duplicate: null, nearby: false })
  assert.equal((await portalCheck({ payload: ask('l1-kitchen', 'electrical'), context: ctx() })).duplicate.key, 'FAC-8')
})

test('refused: a request the caller cannot open gets only the hedged line, no key, no summary, no join', async () => {
  const { jira, asUser } = fakeJira({ issues: KITCHEN_TAP })
  const r = await portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() })
  assert.deepEqual(r, { duplicate: null, nearby: true })
  assert.deepEqual(leaks(r), [])
})

test('refused: the caller can open it, but in another service desk', async () => {
  const { jira, asUser } = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': { serviceDeskId: '1', statusCategory: 'NEW' } } })
  assert.deepEqual(await portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() }), { duplicate: null, nearby: true })
})

test('refused: a request from another project that the search handed back is never used', async () => {
  const other = open('ITS-4', 'Kitchen tap drips', 'l1-kitchen')
  other.fields.project = { key: 'ITS' }
  const { jira, asUser } = fakeJira({ issues: [other], sees: { 'ITS-4': SEEN } })
  const r = await portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() })
  assert.deepEqual(r, { duplicate: null, nearby: false })
})

test('refused: closed requests, whether the search or the caller\'s own view says Done', async () => {
  const done = open('FAC-7', 'Kitchen tap drips', 'l1-kitchen')
  done.fields.status = { name: 'Resolved', statusCategory: { key: 'done' } }
  const a = fakeJira({ issues: [done], sees: { 'FAC-7': SEEN } })
  assert.deepEqual(await portalResolvers(a.jira, a.asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() }), { duplicate: null, nearby: false })
  const b = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': { serviceDeskId: '5', statusCategory: 'DONE' } } })
  assert.deepEqual(await portalResolvers(b.jira, b.asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() }), { duplicate: null, nearby: true })
})

test('refused by default: the permission lookup fails, errors, or the caller is logged out', async () => {
  for (const seen of [() => { throw new Error('socket hang up') }, async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' }), async () => ({ ok: true, status: 200, json: async () => { throw new Error('not json') }, text: async () => '' })]) {
    const { jira, asUser } = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': seen } })
    const r = await portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() })
    assert.deepEqual(r, { duplicate: null, nearby: true })
  }
  const { jira, asUser, userCalls } = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': SEEN } })
  const anon = await portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: { extension: { portal: { id: 5 } } } })
  assert.deepEqual(anon, { duplicate: null, nearby: true })
  assert.equal(userCalls.length, 0, 'no asUser call without a caller')
})

test('Forge asking the user for consent is passed on, not read as "no"', async () => {
  const consent = Object.assign(new Error('Authentication required'), { name: 'NEEDS_AUTHENTICATION_ERR' })
  const { jira, asUser } = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': () => { throw consent } } })
  await assert.rejects(portalResolvers(jira, asUser).portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() }), (e) => e.name === 'NEEDS_AUTHENTICATION_ERR')
})

test('the check tells the caller about themselves only: reporter or participant', async () => {
  const { jira, asUser } = fakeJira({ issues: KITCHEN_TAP, participants: { 'FAC-7': [ME] }, sees: { 'FAC-7': SEEN } })
  const { portalCheck } = portalResolvers(jira, asUser)
  assert.equal((await portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx() })).duplicate.you, 'participant')
  assert.equal((await portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: ctx(CASSI) })).duplicate.you, 'reporter')
})

test('the check refuses a room or kind that is not on the plan, and needs the portal from the context', async () => {
  const { jira, asUser, calls } = fakeJira({ issues: [] })
  const { portalCheck } = portalResolvers(jira, asUser)
  await assert.rejects(portalCheck({ payload: ask('l1-kitchen" OR project = HR', 'plumbing'), context: ctx() }))
  await assert.rejects(portalCheck({ payload: ask('l1-kitchen', 'votes'), context: ctx() }))
  await assert.rejects(portalCheck({ payload: ask('l1-kitchen', 'plumbing'), context: { accountId: ME, extension: {} } }))
  assert.equal(calls.length, 0, 'no Jira call for a refused ask')
})

const participantPosts = (calls) => calls.filter((c) => c.method === 'POST' && c.path.endsWith('/participant'))

test('Add me adds the caller, and only the caller, when they can already open the request; Jira must list them after', async () => {
  const fake = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': SEEN } })
  const r = await portalResolvers(fake.jira, fake.asUser).portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7', accountIds: ['someone-else'] }), context: ctx() })
  assert.deepEqual(r, { ok: true, key: 'FAC-7', added: true })
  assert.deepEqual(participantPosts(fake.calls).map((c) => [c.path, c.body]), [['/rest/servicedeskapi/request/FAC-7/participant', { accountIds: [ME] }]])
})

test('Add me: Jira answers but does not list the caller -> not a success', async () => {
  const fake = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': SEEN }, listAfterAdd: false })
  const r = await portalResolvers(fake.jira, fake.asUser).portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: ctx() })
  assert.equal(r.ok, false)
  assert.match(r.why, /doesn't list you/)
})

test('Add me refused: not visible to the caller, another service desk, closed, lookup failing; no POST in any case', async () => {
  const cases = [
    {},
    { 'FAC-7': { serviceDeskId: '1', statusCategory: 'NEW' } },
    { 'FAC-7': { serviceDeskId: '5', statusCategory: 'DONE' } },
    { 'FAC-7': () => { throw new Error('timeout') } },
  ]
  for (const sees of cases) {
    const fake = fakeJira({ issues: KITCHEN_TAP, sees })
    const r = await portalResolvers(fake.jira, fake.asUser).portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: ctx() })
    assert.equal(r.ok, false, JSON.stringify(sees))
    assert.equal(participantPosts(fake.calls).length, 0)
  }
})

test('Add me refused: a request the check would not return for that room and kind, even one the caller can see', async () => {
  const fake = fakeJira({ issues: KITCHEN_TAP, sees: { 'FAC-7': SEEN, 'FAC-9': SEEN } })
  const { portalJoin } = portalResolvers(fake.jira, fake.asUser)
  assert.equal((await portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-9' }), context: ctx() })).ok, false)
  assert.equal((await portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-1' }), context: ctx() })).ok, false)
  assert.equal(participantPosts(fake.calls).length, 0)
})

test('Add me: logged out is refused, already on it sends nothing, a Jira refusal is reported', async () => {
  const fake = fakeJira({ issues: KITCHEN_TAP, participants: { 'FAC-7': [ME] }, sees: { 'FAC-7': SEEN } })
  const { portalJoin } = portalResolvers(fake.jira, fake.asUser)
  assert.equal((await portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: { extension: { portal: { id: 5 } } } })).ok, false)
  assert.deepEqual(await portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: ctx() }), { ok: true, key: 'FAC-7', already: 'participant' })
  assert.deepEqual(await portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: ctx(CASSI) }), { ok: true, key: 'FAC-7', already: 'reporter' })
  assert.equal(participantPosts(fake.calls).length, 0)

  const refused = fakeJira({ issues: KITCHEN_TAP, participantStatus: 403, sees: { 'FAC-7': SEEN } })
  const r = await portalResolvers(refused.jira, refused.asUser).portalJoin({ payload: ask('l1-kitchen', 'plumbing', { key: 'FAC-7' }), context: ctx() })
  assert.deepEqual(r, { ok: false, why: "Jira didn't add you to FAC-7 (HTTP 403)." })
})

test('the map shows on a Facilities help center, or one with requests on the map; not on others', async () => {
  const fake = fakeJira({ issues: [] })
  const { portalSetup } = portalResolvers(fake.jira, fake.asUser)
  assert.deepEqual(await portalSetup({ context: ctx(ME, 5) }), { show: true })
  assert.deepEqual(await portalSetup({ context: ctx(ME, 1) }), { show: false })
  const mapped = fakeJira({ issues: [], mapped: { ITS: ['ITS-3'] } })
  assert.deepEqual(await portalResolvers(mapped.jira, mapped.asUser).portalSetup({ context: ctx(ME, 1) }), { show: true })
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
