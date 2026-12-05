// "Load sample office": the prototype's sample office (tickets.ts) created as real requests in the
// project, and the undo that removes them again.
//
// Undo deletes issues on someone's Jira site, so it only ever touches what this file created:
// - every created request carries the label `office-map-sample`, "Sample: " at the start of its
//   summary and the issue property `officeMap.sample` (only Office Map writes that one). A load that
//   can't put the label on every request takes them all back out: no unlabelled sample requests.
// - each load's issue ids go into app storage (Forge KVS) under the load's own key, written before the
//   first request is created and updated the moment Jira returns ids. No load ever overwrites another's.
// - one load or undo at a time per project: a lock key written with "fail if it exists".
// - undo deletes an issue only if it is in a stored batch AND, read back from Jira just before the
//   delete, has the same id, is still in the same project, still carries the label, still carries the
//   property with that batch's id in it and its summary still starts "Sample: ". Nothing in storage can
//   switch a check off.
//   A real request someone labelled by hand isn't in a batch, so it's never even read.
//
// Like jira.ts, nothing here touches @forge/bridge: the Jira calls go through a `JiraFetch` and storage
// through a `SampleStore`, so app/test/sample.test.mjs runs it against a fake Jira.
import { SEED_TICKETS, type Ticket } from './tickets.ts'
import { SAMPLE } from './office.ts'
import { extraFields, extraValues, type ExtraField, type RequestTypeField } from '../../../../shared/requestForm.js'
import {
  JSON_HEADERS, LOCATION_PROPERTY, SAMPLE_PROPERTY, fail, isProjectKey, locationValue, parseSampleMarker,
  type JiraFetch, type JiraResponse, type PinLocation,
} from './jira.ts'

export const SAMPLE_LABEL = 'office-map-sample'
export const SAMPLE_PREFIX = 'Sample: '
/** a batch never holds more than this; the sample office is 25 requests */
export const MAX_BATCH = 200
/** a lock older than this is a load that died half way; storage drops it (TTL) */
export const LOCK_MINUTES = 15

export interface SampleIssue {
  id: string
  key: string
}

/** A room note the sample office made (brief 37): its id and room, so the undo deletes that note and no other. */
export interface SampleNoteRef {
  id: string
  roomId: string
}

/** One load's requests (and its room note), kept in app storage under its own key. */
export interface SampleBatch {
  v: 1
  /** the load's random token, also its storage key */
  id: string
  projectKey: string
  issues: SampleIssue[]
  /** room notes this load saved; missing on loads from before brief 37 */
  notes?: SampleNoteRef[]
  createdAt: string
}

/** The one room note the sample office seeds, so the tour's "Read a room note" has a note to read. Labelled, like the requests. */
export const SAMPLE_NOTE_PREFIX = 'Sample note: '
export const SAMPLE_NOTE = {
  roomId: 'l1-harbour',
  category: 'hvac' as const,
  /** the resolved sample request it says it came from (its key in data/tickets.ts) */
  fromSeed: 'FAC-119',
  author: 'Sam W. (sample)',
  text: `${SAMPLE_NOTE_PREFIX}Harbour shares an air zone with Summit, so it runs cold on busy mornings. Resetting the thermostat doesn't stick; building management has to rebalance the zone.`,
}

/** Room notes, as the load and the undo need them (the queue page's notesApi; left out, no note is seeded or deleted). */
export interface SampleNotes {
  save(n: { roomId: string; text: string; fromKey: string | null; category: string; author: string; approved: boolean }): Promise<{ id: string }>
  remove(roomId: string, id: string): Promise<void>
  /** every room's notes; when given, a room that already has an approved sample note isn't given a second one */
  list?(): Promise<{ roomId: string; text: string; approved: boolean }[]>
}

export interface SampleStatus {
  batches: SampleBatch[]
  /** a load or undo is running (or died less than LOCK_MINUTES ago) */
  pending: { op: 'load' | 'remove'; startedAt: number } | null
}

export type BeginResult = { ok: true } | { ok: false; why: 'exists' | 'busy' }

export interface SampleStore {
  status(projectKey: string): Promise<SampleStatus>
  /**
   * Take the project's lock ('busy' if someone holds it), then for a load refuse if any batch exists.
   * The lock is written atomically: two callers can't both get it.
   */
  begin(projectKey: string, token: string, op: 'load' | 'remove'): Promise<BeginResult>
  /** release the lock, if it's still ours */
  end(projectKey: string, token: string): Promise<void>
  /** write one batch under its own key */
  put(projectKey: string, batch: SampleBatch): Promise<void>
  remove(projectKey: string, batchId: string): Promise<void>
}

