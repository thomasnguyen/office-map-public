// Brief 43: the agent puts a new request on the map by itself. An employee writes "the sink upstairs is
// leaking again" in the help center without touching the map; this reads the words, finds the room on the
// saved plan (shared/matchRoom.js) and pins the request to the room's centre, marked placedBy: "agent".
// When that room now has a repeat problem (the shared rule, shared/insights.js), it adds one internal
// comment, hedged. No room → no pin and no comment.
//
// Two callers, one code path: the avi:jira:created:issue trigger (src/portal.js copySpot, as the app) when the
// request has no help center spot, and the Rovo action place-on-map (src/rovo.js, as the person asking).
// Written against `jira(path, init)` so test/placeOnMap.test.mjs runs it on a fake Jira.
import { LOCATION_PROPERTY, SAMPLE_PROPERTY, categoryOfIssue } from '../shared/portal.js'
import { matchRoom } from '../shared/matchRoom.js'
import { CATEGORY_NOUN, roomById, roomCentre, roomName, setOffice } from '../shared/office.js'
import { REPEAT_MIN, WINDOW_DAYS, computeInsights } from '../shared/insights.js'
import { SAMPLE_PLAN } from '../shared/plan.js'

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' }
const ISSUE_REF = /^([A-Z][A-Z0-9_]{0,49}-\d{1,9}|\d{1,18})$/
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/

/** plain text out of Atlassian Document Format (a description), or a string as is */
export function adfText(node) {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (node.type === 'text') return String(node.text ?? '')
  return (node.content ?? []).map(adfText).join(node.type === 'paragraph' ? '' : ' ')
}

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}

/** The internal comment for a repeat problem. Hedged: the requests show where and how often, never why. */
export function repeatComment(insight) {
  const where = roomName(insight.room)
  let text = `${ordinal(insight.count)} ${CATEGORY_NOUN[insight.category]} request in ${where} in ${WINDOW_DAYS} days.`
  if (insight.stacked) {
    const dir = insight.stacked.room.floor < insight.room.floor ? 'below' : 'above'
    const more = `${insight.stacked.count} more in ${roomName(insight.stacked.room)} directly ${dir}`
    text +=
      insight.category === 'plumbing' && insight.room.kind === 'bath' && insight.stacked.room.kind === 'bath'
        ? ` ${more}. The bathrooms ${dir} may share this pipe, so they may be one problem.`
        : ` ${more}, so they may be one problem.`
  } else if (insight.hint) text += ` ${insight.hint}`
  return `${text} (Office Map agent)`
}

const adfParagraph = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

async function ok(res, what) {
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`${what} failed (HTTP ${res.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`)
  }
  const text = res.status === 204 ? '' : await res.text()
  return text ? JSON.parse(text) : null
}

/**
 * jira(path, init): asApp in the trigger, asUser in Rovo.
 * plan: the saved plan (or null for the sample office). projectKey: only requests in this project are placed.
 *
 * place({ issue, room }) → the result:
 *   { placed: true, key, roomId, floor, repeat, reason, confidence, comment, cue: { kind: 'land', key, roomId, floor, repeat } }
 *   { placed: false, key, why }
 * `room` is optional (Rovo: the person named it); otherwise the request's own words pick the room.
 */
