// A small stand-in for Jira Service Management's REST API: just the calls Office Map makes (search,
// create metadata, bulk create, read/delete an issue, transitions, issue properties). Used by the unit
// tests (app/test/sample.test.mjs) and by the judge-path self-test's local stand-in (`?standin` in the
// page URL, see forge.ts). It never talks to a real site.
import type { JiraFetch, JiraResponse } from './jira.ts'

type Cat = 'new' | 'indeterminate' | 'done'
export interface FakeIssue {
  id: string
  key: string
  project: string
  summary: string
  labels: string[]
  status: string
  created: string
  reporter: string
  properties: Record<string, unknown>
  hasSubtasks?: boolean
  /** raised through the service desk with this request type (a customer request) */
  requestTypeId?: string
}
export interface FakeState {
  issues: FakeIssue[]
  nextId: number
  nextNum: Record<string, number>
  clock: number
}
export interface FakeOptions {
  /** 'jsm': Waiting for support -> In progress -> Resolved. 'no-done': the workflow has no Done status. */
  workflow?: 'jsm' | 'no-done' | 'via-progress'
  /** the Resolve transition's screen asks for a resolution */
  resolutionScreen?: boolean
  labelsOnScreen?: boolean
  /** the edit screen has a Labels field (for adding the label after create) */
  labelsOnEdit?: boolean
  /** issue ids or keys whose label edit is refused */
  failLabelEdit?: string[]
  /** another required field on the create screen that the sample can't fill */
  extraRequired?: string
  /** issue id or key -> HTTP status for its DELETE */
  failDelete?: Record<string, number>
  /** bulk create fails these element numbers */
  failCreate?: number[]
  projects?: string[]
  /** FAC is a service desk (id 3) with request types, so requests can be raised through /rest/servicedeskapi */
  serviceDesk?: boolean
}

const STATUSES: Record<string, Cat> = { 'Waiting for support': 'new', 'In progress': 'indeterminate', Resolved: 'done', Pending: 'indeterminate', 'Waiting for customer': 'indeterminate' }

function transitionsFor(status: string, opt: FakeOptions) {
  const tr = (id: string, name: string, to: string, fields?: unknown) => ({ id, name, to: { name: to, statusCategory: { key: STATUSES[to] } }, ...(fields ? { fields } : {}) })
  const resolveFields = opt.resolutionScreen
    ? { resolution: { required: true, hasDefaultValue: false, allowedValues: [{ id: '10000', name: "Won't do" }, { id: '10001', name: 'Done' }] } }
    : undefined
  if (opt.workflow === 'no-done') {
    if (status === 'Waiting for support') return [tr('11', 'Start progress', 'In progress'), tr('12', 'Pend', 'Pending')]
    return [tr('21', 'Back to queue', 'Waiting for support')]
  }
  if (opt.workflow === 'via-progress') {
    if (status === 'Waiting for support') return [tr('31', 'Start work', 'In progress')]
    if (status === 'In progress') return [tr('41', 'Resolve this issue', 'Resolved', resolveFields), tr('42', 'Back', 'Waiting for support')]
    return [tr('51', 'Reopen', 'Waiting for support')]
  }
  if (status === 'Waiting for support') return [tr('861', 'Respond to customer', 'Waiting for customer'), tr('871', 'Start work', 'In progress'), tr('761', 'Resolve this issue', 'Resolved', resolveFields)]
  if (status === 'In progress') return [tr('881', 'Stop work', 'Waiting for support'), tr('891', 'Resolve this issue', 'Resolved', resolveFields)]
  return [tr('901', 'Reopen', 'Waiting for support')]
}

export function emptyState(): FakeState {
  return { issues: [], nextId: 10100, nextNum: {}, clock: Date.parse('2026-12-03T09:00:00.000Z') }
}

/** Add a request as if someone raised it on the site. */
export function addIssue(state: FakeState, project: string, summary: string, extra: Partial<FakeIssue> = {}): FakeIssue {
  const num = (state.nextNum[project] ?? 1)
  state.nextNum[project] = num + 1
  state.clock += 60_000
  const issue: FakeIssue = {
    id: String(state.nextId++), key: `${project}-${num}`, project, summary, labels: [], status: 'Waiting for support',
    created: new Date(state.clock).toISOString(), reporter: 'Alex Agent', properties: {}, ...extra,
  }
  state.issues.push(issue)
  return issue
}