const ISSUE_ID = /^\d{1,18}$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const NOTE_ID = /^note-[a-z0-9-]{4,64}$/
const ROOM_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_NOTES = 10
export const TOKEN = /^[a-f0-9]{32}$/

/** A stored batch, checked. Anything malformed, or for another project, counts as no batch. */
export function parseBatch(raw: unknown, projectKey: string): SampleBatch | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.v !== 1 || r.projectKey !== projectKey || typeof r.id !== 'string' || !TOKEN.test(r.id)) return null
  if (!Array.isArray(r.issues) || r.issues.length > MAX_BATCH) return null
  const issues: SampleIssue[] = []
  for (const i of r.issues as unknown[]) {
    const { id, key } = (i ?? {}) as Record<string, unknown>
    if (typeof id !== 'string' || !ISSUE_ID.test(id) || typeof key !== 'string' || !ISSUE_KEY.test(key)) return null
    issues.push({ id, key })
  }
  // a note ref that doesn't look like one is dropped: the undo then never asks storage to delete it
  const notes: SampleNoteRef[] = (Array.isArray(r.notes) ? (r.notes as unknown[]) : [])
    .slice(0, MAX_NOTES)
    .map((n) => (n ?? {}) as Record<string, unknown>)
    .filter((n) => typeof n.id === 'string' && NOTE_ID.test(n.id) && typeof n.roomId === 'string' && ROOM_ID.test(n.roomId))
    .map((n) => ({ id: n.id as string, roomId: n.roomId as string }))
  return { v: 1, id: r.id, projectKey, issues, ...(notes.length ? { notes } : {}), createdAt: typeof r.createdAt === 'string' ? r.createdAt : '' }
}

export function newToken(): string {
  return crypto.randomUUID().replace(/-/g, '')
}

/** The sample office in creation order: oldest first, so Jira's "newest first" matches the prototype. */
export function sampleTickets(): Ticket[] {
  return [...SEED_TICKETS].sort((a, b) => b.daysAgo - a.daysAgo)
}

/**
 * Where a sample request sits. A request the prototype knows only by room (FAC-137, raised by email)
 * gets the middle of its room: a spot needs x and z, and without one it would lose its room.
 */
