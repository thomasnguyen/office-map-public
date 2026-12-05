// Real facilities requests from Jira Service Management, and where each one sits on the map.
//
// Requests come from the Jira search API (JQL by project key). A request's spot on the map is an
// issue entity property, `officeMap.location` = { roomId, x, z } in plan metres, so it lives on the
// request itself and the `jira:entityProperty` module in manifest.yml makes it searchable in JQL
// (`officeMapRoom = "l1-harbour"`).
//
// Nothing here touches @forge/bridge: every call goes through the `JiraFetch` it's given, so unit
// tests run it against a fake Jira (app/test/jira.test.mjs) and the app passes the bridge's requestJira.
import { findRoom } from './office.ts'
import type { Category, Channel, Status, Ticket } from './tickets.ts'
import { APP_PROPERTY_KEY, guessCategory, parsePanelProperty } from '../../../../shared/portal.js'

export { guessCategory }

export const LOCATION_PROPERTY = 'officeMap.location'
/**
 * Set only on the requests "Load sample office" creates (see sample.ts): `{ v: 1, category, channel }`.
 * Office Map is the only thing that writes it, so a request without it is never shown as sample.
 */
export const SAMPLE_PROPERTY = 'officeMap.sample'
/** The Facilities project to read when the page doesn't say which project it's on. */
export const DEFAULT_PROJECT_KEY = 'FAC'
/**
 * The project a page shows: its own (Forge's context), else the service space an admin chose for Office Map
 * (brief 31; the Confluence guide has no project), else DEFAULT_PROJECT_KEY. `chosen` is only asked when needed.
 */
export async function pageProjectKey(contextKey: unknown, chosen: () => Promise<{ projectKey?: unknown } | null>): Promise<string> {
  if (typeof contextKey === 'string' && isProjectKey(contextKey)) return contextKey
  const space = await chosen().catch(() => null)
  return typeof space?.projectKey === 'string' && isProjectKey(space.projectKey) ? space.projectKey : DEFAULT_PROJECT_KEY
}
/** Pages of 100; a facilities queue bigger than this needs a filter, not a map. */
export const MAX_REQUESTS = 500

export interface PinLocation {
  roomId: string
  x: number
  z: number
}