export function placeOnMap({ jira, plan = null, now = Date.now() }) {
  const usePlan = plan ?? SAMPLE_PLAN
  return async function place({ issue: ref, room: roomHint, projectKey } = {}) {
    const ref1 = String(ref ?? '').trim().toUpperCase()
    if (!ISSUE_REF.test(ref1)) return { placed: false, key: null, why: 'not a request key' }
    setOffice(plan)

    const issue = await ok(
      await jira(`/rest/api/3/issue/${encodeURIComponent(ref1)}?fields=summary,description,project,issuetype,created,labels&properties=${encodeURIComponent(LOCATION_PROPERTY)},${encodeURIComponent(SAMPLE_PROPERTY)}`, { headers: { Accept: 'application/json' } }),
      `Reading ${ref1}`,
    )
    const key = String(issue?.key ?? ref1)
    const project = issue?.fields?.project?.key
    if (projectKey && project !== projectKey) return { placed: false, key, why: `${key} isn't in ${projectKey}` }
    if (issue?.properties?.[LOCATION_PROPERTY]) return { placed: false, key, why: 'already has a spot' }
    // the sample office's own requests get their spot from the page that loads them
    if (issue?.properties?.[SAMPLE_PROPERTY]) return { placed: false, key, why: 'a sample office request' }

    const words = `${issue?.fields?.summary ?? ''}\n${adfText(issue?.fields?.description)}`
    const match = roomHint ? (roomById(String(roomHint).toLowerCase()) ? hintById(String(roomHint).toLowerCase()) : matchRoom(`${roomHint} ${words}`, usePlan) ?? matchRoom(String(roomHint), usePlan)) : matchRoom(words, usePlan)
    if (!match) return { placed: false, key, why: 'no room matched' }
    const room = roomById(match.roomId)
    if (!room) return { placed: false, key, why: 'no room matched' }

    // never overwrite: read the spot again right before writing (the help center trigger may have just copied one)
    const fresh = await jira(`/rest/api/3/issue/${encodeURIComponent(key)}/properties/${LOCATION_PROPERTY}`, { headers: { Accept: 'application/json' } })
    if (fresh.ok) return { placed: false, key, why: 'already has a spot' }
    const value = { ...roomCentre(room), placedBy: 'agent', reason: match.reason }
    await ok(await jira(`/rest/api/3/issue/${encodeURIComponent(key)}/properties/${LOCATION_PROPERTY}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) }), `Pinning ${key} to ${room.name}`)

    // repeat problem? the project's last 90 days, with this request in its new room
    const category = categoryOfIssue(issue)
    const insight = PROJECT_KEY.test(project ?? '') ? (await repeatsFor(jira, project, now, { key, roomId: room.id, category })).find((i) => i.room.id === room.id && i.category === category) : null
    let comment = null
    if (insight && insight.count >= REPEAT_MIN) {
      comment = repeatComment(insight)
      await ok(
        await jira(`/rest/api/3/issue/${encodeURIComponent(key)}/comment`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ body: adfParagraph(comment), properties: [{ key: 'sd.public.comment', value: { internal: true } }] }),
        }),
        `Adding the internal note to ${key}`,
      )
    }
    const repeat = Boolean(comment)
    console.log(`[office-map] agent placed ${key} in ${room.id} (${match.reason})${repeat ? ', repeat problem noted' : ''}`)
    return {
      placed: true,
      key,
      roomId: room.id,
      floor: room.floor,
      room: roomName(room),
      repeat,
      reason: match.reason,
      confidence: match.confidence,
      comment,
      cue: { kind: 'land', key, roomId: room.id, floor: room.floor, repeat },
    }
  }

  function hintById(id) {
    const room = roomById(id)
    return { roomId: room.id, floor: room.floor, confidence: 1, reason: `Placed in ${roomName(room)} as asked.` }
  }
}

/** Repeat problems in the project over the last 90 days, with `self` counted in its new room (search may not have indexed it yet). */
async function repeatsFor(jira, projectKey, now, self) {
  const tickets = []
  let token
  do {
    const page = await ok(
      await jira('/rest/api/3/search/jql', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          jql: `project = "${projectKey}" AND created >= -${WINDOW_DAYS}d ORDER BY created DESC`,
          fields: ['summary', 'created', 'issuetype'],
          properties: [LOCATION_PROPERTY, SAMPLE_PROPERTY],
          maxResults: 100,
          ...(token ? { nextPageToken: token } : {}),
        }),
      }),
      `Searching ${projectKey} requests`,
    )
    for (const i of page?.issues ?? []) {
      if (i.key === self.key) continue
      const roomId = i.properties?.[LOCATION_PROPERTY]?.roomId
      if (!roomById(roomId)) continue
      const created = Date.parse(i.fields?.created ?? '')
      tickets.push({ roomId, category: categoryOfIssue(i), daysAgo: Number.isFinite(created) ? Math.max(0, Math.floor((now - created) / 86_400_000)) : 0 })
    }
    token = page?.isLast === false ? page.nextPageToken : undefined
  } while (token && tickets.length < 500)
  tickets.push({ roomId: self.roomId, category: self.category, daysAgo: 0 })
  return computeInsights(tickets)
}