export function sampleSpot(t: Ticket): PinLocation | null {
  if (!t.roomId) return null
  if (t.x != null && t.z != null) return locationValue({ roomId: t.roomId, x: t.x, z: t.z })
  // always the sample office's rooms: under a company's own plan these show as "No location yet"
  const room = SAMPLE.rooms.find((r) => r.id === t.roomId)
  return room ? locationValue({ roomId: room.id, x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 }) : null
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

/** How to create a request in this project: which issue type, and whether labels and a description fit on its create screen. */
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

interface RequestType {
  id: string
  name: string
}
export { fillField, extraFields } from '../../../../shared/requestForm.js'
export type { ExtraField } from '../../../../shared/requestForm.js'
/** How to raise sample requests through the service desk, so they're real help-center requests. */
export interface DeskPlan {
  serviceDeskId: string
  requestType: RequestType
  description: boolean
  labels: boolean
  /** the form's other required fields, filled in (brief 33: the Facilities template's maintenance form) */
  extra?: ExtraField[]
}

/** Maintenance first ("Report a maintenance issue"), then anything that sounds like reporting a fault. */
const REQUEST_PREFER = [/maintenance/i, /repair|fix|broken|fault|problem|issue/i, /facilit/i, /request|report/i]

/** Of a desk's request types (with their forms), the best one whose required fields the sample can fill. */
export function pickRequestType(types: (RequestType & { fields: RequestTypeField[] })[]) {
  const fillable = types.filter((t) => extraFields(t.fields) !== null)
  for (const re of REQUEST_PREFER) {
    const hit = fillable.find((t) => re.test(t.name))
    if (hit) return hit
  }
  return fillable[0] ?? null
}

/**
 * The project's service desk and a request type to raise sample requests with, looked up (ids differ per
 * site). null when the project isn't a service desk or no request type fits: then the sample office is
 * created as plain issues instead.
 */
export async function deskPlan(fetch: JiraFetch, projectKey: string, preferTypeId: string | null = null): Promise<DeskPlan | null> {
  const get = (p: string) => fetch(p, { headers: { Accept: 'application/json' } }).catch(() => null)
  let desk: { id: string } | undefined
  for (let start = 0; !desk && start < 1000; start += 50) {
    const res = await get(`/rest/servicedeskapi/servicedesk?start=${start}&limit=50`)
    if (!res?.ok) return null
    const body = await json<{ values?: { id: string | number; projectKey?: string }[]; isLastPage?: boolean }>(res)
    const hit = (body.values ?? []).find((d) => d.projectKey === projectKey)
    if (hit) desk = { id: String(hit.id) }
    else if (body.isLastPage !== false) break
  }
  if (!desk) return null
  const base = `/rest/servicedeskapi/servicedesk/${encodeURIComponent(desk.id)}/requesttype`
  const tres = await get(`${base}?limit=100`)
  if (!tres?.ok) return null
  const types = ((await json<{ values?: RequestType[] }>(tres)).values ?? []).map((t) => ({ id: String(t.id), name: String(t.name ?? '') }))
  // read forms in order of preference until one fits, so a desk with many types costs few calls
  // the request type an admin chose for Office Map (brief 31) goes first, if its form is one the sample can fill
  const ranked = [...types].sort((a, b) => (a.id === preferTypeId ? -1 : b.id === preferTypeId ? 1 : rank(a.name) - rank(b.name)))
  for (const t of ranked) {
    const fres = await get(`${base}/${encodeURIComponent(t.id)}/field`)
    if (!fres?.ok) continue
    const fields = (await json<{ requestTypeFields?: RequestTypeField[] }>(fres)).requestTypeFields ?? []
    if (pickRequestType([{ ...t, fields }])) {
      const has = (id: string) => fields.some((f) => f.fieldId === id)
      return { serviceDeskId: desk.id, requestType: t, description: has('description'), labels: has('labels'), extra: extraFields(fields) ?? [] }
    }
  }
  return null
}
function rank(name: string) {
  const i = REQUEST_PREFER.findIndex((re) => re.test(name))
  return i < 0 ? REQUEST_PREFER.length : i
}

/** The service desk request body for one sample request. Raised by the signed-in user (no raiseOnBehalfOf). */
export function requestBody(t: Ticket, plan: DeskPlan) {
  return {
    serviceDeskId: plan.serviceDeskId,
    requestTypeId: plan.requestType.id,
    requestFieldValues: {
      summary: SAMPLE_PREFIX + t.summary,
      ...(plan.description ? { description: sampleDescription(t) } : {}),
      ...(plan.labels ? { labels: [SAMPLE_LABEL] } : {}),
      ...extraValues(plan.extra, sampleWhere(t)),
    },
  }
}

/** The room as words, for a form's location text field: "Level 1 · Kitchen" (the sample office's names). */
export function sampleWhere(t: Ticket): string {
  const room = SAMPLE.rooms.find((r) => r.id === t.roomId)
  return room ? `Level ${room.floor} · ${room.name}` : 'Not given (sample request)'
}

/** `batch` ties the request to the load that made it: undo checks it against the stored batch. */
export function issueUpdate(t: Ticket, projectKey: string, plan: Awaited<ReturnType<typeof createPlan>>, batch: string) {
  const properties: { key: string; value: unknown }[] = [{ key: SAMPLE_PROPERTY, value: { v: 1, category: t.category, channel: t.channel, batch } }]
  const spot = sampleSpot(t)
  if (spot) properties.push({ key: LOCATION_PROPERTY, value: spot })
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
    if (id !== 'resolution') return null
    // a site with no resolutions at all (thomasnguyen.atlassian.net, a fresh JSM site, brief 34): the screen marks
    // Resolution required but lists nothing, and Jira accepts the transition without one (checked: 204, Done)
    if (!f.allowedValues?.length) continue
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

const words = (e: unknown) => (e instanceof Error ? e.message : String(e))
const keysOf = (xs: { key: string }[]) => (xs.length > 5 ? `${xs.slice(0, 5).map((x) => x.key).join(', ')} and ${xs.length - 5} more` : xs.map((x) => x.key).join(', '))

/** A load that failed part way, after creating requests. `remaining` is how many are still on the site. */
export class SampleLoadError extends Error {
  remaining: number
  constructor(message: string, remaining: number) {
    super(message)
    this.remaining = remaining
  }
}

/**
 * Take back what a failed load created: delete each one (these ids came straight from Jira's create
 * response in this same load), check every outcome, and keep whatever couldn't be deleted in the
 * batch so "Remove sample requests" can try again. Throws a SampleLoadError that says how many remain.
 */
async function rollback(fetch: JiraFetch, store: SampleStore, batch: SampleBatch, reason: string, labelled: boolean): Promise<never> {
  const total = batch.issues.length
  const remain: { issue: SampleIssue; why: string }[] = []
  await pool(batch.issues, 4, async (issue) => {
    try {
      const res = await fetch(`/rest/api/3/issue/${encodeURIComponent(issue.id)}`, { method: 'DELETE' })
      if (res.ok || res.status === 404) return
      remain.push({ issue, why: res.status === 403 ? 'Jira says you lack the Delete issues permission' : `the delete was refused (HTTP ${res.status})` })
    } catch (e) {
      remain.push({ issue, why: words(e) })
    }
  })
  const left = remain.map((r) => r.issue)
  // everything left stays on the list: Remove deletes the labelled ones, leaves any unlabelled ones
  // alone, and a second load is refused while the list isn't empty
  const keep = left
  let listed = false
  try {
    if (keep.length) await store.put(batch.projectKey, { ...batch, issues: keep })
    else await store.remove(batch.projectKey, batch.id)
    listed = true
  } catch {
    // storage is down: say so below
  }
  let msg = `${reason} ${total - left.length} of the ${total} sample requests just created ${total - left.length === 1 ? 'was' : 'were'} deleted again.`
  if (left.length) {
    msg += ` ${left.length} remain${left.length === 1 ? 's' : ''} in ${batch.projectKey} (${keysOf(left)}): ${remain[0].why}.`
    msg += !listed
      ? ` Office Map couldn't list them either, so "Remove sample requests" won't find them. Delete them in Jira: ${labelled ? `search labels = ${SAMPLE_LABEL}` : 'their summaries start with "Sample:"'}.`
      : labelled
        ? ` ${left.length === 1 ? 'It is' : 'They are'} still on Office Map's list, so "Remove sample requests" can try again.`
        : ` ${left.length === 1 ? 'It is' : 'They are'} still on Office Map's list: "Remove sample requests" deletes the ones that carry the ${SAMPLE_LABEL} label and leaves any without it alone. Delete those in Jira: their summaries start with "Sample:".`
  }
  throw new SampleLoadError(msg, left.length)
}

/**
 * Raise the sample office as service desk requests, 3 at a time. Each id is recorded in the batch the
 * moment Jira returns it, then the request gets the sample mark, its spot and the label. Any of those
 * failing takes the whole load back out (rollback): no sample request is left unmarked or unlabelled.
 */
async function createAsRequests(
  fetch: JiraFetch, store: SampleStore, batch: SampleBatch, tickets: Ticket[], plan: DeskPlan, createErrors: string[], reporterKept: string[],
): Promise<{ issue: SampleIssue; ticket: Ticket }[]> {
  const created: { issue: SampleIssue; ticket: Ticket }[] = []
  const failures: string[] = []
  // storage writes go one after another, each with the whole list as it is then: the last one is complete
  let saving: Promise<void> = Promise.resolve()
  const record = () => (saving = saving.then(() => store.put(batch.projectKey, { ...batch, issues: created.map((c) => c.issue) })))
  await pool(tickets, 3, async (ticket) => {
    if (failures.length) return
    let res: JiraResponse
    try {
      res = await fetch('/rest/servicedeskapi/request', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(requestBody(ticket, plan)) })
    } catch (e) {
      if (!createErrors.includes(words(e))) createErrors.push(words(e))
      return
    }
    let body: { issueId?: unknown; issueKey?: unknown; errorMessage?: string; errorMessages?: string[] } = {}
    try {
      body = await json(res)
    } catch {
      // no JSON body
    }
    if (!res.ok || !ISSUE_ID.test(String(body.issueId)) || !ISSUE_KEY.test(String(body.issueKey))) {
      const w = body.errorMessage ?? body.errorMessages?.[0] ?? `HTTP ${res.status}`
      if (!createErrors.includes(w)) createErrors.push(w)
      return
    }
    const issue = { id: String(body.issueId), key: String(body.issueKey) }
    created.push({ issue, ticket })
    batch.issues = created.map((c) => c.issue)
    try {
      await record()
    } catch (e) {
      return void failures.push(`Couldn't save the list of sample requests (${words(e)}).`)
    }
    const path = `/rest/api/3/issue/${encodeURIComponent(issue.id)}`
    const props: [string, unknown][] = [[SAMPLE_PROPERTY, { v: 1, category: ticket.category, channel: ticket.channel, reporter: ticket.reporter, batch: batch.id }]]
    const spot = sampleSpot(ticket)
    if (spot) props.push([LOCATION_PROPERTY, spot])
    for (const [key, value] of props) {
      const r = await fetch(`${path}/properties/${encodeURIComponent(key)}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) }).catch(() => null)
      if (!r?.ok) return void failures.push(`Jira wouldn't store Office Map's ${key} on ${issue.key} (${r ? `HTTP ${r.status}` : 'no response'})`)
    }
    if (!plan.labels) {
      const r = await fetch(`${path}?notifyUsers=false`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ update: { labels: [{ add: SAMPLE_LABEL }] } }) }).catch(() => null)
      if (!r?.ok) return void failures.push(`${batch.projectKey} won't take the label ${SAMPLE_LABEL} on its requests (${r ? `HTTP ${r.status}` : 'no response'})`)
    }
    // Best effort, never fatal: the made-up text (the maintenance form often has no description), and no
    // reporter, so the request isn't the loading admin's own: in the help center they get "Add me", as a
    // colleague would. Their made-up reporter is in the sample mark. notifyUsers=false: nobody is emailed.
    const edit = (fields: Record<string, unknown>) =>
      fetch(`${path}?notifyUsers=false`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ fields }) }).then((r) => r.ok, () => false)
    if (!plan.description) await edit({ description: adf(sampleDescription(ticket)) })
    if (!(await edit({ reporter: null }))) reporterKept.push(issue.key)
  })
  batch.issues = created.map((c) => c.issue)
  const saved = await saving.then(() => true, () => false)
  if (failures.length || !saved) {
    const why = failures[0] ?? "Couldn't save the list of sample requests."
    await rollback(fetch, store, batch, `${why.replace(/\.$/, '')}, so the sample office wasn't loaded: Office Map only leaves sample requests it can find and remove again.`, false)
  }
  return created
}