export interface JiraResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
  text(): Promise<string>
}
export type JiraFetch = (path: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<JiraResponse>

export class JiraError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' }
const FIELDS = ['summary', 'status', 'created', 'reporter', 'issuetype']

/** Jira project keys are letters, digits and underscores, starting with a letter. */
export function isProjectKey(key: string): boolean {
  return /^[A-Z][A-Z0-9_]{0,49}$/.test(key)
}

export function requestsJql(projectKey: string): string {
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  return `project = "${projectKey}" ORDER BY created DESC`
}

/** Body for POST /rest/api/3/search/jql. `properties` asks Jira to return the map spot with each issue. */
export function searchBody(projectKey: string, nextPageToken?: string) {
  return {
    jql: requestsJql(projectKey),
    fields: FIELDS,
    // the app-id property is where the help center's map panel leaves its spot (shared/portal.js)
    properties: [LOCATION_PROPERTY, SAMPLE_PROPERTY, APP_PROPERTY_KEY],
    maxResults: 100,
    ...(nextPageToken ? { nextPageToken } : {}),
  }
}

export function propertyPath(issueKey: string): string {
  return `/rest/api/3/issue/${encodeURIComponent(issueKey)}/properties/${encodeURIComponent(LOCATION_PROPERTY)}`
}

/**
 * A stored spot, checked: a known room and finite coordinates. Anything else (a room deleted from the
 * plan, a hand-edited property) counts as "no spot", so the request shows "Place on map" again.
 */
export function parseLocation(raw: unknown): PinLocation | null {
  if (!raw || typeof raw !== 'object') return null
  const { roomId, x, z } = raw as Record<string, unknown>
  if (typeof roomId !== 'string' || !findRoom(roomId)) return null
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return null
  return { roomId, x, z }
}

/** What we write: centimetres are plenty for a pin. */
export function locationValue(loc: PinLocation): PinLocation {
  const r = (n: number) => Math.round(n * 100) / 100
  return { roomId: loc.roomId, x: r(loc.x), z: r(loc.z) }
}

/** JSM status categories: To Do -> waiting, In Progress -> in progress, Done -> resolved. */
export function statusOf(status: unknown): Status {
  const key = (status as { statusCategory?: { key?: string } } | undefined)?.statusCategory?.key
  if (key === 'done') return 'done'
  if (key === 'indeterminate') return 'progress'
  return 'open'
}

interface JiraIssue {
  key: string
  fields?: {
    summary?: string
    status?: { name?: string; statusCategory?: { key?: string } }
    created?: string
    reporter?: { displayName?: string } | null
    issuetype?: { name?: string }
  }
  properties?: Record<string, unknown>
}

const CATEGORY_IDS = new Set<string>(['hvac', 'plumbing', 'electrical', 'cleaning', 'av', 'furniture', 'other'])

/** The marker on a sample request, checked. Anything else (missing, hand-edited) means "not sample". */
export function parseSampleMarker(raw: unknown): { category: Category; channel: Channel; reporter?: string } | null {
  if (!raw || typeof raw !== 'object') return null
  const { v, category, channel, reporter } = raw as Record<string, unknown>
  if (v !== 1 || typeof category !== 'string' || !CATEGORY_IDS.has(category)) return null
  const who = typeof reporter === 'string' && reporter.length <= 60 ? { reporter } : {}
  return { category: category as Category, channel: channel === 'email' ? 'email' : 'portal', ...who }
}

export function issueToTicket(issue: JiraIssue, now: number, location: PinLocation | null): Ticket {
  const f = issue.fields ?? {}
  const created = f.created ? Date.parse(f.created) : NaN
  const summary = f.summary ?? '(no summary)'
  const sample = parseSampleMarker(issue.properties?.[SAMPLE_PROPERTY])
  const panel = parsePanelProperty(issue.properties?.[APP_PROPERTY_KEY])
  return {
    key: issue.key,
    summary,
    // a sample request keeps the kind of problem it had in the sample office; a real one gets the guess
    category: sample?.category ?? panel?.category ?? guessCategory(`${f.issuetype?.name ?? ''} ${summary}`),
    status: statusOf(f.status),
    statusName: f.status?.name,
    roomId: location?.roomId ?? null,
    x: location?.x ?? null,
    z: location?.z ?? null,
    daysAgo: Number.isFinite(created) ? Math.max(0, Math.floor((now - created) / 86_400_000)) : 0,
    // a sample request has no reporter on the site (so anyone can join it): it shows its made-up one
    reporter: f.reporter?.displayName ?? sample?.reporter ?? 'Unknown',
    // not read yet: JSM keeps request participants in a site-specific custom field
    participants: 0,
    channel: sample?.channel ?? 'portal',
    ...(sample ? { sample: true } : {}),
  }
}

export async function fail(res: JiraResponse, what: string): Promise<never> {
  let detail = ''
  try {
    const body = (await res.json()) as { errorMessages?: string[]; errors?: Record<string, string> }
    detail = [...(body.errorMessages ?? []), ...Object.values(body.errors ?? {})].join('; ')
  } catch {
    // no JSON body
  }
  throw new JiraError(`${what} failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`, res.status)
}

/**
 * A request's spot from its properties: officeMap.location first, then the help center panel's. The one
 * exception: a spot the agent guessed from the words gives way to the spot the reporter clicked (lane 45).
 */
export function spotOf(props: Record<string, unknown> | undefined): PinLocation | null {
  const own = parseLocation(props?.[LOCATION_PROPERTY])
  const panel = parseLocation(parsePanelProperty(props?.[APP_PROPERTY_KEY]))
  if (own && panel && agentPlaced(props?.[LOCATION_PROPERTY])) return panel
  return own ?? panel
}

/** The agent's reading of a spot it placed (`placedBy: "agent"`, brief 43), or null for a person's spot. */
export function agentPlaced(raw: unknown): { reason: string } | null {
  if (!raw || typeof raw !== 'object' || (raw as { placedBy?: unknown }).placedBy !== 'agent') return null
  const reason = (raw as { reason?: unknown }).reason
  return { reason: typeof reason === 'string' ? reason.slice(0, 200) : '' }
}

/** What the live check sees of one recent request: enough to tell new keys and fresh agent pins apart. */
export interface RecentRequest {
  key: string
  roomId: string | null
  /** set when the spot is the agent's and the help center panel has none to override it */
  agent: { reason: string } | null
}

/** Requests created in the last half hour, newest first: one small search, cheap enough every 3 s. */
export async function fetchRecent(fetch: JiraFetch, projectKey: string): Promise<RecentRequest[]> {
  if (!isProjectKey(projectKey)) throw new Error(`not a Jira project key: ${JSON.stringify(projectKey)}`)
  const res = await fetch('/rest/api/3/search/jql', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ jql: `project = "${projectKey}" AND created >= "-30m" ORDER BY created DESC`, fields: ['created'], properties: [LOCATION_PROPERTY, APP_PROPERTY_KEY], maxResults: 20 }),
  })
  if (!res.ok) await fail(res, `Checking ${projectKey} for new requests`)
  const page = (await res.json()) as { issues?: JiraIssue[] }
  return (page.issues ?? []).map((i) => {
    const spot = spotOf(i.properties)
    const own = parseLocation(i.properties?.[LOCATION_PROPERTY])
    const agent = spot && own && spot.roomId === own.roomId && spot.x === own.x ? agentPlaced(i.properties?.[LOCATION_PROPERTY]) : null
    return { key: i.key, roomId: spot?.roomId ?? null, agent }
  })
}

