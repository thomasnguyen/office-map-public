// "Load sample office": the prototype's sample office (tickets.ts) created as real requests in the
// project, and the undo that removes them again.
//
// Undo deletes issues on someone's Jira site, so it only ever touches what this file created:
// - every created request carries the label `office-map-sample`, "Sample: " at the start of its
//   summary and the issue property `officeMap.sample` (only Office Map writes that one);
// - the created issue ids are kept in app storage (Forge KVS, one record per project) the moment
//   Jira returns them;
// - undo deletes an issue only if it is in that record AND, read back from Jira just before the
//   delete, still has the same id, is still in the same project, still carries the label and still
//   carries the property. A real request someone labelled by hand isn't in the record, so it's never
//   even read. An issue that's gone already (deleted by hand) is skipped and dropped from the record.
//
// Like jira.ts, nothing here touches @forge/bridge: the Jira calls go through a `JiraFetch` and the
// record through a `SampleStore`, so app/test/sample.test.mjs runs it against a fake Jira.
import { SEED_TICKETS, type Ticket } from './tickets.ts'
import {
  JSON_HEADERS, LOCATION_PROPERTY, SAMPLE_PROPERTY, fail, isProjectKey, locationValue, parseSampleMarker,
  type JiraFetch, type JiraResponse,
} from './jira.ts'

export const SAMPLE_LABEL = 'office-map-sample'
export const SAMPLE_PREFIX = 'Sample: '
/** a record never holds more than this; the sample office is 25 requests */
export const MAX_RECORD = 200

export interface SampleIssue {
  id: string
  key: string
}

/** What "Load sample office" created in one project, kept in app storage. */
export interface SampleRecord {
  v: 1
  projectKey: string
  /** false when the project's create screen had no Labels field: then the property is the only mark */
  labelled: boolean
  issues: SampleIssue[]
  createdAt: string
}

export interface SampleStore {
  get(projectKey: string): Promise<SampleRecord | null>
  /** null clears the record */
  set(projectKey: string, record: SampleRecord | null): Promise<void>
}

const ISSUE_ID = /^\d{1,18}$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/

/** A stored record, checked. Anything malformed, or for another project, counts as no record. */
export function parseRecord(raw: unknown, projectKey: string): SampleRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.v !== 1 || r.projectKey !== projectKey || !Array.isArray(r.issues) || r.issues.length > MAX_RECORD) return null
  const issues: SampleIssue[] = []
  for (const i of r.issues as unknown[]) {
    const { id, key } = (i ?? {}) as Record<string, unknown>
    if (typeof id !== 'string' || !ISSUE_ID.test(id) || typeof key !== 'string' || !ISSUE_KEY.test(key)) return null
    issues.push({ id, key })
  }
  return { v: 1, projectKey, labelled: r.labelled !== false, issues, createdAt: typeof r.createdAt === 'string' ? r.createdAt : '' }
}

/** The sample office in creation order: oldest first, so Jira's "newest first" matches the prototype. */
export function sampleTickets(): Ticket[] {
  return [...SEED_TICKETS].sort((a, b) => b.daysAgo - a.daysAgo)
}

const adf = (text: string) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

export function sampleDescription(t: Ticket): string {
  return (
    `Sample request, made up for Office Map's sample office. In the sample office it was reported by ${t.reporter}` +
    `${t.channel === 'email' ? ' by email' : ''}. Remove every sample request with "Remove sample requests" on the Office Map page.`
  )
}

interface IssueType {
  id: string
  name: string
  subtask?: boolean
}
interface CreateField {
  fieldId: string
  name?: string
  required?: boolean
  hasDefaultValue?: boolean
}

/** A plain request type: "Service request" if there is one, then anything like a task. Never a sub-task. */
export function pickIssueType(types: IssueType[]): IssueType | null {
  const top = types.filter((t) => !t.subtask)
  const by = (re: RegExp) => top.find((t) => re.test(t.name))
  return by(/^\[?(system\]\s*)?service request$/i) ?? by(/service request/i) ?? by(/^task$/i) ?? by(/request|task/i) ?? top[0] ?? null
}

/** fields Jira fills in itself or that every sample request sets */
const FILLED = new Set(['summary', 'issuetype', 'project', 'reporter', 'labels', 'description'])

async function json<T>(res: JiraResponse): Promise<T> {
  return (await res.json()) as T
}