export interface LoadResult {
  created: SampleIssue[]
  resolved: number
  inProgress: number
  /** sample requests left in their first status, and why */
  notMoved: { key: string; why: string }[]
  /** requests Jira refused to create, in words */
  createErrors: string[]
  /** service desk requests whose reporter (the loading admin) couldn't be cleared: they show "You raised" in the help center */
  reporterKept?: string[]
  /** the sample room note this load saved (only when the caller passed room notes) */
  note?: SampleNoteRef | null
  /** why the sample room note wasn't added, in words */
  noteError?: string
}

type Progress = (text: string) => void

const BUSY = (key: string) => `A sample office is being loaded or removed in ${key} right now. Try again in a minute.`

/**
 * Create the sample office in `projectKey`: take the lock, write the (empty) batch, one bulk create
 * (spots and the sample mark go in with it), the batch updated straight after, the label added by an
 * edit if the create screen had no Labels field, then the resolved and in-progress ones moved through
 * the workflow. Refuses while a load or undo is running or the project already has sample requests.
 */
export async function loadSampleOffice(fetch: JiraFetch, store: SampleStore, projectKey: string, progress: Progress = () => {}, requestTypeId: string | null = null, notes: SampleNotes | null = null): Promise<LoadResult> {
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  const token = newToken()
  const begun = await store.begin(projectKey, token, 'load')
  if (!begun.ok) throw new Error(begun.why === 'busy' ? BUSY(projectKey) : `${projectKey} already has sample requests from Office Map. Remove them first.`)
  try {
    progress(`Checking how ${projectKey} creates requests…`)
    // a service desk project gets real customer requests (they show in the help center); others plain issues
    const desk = await deskPlan(fetch, projectKey, requestTypeId)
    const plan = desk ? null : await createPlan(fetch, projectKey)
    const tickets = sampleTickets()
    // the pending marker: this load's batch exists before any request does
    const batch: SampleBatch = { v: 1, id: token, projectKey, issues: [], createdAt: new Date().toISOString() }
    await store.put(projectKey, batch)
    progress(`Creating ${tickets.length} sample requests…`)

    let created: { issue: SampleIssue; ticket: Ticket }[] = []
    const createErrors: string[] = []
    const reporterKept: string[] = []
    if (desk) created = await createAsRequests(fetch, store, batch, tickets, desk, createErrors, reporterKept)
    else for (let start = 0; start < tickets.length; start += 50) {
      const chunk = tickets.slice(start, start + 50)
      let res: JiraResponse
      try {
        res = await fetch('/rest/api/3/issue/bulk', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ issueUpdates: chunk.map((t) => issueUpdate(t, projectKey, plan!, token)) }),
        })
      } catch (e) {
        if (created.length) await rollback(fetch, store, batch, `Creating sample requests failed: ${words(e)}.`, plan!.labels)
        throw e
      }
      let body: { issues?: { id: string; key: string }[]; errors?: { failedElementNumber?: number; elementErrors?: { errorMessages?: string[]; errors?: Record<string, string> } }[] } = {}
      try {
        body = await json(res)
      } catch {
        // no JSON body
      }
      const made = (body.issues ?? []).filter((i) => ISSUE_ID.test(String(i.id)) && ISSUE_KEY.test(String(i.key))).map((i) => ({ id: String(i.id), key: String(i.key) }))
      for (const e of body.errors ?? []) {
        const w = [...(e.elementErrors?.errorMessages ?? []), ...Object.values(e.elementErrors?.errors ?? {})].join('; ')
        if (w && !createErrors.includes(w)) createErrors.push(w)
      }
      if (!made.length) {
        if (!res.ok) {
          const why = createErrors.length ? `: ${createErrors.join('; ')}` : ''
          const msg = `Creating sample requests in ${projectKey} failed (HTTP ${res.status})${why}.`
          if (created.length) await rollback(fetch, store, batch, msg, plan!.labels)
          throw new Error(msg)
        }
        continue
      }
      // Jira lists the created issues in request order, skipping the ones that failed
      const failed = new Set((body.errors ?? []).map((e) => e.failedElementNumber))
      const okTickets = chunk.filter((_, i) => !failed.has(i))
      const mapped = okTickets.length === made.length
      made.forEach((issue, i) => created.push({ issue, ticket: mapped ? okTickets[i] : { ...okTickets[0], status: 'open' } }))
      batch.issues = created.map((c) => c.issue)
      // Record what exists before doing anything else with it. If it can't be recorded, the undo
      // couldn't find it later, so take it straight back out.
      try {
        await store.put(projectKey, batch)
      } catch (e) {
        await rollback(fetch, store, batch, `Couldn't save the list of sample requests (${words(e)}).`, plan!.labels)
      }
    }
    if (!created.length) {
      await store.remove(projectKey, batch.id)
      throw new Error(`Jira didn't create any sample requests in ${projectKey}${createErrors.length ? `: ${createErrors[0]}` : '.'}`)
    }

    // The create screen had no Labels field: add the label with an edit. If any request won't take
    // it, the load is refused and everything it made is taken back out.
    if (plan && !plan.labels) {
      progress(`Labelling ${created.length} sample requests…`)
      const refused: string[] = []
      await pool(created, 4, async ({ issue }) => {
        const res = await fetch(`/rest/api/3/issue/${encodeURIComponent(issue.id)}?notifyUsers=false`, {
          method: 'PUT',
          headers: JSON_HEADERS,
          body: JSON.stringify({ update: { labels: [{ add: SAMPLE_LABEL }] } }),
        }).catch(() => null)
        if (!res?.ok) refused.push(res ? `HTTP ${res.status}` : 'no response')
      })
      if (refused.length) {
        await rollback(fetch, store, batch, `${projectKey} won't take the label ${SAMPLE_LABEL} on its requests (${refused[0]}), so the sample office wasn't loaded: Office Map only leaves sample requests it can find and remove again.`, false)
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
    const out: LoadResult = { created: created.map((c) => c.issue), resolved, inProgress, notMoved, createErrors, reporterKept }
    if (notes) Object.assign(out, await seedNote(store, batch, created, notMoved, notes, progress))
    return out
  } finally {
    await store.end(projectKey, token).catch(() => {})
  }
}