/** The text of an Atlassian Document Format body, flattened: comments come back as ADF from v3. */
export function adfText(node: unknown): string {
  if (!node || typeof node !== 'object') return typeof node === 'string' ? node : ''
  const n = node as { type?: string; text?: string; content?: unknown[] }
  if (typeof n.text === 'string') return n.text
  const inner = (n.content ?? []).map(adfText)
  return n.type === 'doc' ? inner.join('\n').trim() : inner.join('')
}

/** The Office Map agent's internal note on a request (brief 43 signs it "(Office Map agent)"), without the signature. */
export async function fetchAgentComment(fetch: JiraFetch, issueKey: string): Promise<string | null> {
  const res = await fetch(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment?orderBy=-created&maxResults=20`, { headers: { Accept: 'application/json' } })
  if (!res.ok) return null
  const body = (await res.json()) as { comments?: { body?: unknown }[] }
  for (const c of body.comments ?? []) {
    const text = adfText(c.body)
    if (/\(Office Map agent\)\s*$/.test(text)) return text.replace(/\s*\(Office Map agent\)\s*$/, '').trim()
  }
  return null
}

/** One request's spot, read on its own: for a Jira that ignored `properties` in the search. */
export async function readLocation(fetch: JiraFetch, issueKey: string): Promise<PinLocation | null> {
  const res = await fetch(propertyPath(issueKey), { headers: { Accept: 'application/json' } })
  if (res.status === 404) return null
  if (!res.ok) return fail(res, `Reading ${issueKey}'s map spot`)
  const body = (await res.json()) as { value?: unknown }
  return parseLocation(body.value)
}

/** Every request in the project, newest first, each with its map spot (or none). */
export async function fetchRequests(fetch: JiraFetch, projectKey: string, now = Date.now()): Promise<Ticket[]> {
  const issues: JiraIssue[] = []
  let token: string | undefined
  do {
    const res = await fetch('/rest/api/3/search/jql', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(searchBody(projectKey, token)) })
    if (!res.ok) await fail(res, `Searching ${projectKey} requests`)
    const page = (await res.json()) as { issues?: JiraIssue[]; nextPageToken?: string; isLast?: boolean }
    issues.push(...(page.issues ?? []))
    token = page.isLast === false || (page.isLast === undefined && page.nextPageToken) ? page.nextPageToken : undefined
  } while (token && issues.length < MAX_REQUESTS)

  // Jira returns a `properties` object on each issue when it honoured the request. If none came
  // back at all, ask for each spot directly rather than show every request as unplaced.
  const honoured = issues.some((i) => i.properties !== undefined)
  // A request raised in the help center has its spot in the panel's property until the trigger copies
  // it to officeMap.location (src/portal.js); read either, officeMap.location first.
  const locations = honoured
    ? issues.map((i) => spotOf(i.properties))
    : await Promise.all(issues.map((i) => readLocation(fetch, i.key)))
  return issues.slice(0, MAX_REQUESTS).map((i, n) => issueToTicket(i, now, locations[n]))
}

/** Pin a request: writes `officeMap.location` on the issue. Needs write:jira-work and Edit issue permission. */
export async function saveLocation(fetch: JiraFetch, issueKey: string, loc: PinLocation): Promise<PinLocation> {
  const value = locationValue(loc)
  if (!parseLocation(value)) throw new Error(`not a spot on the map: ${JSON.stringify(loc)}`)
  const res = await fetch(propertyPath(issueKey), { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) })
  if (!res.ok) await fail(res, `Saving ${issueKey}'s map spot`)
  return value
}
