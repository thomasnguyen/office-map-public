// The Office Map agent's actions (src/rovo.js) on a fake Jira holding the prototype's sample office,
// and the in-app chat's answers to the two judge questions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ROOMS as PAGE_ROOMS } from '../static/office-map/src/data/office.ts'
import { SEED_TICKETS } from '../static/office-map/src/data/tickets.ts'
import { ROOMS } from '../shared/office.js'
import { computeInsights } from '../shared/insights.js'
import { ask, officeAgent, run } from '../src/rovo.js'

const NOW = Date.parse('2026-12-03T12:00:00Z')
const STATUS = { open: ['Waiting for support', 'new'], progress: ['In progress', 'indeterminate'], done: ['Resolved', 'done'] }

function fakeSite() {
  const calls = []
  const issues = SEED_TICKETS.map((t) => ({
    key: t.key,
    fields: { summary: t.summary, status: { name: STATUS[t.status][0], statusCategory: { key: STATUS[t.status][1] } }, created: new Date(NOW - t.daysAgo * 86_400_000).toISOString(), issuetype: { name: 'Service request' } },
    properties: { 'officeMap.sample': { v: 1, category: t.category, channel: 'portal' }, ...(t.roomId ? { 'officeMap.location': { roomId: t.roomId, x: t.x ?? 1, z: t.z ?? 1 } } : {}) },
  }))
  const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null })
    if (path === '/rest/api/3/search/jql') return res(200, { issues, isLast: true })
    if (path.startsWith('/rest/api/3/issue/createmeta/FAC/issuetypes')) return res(200, { issueTypes: [{ id: '10', name: 'Service request', subtask: false }] })
    if (path === '/rest/api/3/issue') return res(201, { key: 'FAC-200' })
    if (/\/participant$/.test(path)) return res(200, {})
    return res(404, {})
  }
  const confluence = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null })
    if (path.startsWith('/wiki/api/v2/spaces')) return res(200, { results: [{ id: '1', key: 'ME', name: 'Me', type: 'personal' }, { id: '2', key: 'WP', name: 'Workplace', type: 'global' }] })
    if (path === '/wiki/api/v2/pages') return res(200, { id: '99', _links: { webui: '/spaces/WP/pages/99' } })
    return res(404, {})
  }
  const stored = [{ id: 'note-aaaa1', roomId: 'l1-harbour', text: 'Vent above the table was rebalanced.', approved: true, category: 'hvac', createdAt: '2026-12-01' }, { id: 'note-draft1', roomId: 'l1-harbour', text: 'draft', approved: false, createdAt: '2026-12-02' }]
  const notes = { list: async () => stored.filter((n) => n.approved), addDraft: async (n) => ({ id: 'note-new1', ...n, approved: false }) }
  return { calls, agent: officeAgent({ jira, confluence, notes, accountId: '557058:abc', now: NOW }) }
}

test('the backend room list and repeat-problem rule match the page', () => {
  assert.deepEqual(ROOMS, PAGE_ROOMS.map((r) => ({ ...r })))
  // the page's insights.ts imports without extensions, so Node can't load it here: pin the prototype's answer instead
  const pick = (list) => list.map((i) => [i.id, i.count, i.stacked?.room.id ?? null])
  assert.deepEqual(pick(computeInsights(SEED_TICKETS)), [['l2-bath:plumbing', 6, 'l1-bath'], ['l1-harbour:hvac', 4, null], ['l1-kitchen:plumbing', 3, null]])
})

test('get-repeat-problems: stacked bathrooms first, hedged, no cause', async () => {
  const { agent } = fakeSite()
  const r = await agent.actions['get-repeat-problems']({})
  assert.equal(r.repeatProblems[0].where, 'Level 2 Bathrooms and Level 1 Bathrooms directly below')
  assert.match(r.repeatProblems[0].worthChecking, /may be one problem/)
  assert.ok(r.repeatProblems.some((p) => p.where === 'Level 1 Harbour'))
  assert.match(r.note, /not why/)
})

test('find-matching-request: the aircon in Harbour finds the open request and the approved note only', async () => {
  const { agent } = fakeSite()
  const r = await agent.actions['find-matching-request']({ room: 'Harbour', problem: 'the aircon is freezing' })
  assert.equal(r.match.key, 'FAC-131')
  assert.equal(r.match.status, 'Waiting for support')
  assert.deepEqual(r.offer, { action: 'add-participant', issueKey: 'FAC-131' })
  assert.equal(r.roomNote, 'Vent above the table was rebalanced.')
  assert.match(r.answer, /request participant/)
  assert.doesNotMatch(r.answer, /vote|\+1/i)
})

test('rooms on both floors are asked about, not guessed', async () => {
  const { agent } = fakeSite()
  const r = await agent.actions['find-matching-request']({ room: 'bathrooms', problem: 'toilet blocked' })
  assert.match(r.answer, /both floors/)
})

test('write actions: create labels a Sample: request, add-participant adds only the caller, notes are drafts, pages go to Workplace', async () => {
  const { agent, calls } = fakeSite()
  const c = await agent.actions['create-request']({ room: 'Summit', summary: 'Sample: Summit screen flickers' })
  assert.equal(c.key, 'FAC-200')
  const create = calls.find((x) => x.path === '/rest/api/3/issue')
  assert.deepEqual(create.body.fields.labels, ['office-map-sample'])
  assert.equal(create.body.properties[0].value.roomId, 'l1-summit')
  assert.equal(create.body.fields.summary, 'Sample: Summit screen flickers')
  await agent.actions['create-request']({ room: 'Summit', summary: 'Screen flickers' })
  assert.equal(calls.filter((x) => x.path === '/rest/api/3/issue')[1].body.fields.labels, undefined)

  await agent.actions['add-participant']({ issueKey: 'fac-131' })
  const add = calls.find((x) => /participant$/.test(x.path))
  assert.equal(add.path, '/rest/servicedeskapi/request/FAC-131/participant')
  assert.deepEqual(add.body, { accountIds: ['557058:abc'] })

  const n = await agent.actions['save-room-note']({ room: 'Harbour', text: 'Sample: check the vent' })
  assert.equal(n.approved, false)
  assert.match(n.answer, /draft/)

  const p = await agent.actions['save-confluence-page']({ title: 'Sample: brief', body: 'a\n\nb <c>' })
  const post = calls.find((x) => x.path === '/wiki/api/v2/pages')
  assert.equal(post.body.spaceId, '2')
  assert.equal(post.body.body.value, '<p>a</p><p>b &lt;c&gt;</p>')
  assert.equal(p.pageId, '99')
})

test('chat panel: the two judge questions', async () => {
  const { agent } = fakeSite()
  const a = await ask(agent, 'What keeps breaking in the office?')
  assert.deepEqual(a.actions, [{ key: 'get-repeat-problems', verb: 'GET' }])
  assert.match(a.text, /not why/)
  assert.equal(a.cards[0].type, 'insights')
  const b = await ask(agent, 'The aircon in Harbour is freezing')
  assert.equal(b.actions[0].key, 'find-matching-request')
  const confirm = b.cards.find((c) => c.type === 'confirm')
  assert.equal(confirm.action, 'add-participant')
  assert.equal(confirm.inputs.issueKey, 'FAC-131')
  await assert.rejects(run(agent, 'deleteEverything', {}), /not an Office Map action/)
})