/**
 * One approved room note on Harbour, from its resolved sample request (brief 37). It is written to the batch
 * straight away, so the undo finds it; if it can't be recorded it is taken back out. Never fails the load.
 */
async function seedNote(
  store: SampleStore,
  batch: SampleBatch,
  created: { issue: SampleIssue; ticket: Ticket }[],
  notMoved: LoadResult['notMoved'],
  notes: SampleNotes,
  progress: Progress,
): Promise<Pick<LoadResult, 'note' | 'noteError'>> {
  const from = created.find((c) => c.ticket.key === SAMPLE_NOTE.fromSeed)
  // the note says which resolved request it came from: no such request, or it didn't reach Done, no note
  if (!from || from.ticket.status !== 'done' || notMoved.some((n) => n.key === from.issue.key)) return { note: null }
  // Room notes belong to the room, not the space: a second space's sample office on the same site would put the
  // same note on Harbour twice (seen on the fresh site, brief 38). One sample note per room is enough.
  const there = (await notes.list?.().catch(() => [])) ?? []
  if (there.some((n) => n.roomId === SAMPLE_NOTE.roomId && n.approved && n.text.startsWith(SAMPLE_NOTE_PREFIX))) return { note: null }
  progress('Adding the sample room note…')
  let saved: { id: string }
  try {
    saved = await notes.save({ roomId: SAMPLE_NOTE.roomId, text: SAMPLE_NOTE.text, fromKey: from.issue.key, category: SAMPLE_NOTE.category, author: SAMPLE_NOTE.author, approved: true })
  } catch (e) {
    return { note: null, noteError: words(e) }
  }
  const note = { id: saved.id, roomId: SAMPLE_NOTE.roomId }
  try {
    batch.notes = [note]
    await store.put(batch.projectKey, batch)
    return { note }
  } catch (e) {
    delete batch.notes
    await notes.remove(note.roomId, note.id).catch(() => {})
    return { note: null, noteError: `it couldn't be listed for removal (${words(e)})` }
  }
}

