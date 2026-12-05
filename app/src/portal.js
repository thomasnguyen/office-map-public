// The help center side of Office Map. Portal customers can't search issues, so the "already reported?"
// lookup runs as the app (asApp). What the caller is then shown is decided as the caller (asUser):
//
// - The lookup finds the newest open request in the same project, room and kind of problem.
// - If the caller can already open that request in the help center themselves (asUser
//   GET /rest/servicedeskapi/request/{key} answers 200 for the same request, in the same service desk,
//   not Done), they see its key, summary, status and room, whether they're already on it, and
//   "Add me". In JSM that means they reported it, are a request participant, or it's shared with an
//   organization they belong to.
// - Otherwise (not theirs, logged out, a user type that can't make asUser calls, any error) they get
//   only `nearby: true`: the panel says an open request about this in this room may already cover it,
//   with no key, no summary and no join. Refused by default.
// - "Add me" checks the same rule again and adds only the caller.
// Never returned: the reporter, other participants, counts, descriptions, comments, dates.
//
// Written against `jira(path, init)` (asApp) and `asUser(path, init)`, which the entry point wires to
// @forge/api, so the unit tests run it on a fake Jira (app/test/portal.test.mjs).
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

/** Forge's "the user hasn't allowed access yet": passed on so Forge can ask them, never read as "no". */
const needsConsent = (e) => e?.name === 'NEEDS_AUTHENTICATION_ERR'

/** A project the help center map belongs on: its name or key says Facilities, or it already has requests on the map. */
const FACILITIES = /facilit/i

/**
 * chosenSpace(): the service space an admin chose for Office Map (src/space.js), or null. Its help center
 * always gets the map; the old rules below still apply to the rest.
 */
export function portalResolvers(jira, asUser, { chosenSpace = async () => null } = {}) {
  async function serviceDesk(portalId) {
    const sd = await body(await jira(`/rest/servicedeskapi/servicedesk/${encodeURIComponent(portalId)}`, { headers: { Accept: 'application/json' } }), 'Reading the help center')
    if (typeof sd.projectKey !== 'string' || !/^[A-Z][A-Z0-9_]{0,49}$/.test(sd.projectKey)) throw new Error('the help center has no project')
    return { projectKey: sd.projectKey, projectName: String(sd.projectName ?? '') }
  }

  /** The newest open request in the room with the same kind of problem, as the app sees it. */
  async function findOpen(projectKey, roomId, category) {
    const res = await jira('/rest/api/3/search/jql', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({
        jql: openInRoomJql(projectKey, roomId),
        fields: ['summary', 'status', 'issuetype', 'reporter', 'project'],
        properties: [LOCATION_PROPERTY, SAMPLE_PROPERTY, APP_PROPERTY_KEY],
        maxResults: 50,
      }),
    })
    const page = await body(res, 'Searching open requests')
    return (
      (page.issues ?? []).find(
        (i) =>
          i.fields?.project?.key === projectKey &&
          i.fields?.status?.statusCategory?.key !== 'done' &&
          i.properties?.[LOCATION_PROPERTY]?.roomId === roomId &&
          categoryOfIssue(i) === category,
      ) ?? null
    )
  }

  /**
   * Can the caller open this request in this help center themselves? Asked as the caller. Anything but
   * a clear yes (same key, same service desk, not Done) is a no, including errors, except Forge's
   * consent prompt, which is passed on.
   */
  async function visibleToCaller(key, portalId, accountId) {
    if (!accountId) return false
    let res
    try {
      res = await asUser(`/rest/servicedeskapi/request/${encodeURIComponent(key)}`, { headers: { Accept: 'application/json' } })
    } catch (e) {
      if (needsConsent(e)) throw e
      console.error(`[office-map] couldn't check whether the caller can see ${key}: ${e?.message ?? e}`)
      return false
    }
    if (!res.ok) return false
    try {
      const r = await res.json()
      return r?.issueKey === key && String(r?.serviceDeskId) === portalId && r?.currentStatus?.statusCategory !== 'DONE'
    } catch {
      return false
    }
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
    if (issue.fields?.reporter?.accountId === accountId) return 'reporter'
    return (await isParticipant(issue.key, accountId)) ? 'participant' : null
  }

  const callerOf = (req) => {
    const id = req.context?.accountId
    return typeof id === 'string' && ACCOUNT_ID.test(id) ? id : null
  }

  return {
    /** Whether this help center gets the map at all. */
    portalSetup: async (req) => {
      const { projectKey, projectName } = await serviceDesk(portalIdOf(req))
      const chosen = await chosenSpace().catch(() => null)
      if (chosen?.projectKey === projectKey) return { show: true, chosen: true }
      if (projectKey === 'FAC' || FACILITIES.test(projectKey) || FACILITIES.test(projectName)) return { show: true }
      const res = await jira('/rest/api/3/search/jql', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ jql: `project = "${projectKey}" AND officeMapRoom IS NOT EMPTY`, fields: ['summary'], maxResults: 1 }),
      })
      if (!res.ok) return { show: false }
      const page = await res.json()
      return { show: (page.issues ?? []).length > 0 }
    },

    portalCheck: async (req) => {
      const { roomId, category } = askOf(req)
      const portalId = portalIdOf(req)
      const { projectKey } = await serviceDesk(portalId)
      const issue = await findOpen(projectKey, roomId, category)
      if (!issue) return { duplicate: null, nearby: false }
      const accountId = callerOf(req)
      if (!(await visibleToCaller(issue.key, portalId, accountId))) return { duplicate: null, nearby: true }
      return {
        duplicate: {
          key: issue.key,
          summary: String(issue.fields?.summary ?? ''),
          status: String(issue.fields?.status?.name ?? ''),
          roomId,
          you: await you(issue, accountId),
          canJoin: true,
        },
        nearby: true,
      }
    },

    /**
     * Adds the caller, and only the caller, as a request participant. Only on the request the check
     * returns for this room and kind, and only if the caller can already see it. Success means Jira
     * lists them afterwards.
     */
    portalJoin: async (req) => {
      const { roomId, category } = askOf(req)
      const key = req.payload?.key
      if (typeof key !== 'string' || !ISSUE_KEY.test(key)) throw new Error('not a request key')
      const accountId = callerOf(req)
      if (!accountId) return { ok: false, why: 'Log in to the help center to be added to a request.' }
      const portalId = portalIdOf(req)
      const { projectKey } = await serviceDesk(portalId)
      const issue = await findOpen(projectKey, roomId, category)
      if (!issue || issue.key !== key) return { ok: false, why: `${key} isn't an open request of this kind in that room any more.` }
      if (!(await visibleToCaller(key, portalId, accountId))) return { ok: false, why: `You can only join a request you can already see in the help center.` }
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
      if (!(await isParticipant(key, accountId))) return { ok: false, why: `Jira answered, but doesn't list you as a request participant on ${key}.` }
      return { ok: true, key, added: true }
    },
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Trigger on avi:jira:created:issue. JSM writes the panel's property when the customer sends the form;
 * this copies its spot to officeMap.location, so the queue page and `officeMapRoom` in JQL see it.
 * The property may land a moment after the create event, so it looks a few times before giving up.
 * Never overwrites a spot that's already there.
 *
 * Brief 43: with no help center spot, `place` (src/placeOnMap.js) reads the request's words and pins it to
 * the room they name. Only in a Facilities project (`isFacilities(project)`).
 */
