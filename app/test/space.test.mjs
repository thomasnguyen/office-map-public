// Brief 31: the service space an admin picks for Office Map (src/space.js), on an in-memory KVS and a fake Jira
// that has two service spaces, FAC (the demo's Facilities) and WRK (another site's "Workplace" space). Proves the
// "another space" path without creating spaces on the demo site: the pick is admin-only and checked as the caller,
// and Rovo/chat, the help-center panel, the sample office and create-request all follow it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SPACE_KEY, projectFor, readSpace, spaceStore } from '../src/space.js'
import { portalResolvers } from '../src/portal.js'
import { DEFAULT_PROJECT, ask, body, officeAgent } from '../src/rovo.js'
import { deskPlan } from '../static/office-map/src/data/sample.ts'
import { pageProjectKey } from '../static/office-map/src/data/jira.ts'

const ADMIN = '557058:admin-0001'
const AGENT = '557058:agent-0002'
const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })

function memKvs() {
  const m = new Map()
  return { m, get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k) }
}

/** a site with two service spaces; `who` is the caller the permission check answers for */
function fakeJira(who, calls = [], forms = {}) {
  const desks = [
    { id: '5', projectKey: 'FAC', projectName: 'Facilities' },
    { id: '9', projectKey: 'WRK', projectName: 'Workplace' },
  ]
  const types = { 5: [{ id: '44', name: 'Report a maintenance issue' }], 9: [{ id: '71', name: 'Ask a question' }, { id: '72', name: 'Something is broken' }] }
  return async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null })
    if (path.startsWith('/rest/api/3/mypermissions')) {
      const admin = who() === ADMIN
      return res(200, { permissions: { ADMINISTER: { havePermission: false }, ADMINISTER_PROJECTS: { havePermission: admin }, SERVICEDESK_AGENT: { havePermission: true } } })
    }
    if (path.startsWith('/rest/servicedeskapi/servicedesk?')) return res(200, { values: desks, isLastPage: true })
    let m = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)\/requesttype(\?|$)/)
    if (m) return res(200, { values: types[m[1]] ?? [] })
    m = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)\/requesttype\/(\d+)\/field$/)
    if (m) return res(200, { requestTypeFields: forms[m[2]] ?? [{ fieldId: 'summary', required: true }, { fieldId: 'description' }] })
    m = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)$/)
    if (m) {
      const d = desks.find((x) => x.id === m[1])
      return d ? res(200, d) : res(404, {})
    }
    if (path === '/rest/servicedeskapi/request') return res(201, { issueKey: 'WRK-12' })
    if (path === '/rest/api/3/search/jql') return res(200, { issues: [] })
    if (/^\/rest\/api\/3\/issue\/WRK-12(\/properties\/.+)?$/.test(path)) return res(204, null)
    return res(404, {})
  }
}

const onQueue = (accountId, projectKey, payload = {}) => ({ payload, context: { accountId, extension: { type: 'jiraServiceManagement:queuePage', project: { key: projectKey } } } })

test('an admin picks WRK and its request type on the queue page; every surface reads it', async () => {
  const kvs = memKvs()
  let me = ADMIN
  const store = spaceStore(kvs, fakeJira(() => me), () => new Date('2026-12-04T10:00:00Z'))

  const before = await store.spaceSetup(onQueue(ADMIN, 'WRK'))
  assert.equal(before.space, null)
  assert.equal(before.canChoose, true)
  assert.deepEqual(before.requestTypes.map((t) => t.name), ['Ask a question', 'Something is broken'])

  const { space } = await store.chooseSpace(onQueue(ADMIN, 'WRK', { requestTypeId: '72' }))
  assert.deepEqual(space, { projectKey: 'WRK', projectName: 'Workplace', serviceDeskId: '9', requestTypeId: '72', requestTypeName: 'Something is broken', setAt: '2026-12-04T10:00:00.000Z', setBy: ADMIN })
  assert.equal(kvs.m.get(SPACE_KEY).projectKey, 'WRK')
  assert.equal((await store.getSpace()).space.projectKey, 'WRK')

  // Rovo actions (no page project) follow the chosen space; the chat on another space's queue page keeps that page's
  assert.deepEqual(projectFor(undefined, await readSpace(kvs), DEFAULT_PROJECT), { projectKey: 'WRK', requestType: { serviceDeskId: '9', requestTypeId: '72' } })
  assert.deepEqual(projectFor('HR', await readSpace(kvs), DEFAULT_PROJECT), { projectKey: 'HR', requestType: null })
  assert.deepEqual(projectFor(undefined, null, DEFAULT_PROJECT), { projectKey: 'FAC', requestType: null })
})