export interface RemoveResult {
  /** sample room notes deleted (only when the batches listed any) */
  notes?: number
  /** a listed room note that couldn't be deleted: still in the batch, so the next undo tries again */
  noteFailed?: string[]
  deleted: string[]
  /** in a batch but already gone from Jira */
  gone: string[]
  /** in a batch but no longer looks like a sample request: left alone and dropped from the batch */
  kept: { key: string; why: string }[]
  /** Jira refused the delete: still in the batch, so the next undo tries again */
  failed: { key: string; why: string }[]
}

/**
 * Why this issue (read back from Jira) must not be deleted, or null if it's provably a sample request
 * this app made. Every check always applies; nothing stored can turn one off.
 */
export function refuseDelete(issue: unknown, rec: SampleIssue, batch: SampleBatch): string | null {
  const projectKey = batch.projectKey
  const i = (issue ?? {}) as { id?: unknown; fields?: { labels?: unknown; project?: { key?: unknown }; summary?: unknown }; properties?: Record<string, unknown> }
  if (String(i.id) !== rec.id) return 'Jira returned a different issue'
  if (i.fields?.project?.key !== projectKey) return `it has moved out of ${projectKey}`
  const labels = Array.isArray(i.fields?.labels) ? i.fields.labels : []
  if (!labels.includes(SAMPLE_LABEL)) return `it doesn't have the ${SAMPLE_LABEL} label`
  const mark = i.properties?.[SAMPLE_PROPERTY]
  if (!parseSampleMarker(mark)) return "it doesn't have Office Map's sample mark"
  if ((mark as { batch?: unknown }).batch !== batch.id) return 'its sample mark is from a different load'
  if (typeof i.fields?.summary !== 'string' || !i.fields.summary.startsWith(SAMPLE_PREFIX)) return `its summary no longer starts with "${SAMPLE_PREFIX.trim()}"`
  return null
}

