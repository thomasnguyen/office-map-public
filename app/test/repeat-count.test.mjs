// Lane 46: one number for a repeat problem. In 45's tour the chat said "8 plumbing requests" while the map's
// pipe said 9 (7 + 2): the page still held a request the run had deleted. The rule now lives once, in
// shared/insights.js, and the live check drops a deleted request; these tests hold both.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SEED_TICKETS } from '../static/office-map/src/data/tickets.ts'
import { ROOMS, stackedRooms } from '../shared/office.js'
import { computeInsights, repeatGroups, repeatRequests, repeatTotal } from '../shared/insights.js'
import { ask, officeAgent } from '../src/rovo.js'

const { arrivals } = await import('../static/office-map/src/agent/rules.ts')
const NOW = Date.parse('2026-12-03T12:00:00Z')

function agentOn(tickets) {
  const issues = tickets.map((t) => ({
    key: t.key,
    fields: { summary: t.summary, status: { name: 'Waiting for support', statusCategory: { key: t.status === 'done' ? 'done' : 'new' } }, created: new Date(NOW - t.daysAgo * 86_400_000).toISOString(), issuetype: { name: 'Service request' } },
    properties: { 'officeMap.sample': { v: 1, category: t.category, channel: 'portal' }, ...(t.roomId ? { 'officeMap.location': { roomId: t.roomId, x: t.x ?? 1, z: t.z ?? 1 } } : {}) },
  }))
  const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path) => (path === '/rest/api/3/search/jql' ? res(200, { issues, isLast: true }) : res(404, {}))
  return officeAgent({ jira, confluence: async () => res(404, {}), notes: { list: async () => [] }, accountId: '557058:abc', now: NOW })
}

test("the chat's count, Rovo's count and the map's pipe count are one number", async () => {
  // the sample office plus the agent's new sink request upstairs: 7 in Level 2 Bathrooms, 2 below
  const tickets = [...SEED_TICKETS, { key: 'FAC-999', summary: 'Sample: the sink upstairs is leaking again', roomId: 'l2-bath', category: 'plumbing', status: 'open', daysAgo: 0 }]
  const top = computeInsights(tickets)[0]
  const onMap = repeatRequests(tickets, top).length // what the scene's pipe counts up to
  assert.equal(top.id, 'l2-bath:plumbing')
  assert.equal(onMap, repeatTotal(top))
  const rovo = await agentOn(tickets).actions['get-repeat-problems']({ floor: '2' })
  assert.equal(rovo.repeatProblems[0].requests, onMap)
  const chat = await ask(agentOn(tickets), "What's going on upstairs?")
  assert.match(chat.text, new RegExp(`Worth a look: ${onMap} plumbing requests in Level 2 Bathrooms`))
  // the page's rooms (a different module) give the same groups as the backend's
  assert.deepEqual(repeatGroups(tickets, ROOMS, stackedRooms).map((g) => [g.room.id, g.count, g.stacked?.count ?? 0]), computeInsights(tickets).map((g) => [g.room.id, g.count, g.stacked?.count ?? 0]))
})

test('a request deleted from Jira leaves the page: the live check reloads for it', () => {
  const shown = [{ key: 'FAC-1', roomId: 'l2-bath' }, { key: 'FAC-2', roomId: 'l2-bath' }]
  const recent = [{ key: 'FAC-1', roomId: 'l2-bath', agent: null }]
  // FAC-2 was in the last check and is gone now, still on the map: reload
  assert.equal(arrivals(shown, recent, ['FAC-1', 'FAC-2']).reload, true)
  // nothing gone, nothing new: no reload
  assert.equal(arrivals(shown, recent, ['FAC-1']).reload, false)
  // gone from Jira and already off the map: nothing to do
  assert.equal(arrivals([{ key: 'FAC-1', roomId: 'l2-bath' }], recent, ['FAC-1', 'FAC-2']).reload, false)
})