test('a non-admin sees no prompt and cannot change the space, whatever the page sends', async () => {
  const kvs = memKvs()
  const store = spaceStore(kvs, fakeJira(() => AGENT))
  const setup = await store.spaceSetup(onQueue(AGENT, 'WRK'))
  assert.equal(setup.canChoose, false)
  assert.deepEqual(setup.requestTypes, [])
  await assert.rejects(store.chooseSpace(onQueue(AGENT, 'WRK', { requestTypeId: '72' })), /Only a Jira admin/)
  await assert.rejects(store.clearSpace(onQueue(AGENT, 'WRK')), /Only a Jira admin/)
  assert.equal(kvs.m.has(SPACE_KEY), false)
  // not from a queue page (a macro, the help center, Rovo): refused even for an admin
  await assert.rejects(store.chooseSpace({ payload: { requestTypeId: '72' }, context: { accountId: ADMIN, extension: { type: 'macro' } } }), /Only a Jira admin/)
})

test("the request type must be one of the page's space; the project comes from Forge's context, not the page", async () => {
  const kvs = memKvs()
  const store = spaceStore(kvs, fakeJira(() => ADMIN))
  await assert.rejects(store.chooseSpace(onQueue(ADMIN, 'WRK', { requestTypeId: '44' })), /isn't one of WRK's/)
  const { space } = await store.chooseSpace(onQueue(ADMIN, 'FAC', { requestTypeId: '44', projectKey: 'WRK' }))
  assert.equal(space.projectKey, 'FAC')
  await store.clearSpace(onQueue(ADMIN, 'FAC'))
  assert.equal(await readSpace(kvs), null)
})

test('the help-center panel shows on the chosen space, and keeps the old rules for the rest', async () => {
  const jira = fakeJira(() => ADMIN)
  const asUser = async () => res(404, {})
  const portal = (chosen) => portalResolvers(jira, asUser, { chosenSpace: async () => chosen })
  const at = (id) => ({ context: { extension: { portal: { id } } } })
  // WRK isn't called Facilities and has no pinned requests: hidden until it's the chosen space
  assert.deepEqual(await portal(null).portalSetup(at('9')), { show: false })
  assert.deepEqual(await portal({ projectKey: 'WRK' }).portalSetup(at('9')), { show: true, chosen: true })
  // FAC still shows by the old rule, chosen or not
  assert.equal((await portal({ projectKey: 'WRK' }).portalSetup(at('5'))).show, true)
  assert.equal((await portal(null).portalSetup(at('5'))).show, true)
})

test('create-request uses the chosen request type in the chosen space, and pins the room', async () => {
  const calls = []
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, calls), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const r = await agent.actions['create-request']({ room: 'Harbour', summary: 'Sample: aircon in Harbour is freezing', category: 'hvac' })
  assert.equal(r.key, 'WRK-12')
  const made = calls.find((c) => c.path === '/rest/servicedeskapi/request')
  assert.deepEqual(made.body, { serviceDeskId: '9', requestTypeId: '72', requestFieldValues: { summary: 'Sample: aircon in Harbour is freezing', description: 'Sample: aircon in Harbour is freezing. Raised from Office Map, in Level 1 Harbour.' } })
  assert.ok(calls.some((c) => c.path === '/rest/api/3/issue/WRK-12/properties/officeMap.location' && c.body.roomId === 'l1-harbour'))
  assert.ok(calls.some((c) => c.path === '/rest/api/3/issue/WRK-12' && c.body.update.labels[0].add === 'office-map-sample'))
  assert.ok(!calls.some((c) => c.path.startsWith('/rest/api/3/issue/createmeta')), 'no plain-issue path when a request type is chosen')
})

test('get-repeat-problems reads the chosen space', async () => {
  const calls = []
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, calls), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK' }, DEFAULT_PROJECT) })
  await agent.actions['get-repeat-problems']({})
  const search = calls.find((c) => c.path === '/rest/api/3/search/jql')
  assert.match(search.body.jql, /^project = "WRK"/)
})

test('the sample office raises its requests with the chosen request type first', async () => {
  const jira = fakeJira(() => ADMIN)
  assert.equal((await deskPlan(jira, 'WRK')).requestType.id, '72') // best fit by name: "Something is broken"
  assert.equal((await deskPlan(jira, 'WRK', '71')).requestType.id, '71') // the admin chose "Ask a question"
  assert.equal((await deskPlan(jira, 'FAC', null)).requestType.id, '44')
})