/** How to create a request in this project: which issue type, and whether labels and a description fit on its screen. */
export async function createPlan(fetch: JiraFetch, projectKey: string) {
  const base = `/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes`
  const res = await fetch(`${base}?maxResults=50`, { headers: { Accept: 'application/json' } })
  if (!res.ok) await fail(res, `Reading ${projectKey}'s request types`)
  const body = await json<{ issueTypes?: IssueType[]; values?: IssueType[] }>(res)
  const type = pickIssueType(body.issueTypes ?? body.values ?? [])
  if (!type) throw new Error(`${projectKey} has no issue type Office Map can create requests with.`)
  const fres = await fetch(`${base}/${encodeURIComponent(type.id)}?maxResults=200`, { headers: { Accept: 'application/json' } })
  if (!fres.ok) await fail(fres, `Reading the fields of ${projectKey}'s "${type.name}" requests`)
  const fbody = await json<{ fields?: CreateField[]; values?: CreateField[] }>(fres)
  const fields = fbody.fields ?? fbody.values ?? []
  const missing = fields.filter((f) => f.required && !f.hasDefaultValue && !FILLED.has(f.fieldId))
  if (missing.length) {
    throw new Error(
      `Can't create sample requests in ${projectKey}: its "${type.name}" requests need ${missing.map((f) => f.name ?? f.fieldId).join(', ')}, which the sample office can't fill in.`,
    )
  }
  const has = (id: string) => fields.some((f) => f.fieldId === id)
  return { issueType: type, labels: has('labels'), description: has('description') }
}

export function issueUpdate(t: Ticket, projectKey: string, plan: Awaited<ReturnType<typeof createPlan>>) {
  const properties: { key: string; value: unknown }[] = [{ key: SAMPLE_PROPERTY, value: { v: 1, category: t.category, channel: t.channel } }]
  if (t.roomId && t.x != null && t.z != null) properties.push({ key: LOCATION_PROPERTY, value: locationValue({ roomId: t.roomId, x: t.x, z: t.z }) })
  return {
    fields: {
      project: { key: projectKey },
      issuetype: { id: plan.issueType.id },
      summary: SAMPLE_PREFIX + t.summary,
      ...(plan.labels ? { labels: [SAMPLE_LABEL] } : {}),
      ...(plan.description ? { description: adf(sampleDescription(t)) } : {}),
    },
    properties,
  }
}

interface Transition {
  id: string
  name: string
  to?: { name?: string; statusCategory?: { key?: string } }
  fields?: Record<string, { required?: boolean; hasDefaultValue?: boolean; allowedValues?: { id: string; name?: string }[] }>
}

/** Values for a transition screen's required fields: only a resolution can be filled in. null = can't. */
export function transitionFields(t: Transition): Record<string, unknown> | null {
  const out: Record<string, unknown> = {}
  for (const [id, f] of Object.entries(t.fields ?? {})) {
    if (!f.required || f.hasDefaultValue) continue
    if (id !== 'resolution' || !f.allowedValues?.length) return null
    const pick = f.allowedValues.find((v) => /^done$/i.test(v.name ?? '')) ?? f.allowedValues.find((v) => /fixed|resolved|done/i.test(v.name ?? '')) ?? f.allowedValues[0]
    out.resolution = { id: pick.id }
  }
  return out
}

const PREFER: Record<'done' | 'indeterminate', RegExp[]> = {
  done: [/resolv/i, /done|complete|close/i],
  indeterminate: [/progress/i, /start|work/i],
}

/** Of the transitions into a status category, the best-named one whose screen we can fill. */
export function pickTransition(ts: Transition[], category: 'done' | 'indeterminate') {
  const into = ts.filter((t) => t.to?.statusCategory?.key === category && transitionFields(t) !== null)
  for (const re of PREFER[category]) {
    const hit = into.find((t) => re.test(t.to?.name ?? '') || re.test(t.name))
    if (hit) return hit
  }
  return into[0] ?? null
}

/**
 * Move a request into a status category through the project's own workflow, looking the transitions
 * up each step (ids differ per workflow). To reach Done it may go through one In-progress step first.
 * Returns the status it ended in, or why it couldn't.
 */