/** Delete the sample requests Office Map created in `projectKey`, and nothing else. */
export async function removeSampleOffice(fetch: JiraFetch, store: SampleStore, projectKey: string, progress: Progress = () => {}, notes: SampleNotes | null = null): Promise<RemoveResult> {
  const out: RemoveResult = { deleted: [], gone: [], kept: [], failed: [] }
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  const token = newToken()
  const begun = await store.begin(projectKey, token, 'remove')
  if (!begun.ok) throw new Error(BUSY(projectKey))
  try {
    const { batches } = await store.status(projectKey)
    const total = batches.reduce((n, b) => n + b.issues.length, 0)
    if (total) progress(`Removing ${total} sample requests…`)
    for (const batch of batches) {
      const retry: SampleIssue[] = []
      await pool(batch.issues, 4, async (rec) => {
        const path = `/rest/api/3/issue/${encodeURIComponent(rec.id)}`
        const res = await fetch(`${path}?fields=labels,project,summary&properties=${encodeURIComponent(SAMPLE_PROPERTY)}`, { headers: { Accept: 'application/json' } })
        if (res.status === 404) return out.gone.push(rec.key)
        if (!res.ok) {
          retry.push(rec)
          return out.failed.push({ key: rec.key, why: `couldn't read it (HTTP ${res.status})` })
        }
        const why = refuseDelete(await json(res), rec, batch)
        if (why) return out.kept.push({ key: rec.key, why })
        const del = await fetch(path, { method: 'DELETE' })
        if (del.ok) return out.deleted.push(rec.key)
        if (del.status === 404) return out.gone.push(rec.key)
        retry.push(rec)
        out.failed.push({ key: rec.key, why: del.status === 403 ? 'Jira says you lack the Delete issues permission' : `the delete was refused (HTTP ${del.status})` })
      })
      // the room notes this load made, by the ids it listed: nobody else's note is ever touched
      const keepNotes: SampleNoteRef[] = []
      for (const n of batch.notes ?? []) {
        try {
          if (!notes) throw new Error('room notes are not available here')
          await notes.remove(n.roomId, n.id)
          out.notes = (out.notes ?? 0) + 1
        } catch (e) {
          keepNotes.push(n)
          ;(out.noteFailed ??= []).push(words(e))
        }
      }
      if (retry.length || keepNotes.length) await store.put(projectKey, { ...batch, issues: batch.issues.filter((r) => retry.includes(r)), ...(keepNotes.length ? { notes: keepNotes } : { notes: undefined }) })
      else await store.remove(projectKey, batch.id)
    }
    return out
  } finally {
    await store.end(projectKey, token).catch(() => {})
  }
}