test("create-request falls back to a plain issue when the chosen request type's form refuses it (HTTP 400)", async () => {
  const calls = []
  const base = fakeJira(() => ADMIN, calls)
  const jira = async (path, init = {}) => {
    if (path === '/rest/servicedeskapi/request') {
      calls.push({ path, method: init.method, body: JSON.parse(init.body) })
      return res(400, { errorMessage: 'Field "Location" is required' })
    }
    if (path.startsWith('/rest/api/3/issue/createmeta/WRK/issuetypes')) return res(200, { issueTypes: [{ id: '10', name: 'Service request', subtask: false }] })
    if (path === '/rest/api/3/issue') {
      calls.push({ path, method: init.method, body: JSON.parse(init.body) })
      return res(201, { key: 'WRK-13' })
    }
    return base(path, init)
  }
  const agent = officeAgent({ jira, confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const r = await agent.actions['create-request']({ room: 'Harbour', summary: 'Sample: aircon in Harbour is freezing', category: 'hvac' })
  assert.equal(r.key, 'WRK-13')
  const plain = calls.find((c) => c.path === '/rest/api/3/issue')
  assert.equal(plain.body.fields.project.key, 'WRK')
  assert.equal(plain.body.fields.summary, 'Sample: aircon in Harbour is freezing')
  assert.deepEqual(plain.body.fields.labels, ['office-map-sample'])
  assert.equal(plain.body.properties.find((p) => p.key === 'officeMap.location').value.roomId, 'l1-harbour')
})

test("the guide's project (a page with none) is the chosen space, else FAC; a queue page keeps its own", async () => {
  assert.equal(await pageProjectKey(undefined, async () => ({ projectKey: 'WRK' })), 'WRK')
  assert.equal(await pageProjectKey(undefined, async () => null), 'FAC')
  assert.equal(await pageProjectKey(undefined, async () => { throw new Error('no resolver') }), 'FAC')
  let asked = false
  assert.equal(await pageProjectKey('HR', async () => ((asked = true), { projectKey: 'WRK' })), 'HR')
  assert.equal(asked, false)
})

// brief 33: Jira's Facilities template. "Report a maintenance issue" also requires a select, a location text field and
// the priority (the form as thomasnguyen.atlassian.net returned it on Dec 4, 2026). Before, Jira answered 400 and the
// agent made a plain issue that never showed in the help center.
const FACILITIES_FORM = [
  { fieldId: 'summary', required: true },
  { fieldId: 'customfield_10052', name: 'What type of maintenance issue is it? eg, break, fault, etc.', required: true, jiraSchema: { type: 'option', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:select' },
    validValues: [{ value: '10020', label: 'Major repair' }, { value: '10021', label: 'Minor repair' }, { value: '10022', label: 'A safety hazard' }, { value: '10023', label: 'Replacement required' }] },
  { fieldId: 'customfield_10051', name: 'What is the location of the maintenance issue?', required: true, jiraSchema: { type: 'string', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:textfield' } },
  { fieldId: 'description', required: true },
  { fieldId: 'priority', name: 'What is the priority of the maintenance issue?', required: true, jiraSchema: { type: 'priority', system: 'priority' },
    validValues: ['Highest', 'High', 'Medium', 'Low', 'Lowest'].map((label, i) => ({ value: String(i + 1), label })) },
  { fieldId: 'attachment', required: false },
]

test('create-request fills the Facilities template form and raises a help-center request', async () => {
  const calls = []
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, calls, { 72: FACILITIES_FORM }), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const r = await agent.actions['create-request']({ room: 'Harbour', summary: 'Sample: aircon in Harbour is freezing', category: 'hvac' })
  assert.equal(r.key, 'WRK-12')
  const made = calls.find((c) => c.path === '/rest/servicedeskapi/request')
  assert.deepEqual(made.body.requestFieldValues, {
    summary: 'Sample: aircon in Harbour is freezing',
    description: 'Sample: aircon in Harbour is freezing. Raised from Office Map, in Level 1 Harbour.',
    customfield_10052: { id: '10021' },
    customfield_10051: 'Level 1 Harbour',
    priority: { id: '3' },
  })
  assert.ok(!calls.some((c) => c.path === '/rest/api/3/issue' && c.method === 'POST'), 'no plain-issue fallback')
})

test("create-request skips the help center when the form needs a field it can't fill", async () => {
  const calls = []
  const form = [{ fieldId: 'summary', required: true }, { fieldId: 'customfield_1', required: true, jiraSchema: { type: 'user' } }]
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, calls, { 72: form }), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  await agent.actions['create-request']({ room: 'Harbour', summary: 'Sample: aircon', category: 'hvac' }).catch(() => {})
  assert.ok(!calls.some((c) => c.path === '/rest/servicedeskapi/request'), 'no request Jira would refuse')
  assert.ok(calls.some((c) => c.path.startsWith('/rest/api/3/issue/createmeta/WRK')), 'the plain-issue path instead')
})

test("the bar names the space ('Workplace'), not its key, when the page knows the name", async () => {
  const { spaceName } = await import('../static/office-map/src/data/spaceName.ts')
  const chosen = { projectKey: 'WOR', projectName: 'Workplace' }
  assert.equal(spaceName({ space: chosen, here: 'WOR' }, 'WOR'), 'Workplace')
  assert.equal(spaceName({ space: null, here: 'WOR', hereName: 'Workplace' }, 'WOR'), 'Workplace') // an admin, nothing chosen yet
  assert.equal(spaceName({ space: chosen, here: 'HR' }, 'HR'), 'HR') // another space, name not known: the key
  assert.equal(spaceName(null, 'WOR'), 'WOR')
  assert.equal(spaceName(null, null), null)
})

// brief 34: the agent writes text for a person only where the field asks where; anything else goes as a plain issue
test('create-request: a required text field that is not about the place means a plain issue', async () => {
  const calls = []
  const form = FACILITIES_FORM.map((f) => (f.fieldId === 'customfield_10051' ? { ...f, name: 'Asset tag' } : f))
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, calls, { 72: form }), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  await agent.actions['create-request']({ room: 'Harbour', summary: 'Sample: aircon', category: 'hvac' }).catch(() => {})
  assert.ok(!calls.some((c) => c.path === '/rest/servicedeskapi/request'), 'no help-center request with a made-up asset tag')
  assert.ok(calls.some((c) => c.path.startsWith('/rest/api/3/issue/createmeta/WRK')), 'the plain-issue path instead')
})

test("the chat's confirm card says what Office Map fills in for you", async () => {
  const agent = officeAgent({ jira: fakeJira(() => ADMIN, [], { 72: FACILITIES_FORM }), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const r = await ask(agent, 'The aircon in Harbour is freezing')
  const card = r.cards.find((c) => c.type === 'confirm' && c.action === 'create-request')
  assert.ok(card, 'a Raise request card')
  assert.equal(card.detail, 'Also sets: What type of maintenance issue is it? eg, break, fault, etc.: Minor repair · What is the location of the maintenance issue?: Level 1 Harbour · What is the priority of the maintenance issue?: Medium')
  // nothing to fill (the plain default form): no line
  const plain = officeAgent({ jira: fakeJira(() => ADMIN), confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const card2 = (await ask(plain, 'The aircon in Harbour is freezing')).cards.find((c) => c.type === 'confirm')
  assert.equal(card2.detail, undefined)
})

// brief 34, live on WOR: Jira made the request, then the property PUT's empty 201 made the chat say "Failed"
test('an empty 200/201 (an issue property PUT) is not an error', async () => {
  const empty = (status) => ({ ok: true, status, json: async () => { throw new SyntaxError('Unexpected end of JSON input') }, text: async () => '' })
  assert.equal(await body(empty(201), 'Pinning'), null)
  assert.equal(await body(empty(200), 'Pinning'), null)
  assert.deepEqual(await body(res(201, { issueKey: 'WOR-1' }), 'Raising'), { issueKey: 'WOR-1' })
})

test('create-request on the Facilities form: an empty answer to the pin is fine', async () => {
  const calls = []
  const base = fakeJira(() => ADMIN, calls, { 72: FACILITIES_FORM })
  const jira = async (path, init = {}) => {
    const r = await base(path, init)
    return /\/properties\//.test(path) ? { ok: true, status: 201, json: async () => { throw new SyntaxError('Unexpected end of JSON input') }, text: async () => '' } : r
  }
  const agent = officeAgent({ jira, confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: ADMIN, ...projectFor(undefined, { projectKey: 'WRK', serviceDeskId: '9', requestTypeId: '72' }, DEFAULT_PROJECT) })
  const r = await agent.actions['create-request']({ room: 'Copy & IT', summary: 'Sample: the lights in Copy & IT keep flickering', category: 'electrical' })
  assert.equal(r.key, 'WRK-12')
  assert.ok(calls.some((c) => c.path === '/rest/api/3/issue/WRK-12/properties/officeMap.location'))
})