export async function moveTo(fetch: JiraFetch, id: string, category: 'done' | 'indeterminate'): Promise<{ ok: true; status: string } | { ok: false; why: string }> {
  const path = `/rest/api/3/issue/${encodeURIComponent(id)}/transitions`
  let stepped = false
  for (let hop = 0; hop < 3; hop++) {
    const res = await fetch(`${path}?expand=transitions.fields`, { headers: { Accept: 'application/json' } })
    if (!res.ok) return { ok: false, why: `reading transitions failed (HTTP ${res.status})` }
    const ts = (await json<{ transitions?: Transition[] }>(res)).transitions ?? []
    const direct = pickTransition(ts, category)
    const via = !direct && category === 'done' && !stepped ? pickTransition(ts, 'indeterminate') : null
    const t = direct ?? via
    if (!t) {
      return { ok: false, why: category === 'done' ? 'the workflow has no transition to a Done status from here' : 'the workflow has no transition to an In-progress status from here' }
    }
    const post = await fetch(path, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ transition: { id: t.id }, fields: transitionFields(t) ?? {} }) })
    if (!post.ok) return { ok: false, why: `"${t.name}" was refused (HTTP ${post.status})` }
    if (direct) return { ok: true, status: t.to?.name ?? category }
    stepped = true
  }
  return { ok: false, why: 'no Done status within three steps' }
}

/** Run `fn` over `items`, `n` at a time. */
async function pool<T, R>(items: T[], n: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i], i)
      }
    }),
  )
  return out
}

export interface LoadResult {
  created: SampleIssue[]
  labelled: boolean
  resolved: number
  inProgress: number
  /** sample requests left in their first status, and why */
  notMoved: { key: string; why: string }[]
  /** requests Jira refused to create, in words */
  createErrors: string[]
}

type Progress = (text: string) => void

/**
 * Create the sample office in `projectKey`: one bulk create (spots and the sample mark go in with it),
 * the record saved straight after, then the resolved and in-progress ones moved through the workflow.
 * Refuses if the project already has sample requests from Office Map.
 */