/**
 * The same storage rules in memory, for tests and the local stand-in. Every call yields first, so
 * concurrent loads really interleave in tests.
 */
export function memoryStore(init: Record<string, unknown> = {}, onChange: (data: Record<string, unknown>) => void = () => {}) {
  const data: Record<string, unknown> = { ...init }
  const tick = () => new Promise((r) => setTimeout(r, 0))
  const batchKey = (k: string, id: string) => `${k}:batch:${id}`
  const batches = (k: string) =>
    Object.keys(data)
      .filter((key) => key.startsWith(`${k}:batch:`))
      .map((key) => parseBatch(data[key], k))
      .filter((b): b is SampleBatch => !!b)
  const lock = (k: string) => {
    const l = data[`${k}:lock`] as { token: string; op: 'load' | 'remove'; startedAt: number } | undefined
    return l && Date.now() - l.startedAt < LOCK_MINUTES * 60_000 ? l : undefined
  }
  const store: SampleStore & { data: Record<string, unknown> } = {
    data,
    status: async (k) => {
      await tick()
      const l = lock(k)
      return { batches: batches(k), pending: l ? { op: l.op, startedAt: l.startedAt } : null }
    },
    begin: async (k, token, op) => {
      await tick()
      if (lock(k)) return { ok: false, why: 'busy' }
      data[`${k}:lock`] = { token, op, startedAt: Date.now() } // check and write in one step, like FAIL_IF_EXISTS
      onChange(data)
      await tick()
      if (op === 'load' && batches(k).length) {
        delete data[`${k}:lock`]
        onChange(data)
        return { ok: false, why: 'exists' }
      }
      return { ok: true }
    },
    end: async (k, token) => {
      await tick()
      if ((data[`${k}:lock`] as { token?: string } | undefined)?.token === token) delete data[`${k}:lock`]
      onChange(data)
    },
    put: async (k, batch) => {
      await tick()
      data[batchKey(k, batch.id)] = JSON.parse(JSON.stringify(batch))
      onChange(data)
    },
    remove: async (k, id) => {
      await tick()
      delete data[batchKey(k, id)]
      onChange(data)
    },
  }
  return store
}
