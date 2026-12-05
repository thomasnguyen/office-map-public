// Brief 38: "Apps › Office Map" (src/home.js) on a fake Jira. The list is for Jira admins; the create is
// admin-only, checked as the caller, and picks the key, the name and the template itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BY_HAND, FACILITIES_TEMPLATE, KEY_CANDIDATES, homeStore } from '../src/home.js'
import { SPACE_KEY } from '../src/space.js'

const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
function memKvs(init = {}) {
  const m = new Map(Object.entries(init))
  return { m, get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k) }
}

/** a site: `admin` answers the permission check, `desks` are its service spaces, `takenKeys`/`takenName` what's in use */
function fakeJira({ admin = true, desks = [], takenKeys = [], takenName = false, create = null } = {}) {
  const calls = []
  const jira = async (path, init = {}) => {
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null })
    if (path === '/rest/api/3/mypermissions?permissions=ADMINISTER') return res(200, { permissions: { ADMINISTER: { havePermission: admin } } })
    if (path.startsWith('/rest/servicedeskapi/servicedesk?')) return res(200, { values: desks, isLastPage: true })
    let m = path.match(/^\/rest\/api\/3\/projectvalidate\/key\?key=(\w+)$/)
    if (m) return res(200, takenKeys.includes(m[1]) ? { errorMessages: [], errors: { projectKey: `Project 'X' uses this project key.` } } : { errorMessages: [], errors: {} })
    // Jira answers this one with the bare name, not JSON (seen on the fresh site: `Facilities 1`)
    if (path.startsWith('/rest/api/3/projectvalidate/validProjectName?name=Facilities')) {
      const name = takenName ? 'Facilities 1' : 'Facilities'
      return { ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token F') }, text: async () => name }
    }
    if (path === '/rest/api/3/project' && init.method === 'POST') return create ? create(JSON.parse(init.body)) : res(201, { id: 10042, key: JSON.parse(init.body).key, self: 'x' })
    return res(404, {})
  }
  return { jira, calls, posts: () => calls.filter((c) => c.method === 'POST') }
}
const req = { context: { accountId: '557058:admin-0001' }, payload: { key: 'EVIL', name: 'Nope', projectTemplateKey: 'x' } }
const DESKS = [
  { id: '9', projectKey: 'WOR', projectName: 'Workplace' },
  { id: '5', projectKey: 'FAC', projectName: 'Facilities' },
]

test('the list: a Jira admin gets the service spaces by name, and which one Office Map uses', async () => {
  const kvs = memKvs({ [SPACE_KEY]: { v: 1, projectKey: 'WOR', projectName: 'Workplace', serviceDeskId: '9', requestTypeId: '3' } })
  const home = await homeStore(kvs, fakeJira({ desks: DESKS }).jira).officeMapHome()
  assert.deepEqual(home, { admin: true, spaces: [{ key: 'FAC', name: 'Facilities' }, { key: 'WOR', name: 'Workplace' }], chosen: 'WOR' })
  assert.deepEqual(await homeStore(memKvs(), fakeJira().jira).officeMapHome(), { admin: true, spaces: [], chosen: null })
})

test('someone who is not a Jira admin gets nothing to list, and the create is refused before anything is sent', async () => {
  const site = fakeJira({ admin: false, desks: DESKS })
  const store = homeStore(memKvs(), site.jira)
  assert.deepEqual(await store.officeMapHome(), { admin: false, spaces: [], chosen: null })
  await assert.rejects(store.createFacilitiesSpace(req), /Only a Jira admin can create a space/)
  assert.equal(site.posts().length, 0)
  assert.equal(site.calls.some((c) => c.path.includes('projectvalidate')), false)
})