const res = (status: number, body?: unknown): JiraResponse => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => {
    if (body === undefined) throw new SyntaxError('no body')
    return JSON.parse(JSON.stringify(body))
  },
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
})

export function fakeJira(state: FakeState = emptyState(), opt: FakeOptions = {}, onChange: (s: FakeState) => void = () => {}) {
  const calls: { method: string; path: string; body?: any }[] = []
  const projects = opt.projects ?? ['FAC']
  const find = (idOrKey: string) => state.issues.find((i) => i.id === idOrKey || i.key === idOrKey)
  const view = (i: FakeIssue, props: string[]) => ({
    id: i.id,
    key: i.key,
    fields: {
      summary: i.summary,
      labels: i.labels,
      project: { key: i.project },
      status: { name: i.status, statusCategory: { key: STATUSES[i.status] } },
      created: i.created,
      reporter: i.reporter ? { displayName: i.reporter } : null,
      issuetype: { name: 'Service request' },
    },
    properties: Object.fromEntries(props.filter((p) => p in i.properties).map((p) => [p, i.properties[p]])),
  })

  const fetch: JiraFetch = async (path, init = {}) => {
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(init.body) : undefined
    calls.push({ method, path, body })
    const u = new URL(path, 'https://fake.atlassian.net')
    const p = u.pathname
    let m: RegExpMatchArray | null

    if (p === '/rest/api/3/search/jql' && method === 'POST') {
      const project = /project = "([A-Z0-9_]+)"/.exec(body.jql)?.[1]
      const all = state.issues.filter((i) => i.project === project).sort((a, b) => b.created.localeCompare(a.created) || Number(b.id) - Number(a.id))
      return res(200, { issues: all.map((i) => view(i, body.properties ?? [])), isLast: true })
    }
    if (p === '/rest/servicedeskapi/servicedesk' && opt.serviceDesk) {
      return res(200, { values: [{ id: 1, projectKey: 'HR' }, { id: 3, projectKey: 'FAC' }], isLastPage: true })
    }
    if ((m = p.match(/^\/rest\/servicedeskapi\/servicedesk\/3\/requesttype(?:\/(\d+)\/field)?$/)) && opt.serviceDesk) {
      if (!m[1]) return res(200, { values: [{ id: '10', name: 'Get IT help' }, { id: '11', name: 'Report a maintenance issue' }, { id: '12', name: 'Book a room' }] })
      const f = (fieldId: string, required = false) => ({ fieldId, name: fieldId, required })
      return res(200, { requestTypeFields: [f('summary', true), f('description'), ...(m[1] === '10' ? [f('customfield_10050', true)] : [])] })
    }
    if (p === '/rest/servicedeskapi/request' && method === 'POST' && opt.serviceDesk) {
      if (String(body.serviceDeskId) !== '3') return res(404, { errorMessage: 'Service desk not found' })
      const v = body.requestFieldValues ?? {}
      if (v.labels) return res(400, { errorMessage: "Field 'labels' is not on the request type's form" })
      const i = addIssue(state, 'FAC', v.summary, { reporter: 'You', requestTypeId: String(body.requestTypeId) })
      onChange(state)
      return res(201, { issueId: i.id, issueKey: i.key, requestTypeId: i.requestTypeId, serviceDeskId: '3' })
    }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/createmeta\/([^/]+)\/issuetypes(?:\/(\d+))?$/))) {
      if (!projects.includes(decodeURIComponent(m[1]))) return res(404, { errorMessages: ['No project could be found.'] })
      if (!m[2]) return res(200, { issueTypes: [{ id: '10010', name: 'Sub-task', subtask: true }, { id: '10004', name: 'Service request', subtask: false }, { id: '10005', name: 'Task', subtask: false }] })
      const f = (fieldId: string, required = false, name = fieldId) => ({ fieldId, name, required, hasDefaultValue: false })
      return res(200, {
        fields: [
          f('summary', true, 'Summary'), f('issuetype', true), f('project', true), f('reporter', true), f('description'),
          ...(opt.labelsOnScreen === false ? [] : [f('labels')]),
          ...(opt.extraRequired ? [f(`customfield_${opt.extraRequired}`, true, opt.extraRequired)] : []),
        ],
      })
    }
    if (p === '/rest/api/3/issue/bulk' && method === 'POST') {
      const issues: { id: string; key: string; self: string }[] = []
      const errors: unknown[] = []
      body.issueUpdates.forEach((u: any, n: number) => {
        const f = u.fields
        if (opt.failCreate?.includes(n)) return errors.push({ status: 400, failedElementNumber: n, elementErrors: { errorMessages: [], errors: { summary: 'Summary is too long.' } } })
        if (!projects.includes(f.project?.key)) return errors.push({ status: 400, failedElementNumber: n, elementErrors: { errors: { project: 'valid project is required' } } })
        if (f.labels && opt.labelsOnScreen === false) return errors.push({ status: 400, failedElementNumber: n, elementErrors: { errors: { labels: "Field 'labels' cannot be set. It is not on the appropriate screen, or unknown." } } })
        if (opt.extraRequired) return errors.push({ status: 400, failedElementNumber: n, elementErrors: { errors: { [opt.extraRequired]: `${opt.extraRequired} is required.` } } })
        const props = Object.fromEntries((u.properties ?? []).map((pp: any) => [pp.key, pp.value]))
        const i = addIssue(state, f.project.key, f.summary, { labels: f.labels ?? [], properties: props, reporter: 'You' })
        issues.push({ id: i.id, key: i.key, self: `https://fake.atlassian.net/rest/api/3/issue/${i.id}` })
      })
      onChange(state)
      return res(issues.length ? 201 : 400, { issues, errors })
    }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)\/transitions$/))) {
      const i = find(decodeURIComponent(m[1]))
      if (!i) return res(404, { errorMessages: ['Issue does not exist or you do not have permission to see it.'] })
      const ts = transitionsFor(i.status, opt)
      if (method === 'GET') return res(200, { transitions: u.searchParams.get('expand') === 'transitions.fields' ? ts : ts.map(({ fields: _f, ...t }) => t) })
      const t = ts.find((x) => x.id === body.transition?.id)
      if (!t) return res(400, { errorMessages: ['Transition id is not valid for this issue.'] })
      if (t.fields && !body.fields?.resolution) return res(400, { errors: { resolution: 'Resolution is required.' } })
      i.status = t.to.name
      onChange(state)
      return res(204)
    }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)\/properties\/([^/]+)$/))) {
      const i = find(decodeURIComponent(m[1]))
      const key = decodeURIComponent(m[2])
      if (!i) return res(404, { errorMessages: ['Issue does not exist'] })
      if (method === 'PUT') {
        i.properties[key] = body
        onChange(state)
        return res(200, {})
      }
      return key in i.properties ? res(200, { key, value: i.properties[key] }) : res(404, { errorMessages: ['Property not found'] })
    }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)$/))) {
      const i = find(decodeURIComponent(m[1]))
      if (!i) return res(404, { errorMessages: ['Issue does not exist or you do not have permission to see it.'] })
      if (method === 'PUT') {
        const add = body?.update?.labels?.map((l: any) => l.add).filter(Boolean) ?? []
        if (add.length && (opt.labelsOnEdit === false || opt.failLabelEdit?.includes(i.id) || opt.failLabelEdit?.includes(i.key))) return res(400, { errors: { labels: "Field 'labels' cannot be set. It is not on the appropriate screen, or unknown." } })
        if (body?.fields && 'reporter' in body.fields && body.fields.reporter === null) i.reporter = ''
        i.labels = [...new Set([...i.labels, ...add])]
        onChange(state)
        return res(204)
      }
      if (method === 'DELETE') {
        const fail = opt.failDelete?.[i.id] ?? opt.failDelete?.[i.key]
        if (fail) return res(fail, { errorMessages: ['You do not have permission to delete issues in this project.'] })
        if (i.hasSubtasks && u.searchParams.get('deleteSubtasks') !== 'true') return res(400, { errorMessages: ['The issue has subtasks.'] })
        state.issues = state.issues.filter((x) => x !== i)
        onChange(state)
        return res(204)
      }
      return res(200, view(i, (u.searchParams.get('properties') ?? '').split(',').filter(Boolean)))
    }
    return res(404, { errorMessages: [`fake Jira: no route for ${method} ${p}`] })
  }
  return { fetch, calls, state }
}