export function copySpot(jira, { tries = 3, delayMs = 1500, place = null, isFacilities = async () => false, lateTries = 4, lateDelayMs = 2000 } = {}) {
  return async (event) => {
    const issue = event?.issue
    const id = String(issue?.id ?? '')
    if (!/^\d{1,18}$/.test(id)) return { copied: false, why: 'no issue id' }
    // only service projects have a help center; skip the rest without a single call
    const type = issue.fields?.project?.projectTypeKey
    if (type && type !== 'service_desk') return { copied: false, why: 'not a service project' }
    /** the help center panel's spot, or null (not there yet: 404; there but no spot: false) */
    const panelSpot = async () => {
      const res = await jira(`/rest/api/3/issue/${id}/properties/${APP_PROPERTY_KEY}`, { headers: { Accept: 'application/json' } })
      if (res.status === 404) return null
      return locationFromPanel((await body(res, 'Reading the panel property')).value) ?? false
    }
    // Writes the person's spot. Never over a spot a person placed; over the agent's guess, yes (lane 45:
    // the help center's spot can arrive after the ~3 s wait, and what the reporter clicked beats our reading of the words)
    const copy = async (value) => {
      const existing = await jira(`/rest/api/3/issue/${id}/properties/${LOCATION_PROPERTY}`, { headers: { Accept: 'application/json' } })
      const was = existing.ok ? (await existing.json().catch(() => null))?.value : null
      if (existing.ok && was?.placedBy !== 'agent') return { copied: false, why: 'already has a spot' }
      const put = await jira(`/rest/api/3/issue/${id}/properties/${LOCATION_PROPERTY}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) })
      if (!put.ok) throw new Error(`Saving the spot of issue ${id} failed (HTTP ${put.status})`)
      console.log(`[office-map] copied the help center spot of ${issue.key ?? id} to ${LOCATION_PROPERTY}: ${value.roomId}${existing.ok ? ' (replaced the agent\'s spot)' : ''}`)
      return { copied: true, value, ...(existing.ok ? { replaced: was } : {}) }
    }
    const noSpot = async (why) => {
      if (!place || !(await isFacilities(issue.fields?.project ?? {}).catch(() => false))) return { copied: false, why }
      const placed = await place({ issue: id })
      if (!placed?.placed || why !== 'no panel property') return { copied: false, why, placed }
      // the panel's property may still come: keep looking a little longer, and let it win over the agent's spot
      for (let n = 0; n < lateTries; n++) {
        await wait(lateDelayMs)
        const value = await panelSpot()
        if (value === false) break
        if (value) return { ...(await copy(value)), placed, late: true }
      }
      return { copied: false, why, placed }
    }
    for (let n = 0; n < tries; n++) {
      if (n) await wait(delayMs)
      const value = await panelSpot()
      if (value === null) continue
      if (!value) return noSpot('no spot in the panel property')
      return copy(value)
    }
    return noSpot('no panel property')
  }
}