test('create: FAC, the Facilities template, a service space, the caller as lead; nothing from the payload is used', async () => {
  const site = fakeJira()
  const made = await homeStore(memKvs(), site.jira).createFacilitiesSpace(req)
  assert.deepEqual(made, { key: 'FAC', name: 'Facilities' })
  const [post] = site.posts()
  assert.equal(post.path, '/rest/api/3/project')
  assert.deepEqual(post.body, {
    key: 'FAC',
    name: 'Facilities',
    projectTypeKey: 'service_desk',
    projectTemplateKey: FACILITIES_TEMPLATE,
    leadAccountId: '557058:admin-0001',
    description: "Created by Office Map from Atlassian's Facilities template.",
  })
  assert.equal(FACILITIES_TEMPLATE, 'com.atlassian.servicedesk:simplified-facilities-service-desk')
})

test('create picks a free key (FAC, else FACS, FAC2…) and the name Jira offers when Facilities is taken', async () => {
  let site = fakeJira({ takenKeys: ['FAC'], takenName: true })
  assert.deepEqual(await homeStore(memKvs(), site.jira).createFacilitiesSpace(req), { key: 'FACS', name: 'Facilities 1' })
  site = fakeJira({ takenKeys: ['FAC', 'FACS'] })
  assert.equal((await homeStore(memKvs(), site.jira).createFacilitiesSpace(req)).key, 'FAC2')
  site = fakeJira({ takenKeys: KEY_CANDIDATES })
  await assert.rejects(homeStore(memKvs(), site.jira).createFacilitiesSpace(req), /FAC to FAC9 are all taken/)
  assert.equal(site.posts().length, 0)
})

test("a refused create says what Jira said, and how to make the space by hand", async () => {
  const noJsm = fakeJira({ create: () => res(400, { errorMessages: [], errors: { projectTypeKey: 'The project type service_desk is not licensed on this site.' } }) })
  await assert.rejects(homeStore(memKvs(), noJsm.jira).createFacilitiesSpace(req), (e) => {
    assert.match(e.message, /Jira didn't create the space \(HTTP 400\): The project type service_desk is not licensed/)
    assert.ok(e.message.endsWith(BY_HAND))
    return true
  })
  const noScope = fakeJira({ create: () => res(403, {}) })
  await assert.rejects(homeStore(memKvs(), noScope.jira).createFacilitiesSpace(req), /HTTP 403\)\. If Office Map was just updated, a Jira admin may need to accept its new permission/)
})

test('no account id, no create', async () => {
  const site = fakeJira()
  await assert.rejects(homeStore(memKvs(), site.jira).createFacilitiesSpace({ context: {} }), /couldn't tell who you are/)
  assert.equal(site.posts().length, 0)
})

test('Jira says the name is taken anyway (a space in the trash, a race): the next name is tried, and only for that reason', async () => {
  const tried = []
  const site = fakeJira({
    create: (b) => {
      tried.push(b.name)
      return b.name === 'Facilities' || b.name === 'Facilities 2' ? res(400, { errorMessages: [], errors: { projectName: 'A project with that name already exists.' } }) : res(201, { id: 1, key: b.key })
    },
  })
  assert.deepEqual(await homeStore(memKvs(), site.jira).createFacilitiesSpace(req), { key: 'FAC', name: 'Facilities 3' })
  assert.deepEqual(tried, ['Facilities', 'Facilities 2', 'Facilities 3'])
  // another refusal isn't retried
  const once = fakeJira({ create: () => res(400, { errorMessages: ['No.'], errors: {} }) })
  await assert.rejects(homeStore(memKvs(), once.jira).createFacilitiesSpace(req), /HTTP 400\): No\./)
  assert.equal(once.posts().length, 1)
  // every name taken: Jira's words, after five tries
  const all = fakeJira({ create: () => res(400, { errorMessages: [], errors: { projectName: 'A project with that name already exists.' } }) })
  await assert.rejects(homeStore(memKvs(), all.jira).createFacilitiesSpace(req), /A project with that name already exists/)
  assert.equal(all.posts().length, 5)
})