export async function loadSampleOffice(fetch: JiraFetch, store: SampleStore, projectKey: string, progress: Progress = () => {}): Promise<LoadResult> {
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  const existing = await store.get(projectKey)
  if (existing?.issues.length) throw new Error(`${projectKey} already has ${existing.issues.length} sample requests from Office Map. Remove them first.`)

  progress(`Checking how ${projectKey} creates requests…`)
  const plan = await createPlan(fetch, projectKey)
  const tickets = sampleTickets()
  progress(`Creating ${tickets.length} sample requests…`)

  const created: { issue: SampleIssue; ticket: Ticket }[] = []
  const createErrors: string[] = []
  for (let start = 0; start < tickets.length; start += 50) {
    const chunk = tickets.slice(start, start + 50)
    const res = await fetch('/rest/api/3/issue/bulk', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ issueUpdates: chunk.map((t) => issueUpdate(t, projectKey, plan)) }),
    })
    let body: { issues?: { id: string; key: string }[]; errors?: { failedElementNumber?: number; elementErrors?: { errorMessages?: string[]; errors?: Record<string, string> } }[] } = {}
    try {
      body = await json(res)
    } catch {
      // no JSON body
    }
    const made = (body.issues ?? []).filter((i) => ISSUE_ID.test(String(i.id)) && ISSUE_KEY.test(String(i.key))).map((i) => ({ id: String(i.id), key: String(i.key) }))
    for (const e of body.errors ?? []) {
      const words = [...(e.elementErrors?.errorMessages ?? []), ...Object.values(e.elementErrors?.errors ?? {})].join('; ')
      if (words && !createErrors.includes(words)) createErrors.push(words)
    }
    if (!made.length) {
      if (!res.ok) {
        const why = createErrors.length ? `: ${createErrors.join('; ')}` : ''
        throw Object.assign(new Error(`Creating sample requests in ${projectKey} failed (HTTP ${res.status})${why}`), { status: res.status })
      }
      continue
    }
    // Jira lists the created issues in request order, skipping the ones that failed
    const failed = new Set((body.errors ?? []).map((e) => e.failedElementNumber))
    const okTickets = chunk.filter((_, i) => !failed.has(i))
    const mapped = okTickets.length === made.length
    made.forEach((issue, i) => created.push({ issue, ticket: mapped ? okTickets[i] : { ...okTickets[0], status: 'open' } }))

    // Record what exists before doing anything else with it. If the record can't be written, the
    // undo couldn't find these later, so take them straight back out.
    const record: SampleRecord = { v: 1, projectKey, labelled: plan.labels, issues: created.map((c) => c.issue), createdAt: new Date().toISOString() }
    try {
      await store.set(projectKey, record)
    } catch (e) {
      await pool(made, 4, (m) => fetch(`/rest/api/3/issue/${encodeURIComponent(m.id)}`, { method: 'DELETE' }).catch(() => null))
      throw new Error(`Couldn't save the list of sample requests, so the ones just created were deleted again. ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const toMove = created.filter((c) => c.ticket.status !== 'open')
  let resolved = 0
  let inProgress = 0
  const notMoved: LoadResult['notMoved'] = []
  if (toMove.length) progress(`Moving ${toMove.length} sample requests through ${projectKey}'s workflow…`)
  await pool(toMove, 4, async ({ issue, ticket }) => {
    const r = await moveTo(fetch, issue.id, ticket.status === 'done' ? 'done' : 'indeterminate')
    if (!r.ok) return notMoved.push({ key: issue.key, why: r.why })
    if (ticket.status === 'done') resolved++
    else inProgress++
  })
  return { created: created.map((c) => c.issue), labelled: plan.labels, resolved, inProgress, notMoved, createErrors }
}

export interface RemoveResult {
  deleted: string[]
  /** in the record but already gone from Jira */
  gone: string[]
  /** in the record but no longer looks like a sample request: left alone and dropped from the record */
  kept: { key: string; why: string }[]
  /** Jira refused the delete: still in the record, so the next undo tries again */
  failed: { key: string; why: string }[]
}

/** Why this issue (read back from Jira) must not be deleted, or null if it's provably ours. */
export function refuseDelete(issue: unknown, rec: SampleIssue, record: SampleRecord): string | null {
  const i = (issue ?? {}) as { id?: unknown; key?: unknown; fields?: { labels?: unknown; project?: { key?: unknown } }; properties?: Record<string, unknown> }
  if (String(i.id) !== rec.id) return 'Jira returned a different issue'
  if (i.fields?.project?.key !== record.projectKey) return `it has moved out of ${record.projectKey}`
  const labels = Array.isArray(i.fields?.labels) ? i.fields.labels : []
  if (record.labelled && !labels.includes(SAMPLE_LABEL)) return `the ${SAMPLE_LABEL} label was removed`
  if (!parseSampleMarker(i.properties?.[SAMPLE_PROPERTY])) return 'its sample mark was removed'
  return null
}

/** Delete the sample requests Office Map created in `projectKey`, and nothing else. */
export async function removeSampleOffice(fetch: JiraFetch, store: SampleStore, projectKey: string, progress: Progress = () => {}): Promise<RemoveResult> {
  const out: RemoveResult = { deleted: [], gone: [], kept: [], failed: [] }
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  const record = await store.get(projectKey)
  if (!record?.issues.length) return out
  progress(`Removing ${record.issues.length} sample requests…`)
  const retry: SampleIssue[] = []
  await pool(record.issues, 4, async (rec) => {
    const path = `/rest/api/3/issue/${encodeURIComponent(rec.id)}`
    const res = await fetch(`${path}?fields=labels,project&properties=${encodeURIComponent(SAMPLE_PROPERTY)}`, { headers: { Accept: 'application/json' } })
    if (res.status === 404) return out.gone.push(rec.key)
    if (!res.ok) {
      retry.push(rec)
      return out.failed.push({ key: rec.key, why: `couldn't read it (HTTP ${res.status})` })
    }
    const why = refuseDelete(await json(res), rec, record)
    if (why) return out.kept.push({ key: rec.key, why })
    const del = await fetch(path, { method: 'DELETE' })
    if (del.ok) return out.deleted.push(rec.key)
    if (del.status === 404) return out.gone.push(rec.key)
    retry.push(rec)
    out.failed.push({ key: rec.key, why: del.status === 403 ? 'Jira says you lack the Delete issues permission' : `the delete was refused (HTTP ${del.status})` })
  })
  await store.set(projectKey, retry.length ? { ...record, issues: record.issues.filter((r) => retry.includes(r)) } : null)
  return out
}

/** An in-memory record store, for tests and the local stand-in. */
export function memoryStore(init: Record<string, unknown> = {}): SampleStore & { data: Record<string, unknown> } {
  const data = { ...init }
  return {
    data,
    get: async (k) => parseRecord(data[k], k),
    set: async (k, r) => {
      if (r) data[k] = JSON.parse(JSON.stringify(r))
      else delete data[k]
    },
  }
}
