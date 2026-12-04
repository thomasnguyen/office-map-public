// The help center side of Office Map, run as the app (asApp): portal customers can't search issues
// themselves, so the "already reported?" check and "Add me" go through here.
//
// What a customer gets back, and nothing more: the open request's key, summary, status name and room,
// plus whether *they* are already its reporter or a request participant. Never the reporter's name,
// other participants, comments, descriptions or dates. Only one request comes back: the newest open
// one in the same project, the same room and the same kind of problem.
//
// Written against a `jira(path, init)` that the entry point wires to api.asApp().requestJira, so the
// unit tests run it on a fake Jira (app/test/portal.test.mjs).
import {
  APP_PROPERTY_KEY, LOCATION_PROPERTY, ROOM_ID, SAMPLE_PROPERTY, categoryOfIssue, isCategory, locationFromPanel, openInRoomJql,
} from '../shared/portal.js'

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' }
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{1,128}$/

async function body(res, what) {
  if (!res.ok) {
    let detail = ''
    try {
      detail = (await res.text()).slice(0, 300)
    } catch {
      // no body
    }
    throw new Error(`${what} failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`)
  }
  return res.json()
}

/** The service desk the panel is on, from the module's context (set by Forge, not by the page). */
function portalIdOf(req) {
  const ext = req.context?.extension ?? {}
  const id = ext.portal?.id ?? ext.request?.portalId
  if (!/^\d{1,9}$/.test(String(id ?? ''))) throw new Error('no help center portal in the context')
  return String(id)
}

function askOf(req) {
  const { roomId, category } = req.payload ?? {}
  if (typeof roomId !== 'string' || !ROOM_ID.test(roomId)) throw new Error('not a room on the plan')
  if (!isCategory(category)) throw new Error('not a kind of problem')
  return { roomId, category }
}

export function portalResolvers(jira) {
  async function projectOf(portalId) {
    const sd = await body(await jira(`/rest/servicedeskapi/servicedesk/${encodeURIComponent(portalId)}`, { headers: { Accept: 'application/json' } }), 'Reading the help center')
    if (typeof sd.projectKey !== 'string') throw new Error('the help center has no project')
    return sd.projectKey
  }

  /** The newest open request in the room with the same kind of problem, as Jira returned it. */
  async function findOpen(projectKey, roomId, category) {
    const res = await jira('/rest/api/3/search/jql', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({
        jql: openInRoomJql(projectKey, roomId),
        fields: ['summary', 'status', 'issuetype', 'reporter'],
        properties: [LOCATION_PROPERTY, SAMPLE_PROPERTY, APP_PROPERTY_KEY],
        maxResults: 50,
      }),
    })
    const page = await body(res, 'Searching open requests')
    return (page.issues ?? []).find((i) => i.properties?.[LOCATION_PROPERTY]?.roomId === roomId && categoryOfIssue(i) === category) ?? null
  }

  async function isParticipant(key, accountId) {
    let start = 0
    for (let n = 0; n < 10; n++) {
      const page = await body(await jira(`/rest/servicedeskapi/request/${encodeURIComponent(key)}/participant?start=${start}&limit=50`, { headers: { Accept: 'application/json' } }), 'Reading request participants')
      if ((page.values ?? []).some((u) => u.accountId === accountId)) return true
      if (page.isLastPage !== false) return false
      start += (page.values ?? []).length || 50
    }
    return false
  }

  /** The caller's own relation to the request. Only ever about the caller. */
  async function you(issue, accountId) {
    if (!accountId) return null
    if (issue.fields?.reporter?.accountId === accountId) return 'reporter'
    return (await isParticipant(issue.key, accountId)) ? 'participant' : null
  }

  /** Exactly what the customer sees. Keep this list short; the report says what it exposes. */
  const reveal = (issue, roomId) => ({
    key: issue.key,
    summary: String(issue.fields?.summary ?? ''),
    status: String(issue.fields?.status?.name ?? ''),
    roomId,
  })

  return {
    portalCheck: async (req) => {
      const { roomId, category } = askOf(req)
      const projectKey = await projectOf(portalIdOf(req))
      const issue = await findOpen(projectKey, roomId, category)
      if (!issue) return { duplicate: null }
      const accountId = ACCOUNT_ID.test(String(req.context?.accountId ?? '')) ? req.context.accountId : null
      return { duplicate: { ...reveal(issue, roomId), you: await you(issue, accountId), canJoin: !!accountId } }
    },

    /**
     * Adds the caller, and only the caller, as a request participant on the request the check found.
     * The check runs again here: a key the check wouldn't return for this room and kind is refused.
     */
    portalJoin: async (req) => {
      const { roomId, category } = askOf(req)
      const key = req.payload?.key
      if (typeof key !== 'string' || !ISSUE_KEY.test(key)) throw new Error('not a request key')
      const accountId = req.context?.accountId
      if (typeof accountId !== 'string' || !ACCOUNT_ID.test(accountId)) return { ok: false, why: 'Log in to the help center to be added to a request.' }
      const projectKey = await projectOf(portalIdOf(req))
      const issue = await findOpen(projectKey, roomId, category)
      if (!issue || issue.key !== key) return { ok: false, why: `${key} isn't an open request of this kind in that room any more.` }
      const already = await you(issue, accountId)
      if (already) return { ok: true, key, already }
      const res = await jira(`/rest/servicedeskapi/request/${encodeURIComponent(key)}/participant`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ accountIds: [accountId] }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        console.error(`[office-map] adding a participant to ${key} failed: HTTP ${res.status} ${text.slice(0, 300)}`)
        return { ok: false, why: `Jira didn't add you to ${key} (HTTP ${res.status}).` }
      }
      return { ok: true, key, added: (await isParticipant(key, accountId)) }
    },
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Trigger on avi:jira:created:issue. JSM writes the panel's property when the customer sends the form;
 * this copies its spot to officeMap.location, so the queue page and `officeMapRoom` in JQL see it.
 * The property may land a moment after the create event, so it looks a few times before giving up.
 * Never overwrites a spot that's already there.
 */
export function copySpot(jira, { tries = 5, delayMs = 2000 } = {}) {
  return async (event) => {
    const issue = event?.issue
    const id = String(issue?.id ?? '')
    if (!/^\d{1,18}$/.test(id)) return { copied: false, why: 'no issue id' }
    // only service projects have a help center; skip the rest without a single call
    const type = issue.fields?.project?.projectTypeKey
    if (type && type !== 'service_desk') return { copied: false, why: 'not a service project' }
    for (let n = 0; n < tries; n++) {
      if (n) await wait(delayMs)
      const res = await jira(`/rest/api/3/issue/${id}/properties/${APP_PROPERTY_KEY}`, { headers: { Accept: 'application/json' } })
      if (res.status === 404) continue
      const value = locationFromPanel((await body(res, 'Reading the panel property')).value)
      if (!value) return { copied: false, why: 'no spot in the panel property' }
      const existing = await jira(`/rest/api/3/issue/${id}/properties/${LOCATION_PROPERTY}`, { headers: { Accept: 'application/json' } })
      if (existing.ok) return { copied: false, why: 'already has a spot' }
      const put = await jira(`/rest/api/3/issue/${id}/properties/${LOCATION_PROPERTY}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) })
      if (!put.ok) throw new Error(`Saving the spot of issue ${id} failed (HTTP ${put.status})`)
      console.log(`[office-map] copied the help center spot of ${issue.key ?? id} to ${LOCATION_PROPERTY}: ${value.roomId}`)
      return { copied: true, value }
    }
    return { copied: false, why: 'no panel property' }
  }
}
