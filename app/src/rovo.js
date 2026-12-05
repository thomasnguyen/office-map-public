// The Office Map agent's actions: the same code behind the Rovo `action` modules (manifest.yml) and the
// in-app chat panel on the queue page, for sites without Rovo. Every read and write on Jira and Confluence
// goes through `jira` / `confluence` as the person asking (asUser), so nobody sees or changes more than they
// could in Jira. Room notes come from app storage (src/notes.js): approved ones only, and the agent can only
// save drafts, which facilities approve on the queue page.
//
// Written against injected calls so test/rovo.test.mjs runs it on a fake Jira, Confluence and note store.
import { APP_PROPERTY_KEY, LOCATION_PROPERTY, SAMPLE_PROPERTY, categoryOfIssue, parsePanelProperty } from '../shared/portal.js'
import { CATEGORY_LABEL, CATEGORY_NOUN, FLOOR_NAMES, ROOMS, currentPlan, categoryOf, floorOf, roomById, roomCentre, roomName, roomsIn, stackedRooms } from '../shared/office.js'
import { WINDOW_DAYS, computeInsights } from '../shared/insights.js'
import { extraFields, extraSummary, extraValues } from '../shared/requestForm.js'
import { placeOnMap } from './placeOnMap.js'

/** only when no service space is chosen (src/space.js), so the demo site keeps working */
export const DEFAULT_PROJECT = 'FAC'
export const SAMPLE_LABEL = 'office-map-sample'
export const SAMPLE_PREFIX = 'Sample: '
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' }
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,9}$/
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{1,128}$/

/** What the manifest declares; the chat panel shows these as chips. */
export const ACTIONS = {
  'get-repeat-problems': 'GET',
  'get-open-requests': 'GET',
  'find-matching-request': 'GET',
  'get-room-notes': 'GET',
  'draft-room-note': 'GET',
  'draft-contractor-brief': 'GET',
  'create-request': 'CREATE',
  'add-participant': 'UPDATE',
  'save-room-note': 'CREATE',
  'save-confluence-page': 'CREATE',
  'place-on-map': 'UPDATE',
}

const STATUS = { new: 'Waiting for support', indeterminate: 'In progress', done: 'Resolved' }
const CAUSE = 'The requests show where and how often, not why: treat these as places worth checking.'

function ageLabel(d) {
  if (d <= 0) return 'today'
  if (d === 1) return 'yesterday'
  if (d < 14) return `${d} days ago`
  return `${Math.round(d / 7)} weeks ago`
}

export async function body(res, what) {
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`${what} failed (HTTP ${res.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`)
  }
  if (res.status === 204) return null
  // an issue property PUT answers 200/201 with no body (brief 34: the chat's raise request said "Unexpected end of JSON
  // input" after Jira had made the request): no body is null, not an error
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

const parseLocation = (raw) => {
  if (!raw || typeof raw !== 'object' || !roomById(raw.roomId)) return null
  return { roomId: raw.roomId }
}

/** A room from what Rovo or the person typed. `{ room }`, or `{ ask }` when it's unknown or on both floors. */
function pickRoom(text, floor) {
  if (!text) return { ask: 'Which room is it in?' }
  let rooms = roomsIn(`${text}${floor ? ` level ${floor}` : ''}`)
  if (floor) rooms = rooms.filter((r) => r.floor === Number(floor)).concat(rooms.filter((r) => r.floor !== Number(floor))).slice(0, rooms.length)
  if (!rooms.length) return { ask: `I don't know a room called "${String(text).slice(0, 40)}". Rooms: ${ROOMS.filter((r) => r.kind !== 'hall').map(roomName).join(', ')}.` }
  if (rooms.length > 1 && !floorOf(text) && !floor) return { ask: `There's a ${rooms[0].name} on both floors. Which one: ${rooms.map(roomName).join(' or ')}?`, options: rooms }
  return { room: rooms[0] }
}

/**
 * The chosen request type's form: { extra, description } to fill it, false if a required field can't be filled,
 * null if the form couldn't be read (then the request goes with its summary only, as before).
 */
async function readRequestForm(jira, requestType) {
  const res = await jira(`/rest/servicedeskapi/servicedesk/${encodeURIComponent(requestType.serviceDeskId)}/requesttype/${encodeURIComponent(requestType.requestTypeId)}/field`, { headers: { Accept: 'application/json' } }).catch(() => null)
  if (!res?.ok) return null
  const fields = (await res.json().catch(() => ({}))).requestTypeFields ?? []
  // for a person: a text field only if it asks where (the room is all the agent knows), else a plain issue (brief 34)
  const extra = extraFields(fields, { placeOnly: true })
  if (!extra) return false
  return { extra, description: fields.some((f) => f.fieldId === 'description') }
}

/**
 * requestType: { serviceDeskId, requestTypeId } when an admin chose this space and a request type for it
 * (src/space.js): create-request then raises a help-center request of that type. Without it, a plain issue.
 */
export function officeAgent({ jira, confluence, notes, accountId, projectKey = DEFAULT_PROJECT, requestType = null, now = Date.now() }) {
  if (!PROJECT_KEY.test(projectKey)) throw new Error('not a Jira project key')
  let cache = null
  // the chosen request type's form, read once per agent: the confirm card and create-request fill it the same way
  let formRead = null
  const requestForm = () => (formRead ??= requestType ? readRequestForm(jira, requestType) : Promise.resolve(null))

  /** The project's requests with their room and kind, newest first. */
  async function requests() {
    if (cache) return cache
    const out = []
    let token
    do {
      const page = await body(
        await jira('/rest/api/3/search/jql', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            jql: `project = "${projectKey}" ORDER BY created DESC`,
            fields: ['summary', 'status', 'created', 'issuetype', 'labels'],
            properties: [LOCATION_PROPERTY, SAMPLE_PROPERTY, APP_PROPERTY_KEY],
            maxResults: 100,
            ...(token ? { nextPageToken: token } : {}),
          }),
        }),
        `Searching ${projectKey} requests`,
      )
      for (const i of page.issues ?? []) {
        const f = i.fields ?? {}
        const loc = parseLocation(i.properties?.[LOCATION_PROPERTY]) ?? parseLocation(parsePanelProperty(i.properties?.[APP_PROPERTY_KEY]))
        const created = Date.parse(f.created ?? '')
        const cat = f.status?.statusCategory?.key
        out.push({
          key: i.key,
          summary: String(f.summary ?? ''),
          category: categoryOfIssue(i),
          status: f.status?.name ?? STATUS[cat] ?? 'Waiting for support',
          open: cat !== 'done',
          roomId: loc?.roomId ?? null,
          daysAgo: Number.isFinite(created) ? Math.max(0, Math.floor((now - created) / 86_400_000)) : 0,
        })
      }
      token = page.isLast === false ? page.nextPageToken : undefined
    } while (token && out.length < 500)
    cache = out
    return out
  }

  const brief = (t) => ({ key: t.key, summary: t.summary, status: t.status, room: t.roomId ? roomName(roomById(t.roomId)) : 'no location yet', kind: CATEGORY_LABEL[t.category], raised: ageLabel(t.daysAgo) })
  const insightOut = (i) => ({
    where: `${roomName(i.room)}${i.stacked ? ` and ${roomName(i.stacked.room)} directly ${i.stacked.room.floor < i.room.floor ? 'below' : 'above'}` : ''}`,
    kind: CATEGORY_LABEL[i.category],
    requests: i.count + (i.stacked?.count ?? 0),
    detail: i.meta,
    worthChecking: i.hint,
    id: i.id,
  })

  const approvedFor = async (room, category) => {
    // a deleted room's notes stay in storage but aren't shown
    const all = (await notes.list()).filter((n) => n.approved === true && roomById(n.roomId) && (!room || n.roomId === room.id))
    return category ? all.filter((n) => !n.category || n.category === category) : all
  }

  const actions = {
    'get-repeat-problems': async ({ floor } = {}) => {
      const f = floor ? floorOf(String(floor)) : undefined
      const list = computeInsights(await requests()).filter((i) => !f || i.room.floor === f || i.stacked?.room.floor === f)
      return {
        answer: list.length
          ? `${list.length} repeat problem${list.length > 1 ? 's' : ''} in the last ${WINDOW_DAYS} days (3 or more requests of one kind in one room).`
          : `No room${f ? ` on ${FLOOR_NAMES[f]}` : ''} has 3 or more requests of one kind in the last ${WINDOW_DAYS} days.`,
        repeatProblems: list.map(insightOut),
        note: CAUSE,
      }
    },

    'get-open-requests': async ({ room, floor } = {}) => {
      let scope = null
      if (room) {
        const p = pickRoom(room, floor)
        if (p.ask) return { answer: p.ask }
        scope = p.room
      }
      const f = floor ? floorOf(String(floor)) : undefined
      const open = (await requests()).filter((t) => t.open && t.roomId && (scope ? t.roomId === scope.id : !f || roomById(t.roomId).floor === f)).sort((a, b) => a.daysAgo - b.daysAgo)
      const where = scope ? roomName(scope) : f ? FLOOR_NAMES[f] : 'the office'
      return { answer: open.length ? `${open.length} open request${open.length > 1 ? 's' : ''} in ${where}.` : `Nothing open in ${where}.`, requests: open.slice(0, 10).map(brief) }
    },

    'find-matching-request': async ({ room, problem, category, floor } = {}) => {
      const p = pickRoom(room ?? problem, floor)
      if (p.ask) return { answer: p.ask }
      const cat = categoryOf(category) ?? categoryOf(problem)
      if (!cat) return { answer: `What kind of problem is it in ${roomName(p.room)}: heating & cooling, plumbing, electrical, AV, cleaning or furniture?` }
      const match = (await requests()).find((t) => t.open && t.roomId === p.room.id && t.category === cat)
      const known = (await approvedFor(p.room, cat))[0]
      const noteLine = known ? ` Facilities left a note on this room: "${known.text}"` : ''
      if (match)
        return {
          answer: `That looks already reported: ${match.key} "${match.summary}" (${match.status}, raised ${ageLabel(match.daysAgo)}). I can add you as a request participant so you get the same updates, instead of a second request.${noteLine}`,
          match: brief(match),
          offer: { action: 'add-participant', issueKey: match.key },
          roomNote: known?.text ?? null,
        }
      return {
        answer: `Nothing like that is open in ${roomName(p.room)}. I can raise a ${CATEGORY_LABEL[cat].toLowerCase()} request there.${noteLine}`,
        match: null,
        offer: { action: 'create-request', room: p.room.id, category: cat },
        roomNote: known?.text ?? null,
      }
    },

    'get-room-notes': async ({ room } = {}) => {
      let scope = null
      if (room) {
        const p = pickRoom(room)
        if (p.ask) return { answer: p.ask }
        scope = p.room
      }
      const list = await approvedFor(scope)
      return {
        answer: list.length ? `${list.length} room note${list.length > 1 ? 's' : ''}${scope ? ` on ${roomName(scope)}` : ''}, written by facilities after past fixes.` : `No room notes${scope ? ` on ${roomName(scope)}` : ''} yet.`,
        notes: list.slice(0, 10).map((n) => ({ room: roomById(n.roomId) ? roomName(roomById(n.roomId)) : n.roomId, text: n.text, fromRequest: n.fromKey, saved: String(n.createdAt).slice(0, 10) })),
      }
    },

    'draft-room-note': async ({ issueKey, resolution } = {}) => {
      const key = String(issueKey ?? '').toUpperCase()
      const t = (await requests()).find((x) => x.key === key)
      if (!t) return { answer: `I can't find ${key || 'that request'} in ${projectKey}.` }
      if (!t.roomId) return { answer: `${t.key} has no room on the map yet, so a room note has nowhere to go. Place it on the map first.` }
      const room = roomById(t.roomId)
      const same = (await requests()).filter((x) => x.daysAgo <= WINDOW_DAYS && x.category === t.category)
      const here = same.filter((x) => x.roomId === room.id).length
      const fix = String(resolution ?? '').trim().replace(/\s+/g, ' ').replace(/[.!]?$/, '.')
      const lead = fix.length > 1 ? fix.charAt(0).toUpperCase() + fix.slice(1) : `${t.summary.replace(/\.$/, '')}.`
      const text = here >= 3 ? `${lead} Repeat problem: ${here} ${CATEGORY_NOUN[t.category]} requests here in ${WINDOW_DAYS} days.` : lead
      return { answer: `Draft note for ${roomName(room)} (not saved yet): "${text}"`, draft: { room: room.id, text, fromKey: t.key, category: t.category } }
    },

    'draft-contractor-brief': async ({ room, category } = {}) => {
      const all = computeInsights(await requests())
      let pick = all[0]
      if (room) {
        const p = pickRoom(room)
        if (p.ask) return { answer: p.ask }
        pick = all.find((i) => i.room.id === p.room.id || i.stacked?.room.id === p.room.id) ?? null
      }
      const cat = categoryOf(category)
      if (cat) pick = (pick?.category === cat ? pick : null) ?? all.find((i) => i.category === cat) ?? null
      if (!pick) return { answer: 'There is no repeat problem to write up for that.' }
      const rooms = [pick.room, ...(pick.stacked ? [pick.stacked.room] : [])]
      const list = (await requests()).filter((t) => rooms.some((r) => r.id === t.roomId) && t.category === pick.category && t.daysAgo <= WINDOW_DAYS).sort((a, b) => b.daysAgo - a.daysAgo)
      const title = `${CATEGORY_LABEL[pick.category]} brief: ${rooms.map((r) => `L${r.floor} ${r.name}`).join(' + ')}`
      const lines = [
        `Where: ${rooms.map(roomName).join(' and ')}${pick.stacked ? ', one directly above the other' : ''}.`,
        `What: ${list.length} ${CATEGORY_NOUN[pick.category]} requests in the last ${WINDOW_DAYS} days, ${list.filter((t) => t.open).length} still open.`,
        '',
        'History (oldest first):',
        ...list.map((t) => `- ${t.key} · ${ageLabel(t.daysAgo)} · ${roomName(roomById(t.roomId))}: "${t.summary}"${t.open ? '' : ' (resolved)'}`),
        '',
        `Ask: ${pick.hint}`,
        'Not known from the requests: the cause. Please confirm on site.',
      ]
      return { answer: `Draft brief "${title}" (not saved yet). It sticks to what the requests show; the cause still needs confirming on site.`, title, body: lines.join('\n') }
    },

    'create-request': async ({ room, summary, category, floor } = {}) => {
      const p = pickRoom(room, floor)
      if (p.ask) return { answer: p.ask }
      const text = String(summary ?? '').trim().replace(/\s+/g, ' ').slice(0, 200)
      if (!text) return { answer: 'What should the request say?' }
      const cat = categoryOf(category) ?? categoryOf(text) ?? 'other'
      // a request whose summary starts "Sample:" is a test: labelled like the sample office's, so it can be found and removed
      const sample = /^sample:/i.test(text)
      // the chosen request type's form: its other required fields filled like the sample office's (a select, the
      // priority, the room as text: Jira's Facilities template, brief 33). A field it can't fill, or a 400: a plain issue
      const form = await requestForm()
      const viaDesk = requestType && form !== false
        ? await jira('/rest/servicedeskapi/request', {
            method: 'POST',
            headers: JSON_HEADERS,
            body: JSON.stringify({
              serviceDeskId: requestType.serviceDeskId,
              requestTypeId: requestType.requestTypeId,
              requestFieldValues: {
                summary: text,
                ...(form?.description ? { description: `${text}. Raised from Office Map, in ${roomName(p.room)}.` } : {}),
                ...extraValues(form?.extra, roomName(p.room)),
              },
            }),
          })
        : null
      if (form === false) console.warn(`[office-map] the chosen request type in ${projectKey} needs a field Office Map can't fill; raising a plain issue instead`)
      if (viaDesk?.status === 400) console.warn(`[office-map] the chosen request type in ${projectKey} refused the request (HTTP 400); raising a plain issue instead`)
      if (viaDesk && viaDesk.status !== 400) {
        const properties = { [LOCATION_PROPERTY]: roomCentre(p.room) }
        if (sample) properties[SAMPLE_PROPERTY] = { v: 1, category: cat, channel: 'portal', batch: 'rovo' }
        const made = await body(viaDesk, `Raising the request in ${projectKey}`)
        const key = String(made?.issueKey ?? '')
        if (!ISSUE_KEY.test(key)) throw new Error(`Jira didn't say which request it raised in ${projectKey}`)
        if (sample) await body(await jira(`/rest/api/3/issue/${key}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ update: { labels: [{ add: SAMPLE_LABEL }] } }) }), `Labelling ${key}`)
        for (const [prop, value] of Object.entries(properties)) {
          await body(await jira(`/rest/api/3/issue/${key}/properties/${prop}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(value) }), `Pinning ${key} to the room`)
        }
        cache = null
        return { answer: `Raised ${key} "${text}" in ${roomName(p.room)}. Facilities will see it in their queue, pinned to the room.`, key, room: p.room.id, sample }
      }
      const meta = await body(await jira(`/rest/api/3/issue/createmeta/${projectKey}/issuetypes?maxResults=50`, { headers: { Accept: 'application/json' } }), `Reading ${projectKey}'s request types`)
      const types = (meta.issueTypes ?? meta.values ?? []).filter((t) => !t.subtask)
      const type = types.find((t) => /service request/i.test(t.name)) ?? types.find((t) => /^task$/i.test(t.name)) ?? types[0]
      if (!type) return { answer: `I can't raise requests in ${projectKey}: it has no request type I can use.` }
      const properties = [{ key: LOCATION_PROPERTY, value: roomCentre(p.room) }]
      if (sample) properties.push({ key: SAMPLE_PROPERTY, value: { v: 1, category: cat, channel: 'portal', batch: 'rovo' } })
      const created = await body(
        await jira('/rest/api/3/issue', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            fields: { project: { key: projectKey }, issuetype: { id: type.id }, summary: text, ...(sample ? { labels: [SAMPLE_LABEL] } : {}) },
            properties,
          }),
        }),
        `Raising the request in ${projectKey}`,
      )
      cache = null
      return { answer: `Raised ${created.key} "${text}" in ${roomName(p.room)}. Facilities will see it in their queue, pinned to the room.`, key: created.key, room: p.room.id, sample }
    },

    'add-participant': async ({ issueKey } = {}) => {
      const key = String(issueKey ?? '').toUpperCase()
      if (!ISSUE_KEY.test(key)) return { answer: 'Which request? I need its key, like FAC-131.' }
      if (!accountId || !ACCOUNT_ID.test(accountId)) return { answer: "I can't tell who you are, so I can't add you." }
      let res = await jira(`/rest/servicedeskapi/request/${key}/participant`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ accountIds: [accountId] }) })
      // an issue made in Jira rather than the help center has no request type, so the request API can't see
      // it: add the person through the issue's own "Request participants" field instead
      if (res.status === 404) {
        const fields = await body(await jira('/rest/api/3/field', { headers: { Accept: 'application/json' } }), 'Reading Jira fields')
        const field = (fields ?? []).find((f) => /^request participants$/i.test(f.name ?? ''))
        if (field) res = await jira(`/rest/api/3/issue/${key}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ update: { [field.id]: [{ add: { accountId } }] } }) })
      }
      if (!res.ok) return { answer: `Jira didn't add you to ${key} (HTTP ${res.status}). You may not be able to see that request.` }
      return { answer: `Added you as a request participant on ${key}. You'll get the same updates as the reporter.`, key, added: true }
    },

    // brief 43: pin a request to the room its words (or the person) name; same code as the create trigger
    'place-on-map': async ({ issueKey, room } = {}) => {
      const key = String(issueKey ?? '').toUpperCase()
      if (!ISSUE_KEY.test(key)) return { answer: 'Which request? I need its key, like FAC-131.' }
      // a Rovo room input is just words; a room id from the chat panel is used as is
      const r = await placeOnMap({ jira, plan: currentPlan(), now })({ issue: key, room: room ? String(room).slice(0, 80) : undefined, projectKey })
      cache = null
      if (r.placed) return { answer: `Put ${r.key} on the map in ${r.room}. ${r.reason}${r.comment ? ` Added an internal note: "${r.comment}"` : ''}`, ...r }
      if (r.why === 'already has a spot') return { answer: `${r.key} is already on the map; I left its spot alone.`, ...r }
      if (r.why === 'no room matched') return { answer: `I can't tell which room ${r.key} is about from its words. Which room is it in?`, ...r }
      return { answer: `I didn't place ${r.key ?? key}: ${r.why}.`, ...r }
    },

    'save-room-note': async ({ room, text, fromKey, category } = {}) => {
      const p = pickRoom(room)
      if (p.ask) return { answer: p.ask }
      const note = await notes.addDraft({ roomId: p.room.id, text, fromKey: ISSUE_KEY.test(String(fromKey ?? '').toUpperCase()) ? String(fromKey).toUpperCase() : null, category: categoryOf(category) ?? undefined, author: 'Office Map agent' })
      return { answer: `Saved as a draft note on ${roomName(p.room)}. Facilities approve it on the Office Map queue page before anyone else sees it.`, noteId: note.id, room: p.room.id, approved: false }
    },

    'save-confluence-page': async ({ title, body: text, spaceKey } = {}) => {
      const t = String(title ?? '').trim().slice(0, 200)
      if (!t || !text) return { answer: 'A page needs a title and some text.' }
      const spaces = await body(await confluence(`/wiki/api/v2/spaces?limit=50${spaceKey ? `&keys=${encodeURIComponent(spaceKey)}` : ''}`, { headers: { Accept: 'application/json' } }), 'Finding the Confluence space')
      const list = (spaces.results ?? []).filter((s) => s.type !== 'personal')
      const space = list.find((s) => /workplace|facilit/i.test(s.name)) ?? list[0]
      if (!space) return { answer: `I can't find a Confluence space${spaceKey ? ` with key ${spaceKey}` : ''} you can write to.` }
      const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      const storage = String(text).split(/\n{2,}/).map((para) => `<p>${esc(para).replace(/\n/g, '<br/>')}</p>`).join('')
      const page = await body(
        await confluence('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId: space.id, status: 'current', title: t, body: { representation: 'storage', value: storage } }) }),
        'Saving the Confluence page',
      )
      return { answer: `Saved "${t}" to the ${space.name} space in Confluence.`, pageId: page.id, space: space.key, url: page._links?.webui ?? null }
    },
  }

  /** what raising a request in `roomId` fills in for the person, for the confirm card ('' when nothing) */
  const raisePreview = async (roomId) => {
    const form = await requestForm().catch(() => null)
    const room = roomById(roomId)
    return form && room ? extraSummary(form.extra, roomName(room)) : ''
  }
  return { actions, requests, raisePreview }
}

// ---------- the in-app chat: picks actions from a sentence, the way Rovo's model would ----------

const act = (...keys) => keys.map((key) => ({ key, verb: ACTIONS[key] }))
export const STARTERS = ['What keeps breaking in the office?', "What's going on upstairs?", 'The aircon in Harbour is freezing', 'What do we know about Harbour?', 'Write a brief for the plumber']

/** One turn of the in-app chat: { text, actions, cards }. Write actions come back as a confirm card; nothing is changed here. */
export async function ask(agent, raw) {
  const text = String(raw ?? '').trim().slice(0, 500)
  const { actions: a } = agent
  const category = categoryOf(text)
  const rooms = roomsIn(text)
  const floor = floorOf(text)
  const isQuestion = /\?|^(is|are|what|any|anything|show|which|where|how|tell|can|do)\b/i.test(text)
  const wantsBrief = /\b(brief|write.?up|contractor|plumber|electrician|tradesperson)\b/i.test(text)
  const wantsPattern = /\b(keeps?|repeat\w*|pattern|again|worst|hotspots?|breaking|most|often)\b/i.test(text)

  if (!text || /^(hi|hey|hello|help)\b/i.test(text))
    return { text: "I'm the Office Map agent. Ask what keeps breaking, tell me about a problem, or ask about a room.", actions: [], cards: [{ type: 'choice', options: STARTERS }] }

  if (/\b(what do (we|you) know|notes?|learn\w*|history)\b/i.test(text)) {
    const r = await a['get-room-notes']({ room: rooms[0]?.id })
    return { text: r.answer, actions: act('get-room-notes'), cards: r.notes?.length ? [{ type: 'notes', notes: r.notes }] : [] }
  }
  if (wantsBrief) {
    const trade = /plumb/i.test(text) ? 'plumbing' : /electric/i.test(text) ? 'electrical' : category
    const r = await a['draft-contractor-brief']({ room: rooms[0]?.id, category: trade ?? undefined })
    return { text: r.answer, actions: act('get-repeat-problems', 'draft-contractor-brief'), cards: r.body ? [{ type: 'brief', title: r.title, body: r.body }] : [] }
  }
  if (category && !isQuestion && rooms.length) {
    if (rooms.length > 1) return { text: `There's a ${rooms[0].name} on both floors. Which one?`, actions: [], cards: [{ type: 'choice', options: rooms.map((r) => `${text} (${roomName(r)})`) }] }
    const room = rooms[0]
    const r = await a['find-matching-request']({ room: room.id, problem: text })
    const cards = []
    if (r.roomNote) cards.push({ type: 'notes', notes: [{ room: roomName(room), text: r.roomNote }] })
    if (r.match) {
      cards.push({ type: 'requests', requests: [r.match] })
      cards.push({ type: 'confirm', verb: 'UPDATE', action: 'add-participant', inputs: { issueKey: r.match.key }, title: `Add you as a request participant on ${r.match.key}`, confirmLabel: 'Add me' })
    } else if (r.offer) {
      const summary = text.charAt(0).toUpperCase() + text.slice(1)
      const sets = agent.raisePreview ? await agent.raisePreview(room.id) : ''
      cards.push({ type: 'confirm', verb: 'CREATE', action: 'create-request', inputs: { room: room.id, summary, category: r.offer.category }, title: `Raise "${summary}" in ${roomName(room)}`, confirmLabel: 'Raise request', ...(sets ? { detail: `Also sets: ${sets}` } : {}) })
    }
    return { text: r.answer.replace(/ Facilities left a note.*$/, r.roomNote ? ' Facilities left a note on this room.' : ''), actions: act('find-matching-request', ...(r.roomNote ? ['get-room-notes'] : [])), cards }
  }
  if (category && !isQuestion) return { text: `Sounds like a ${CATEGORY_LABEL[category].toLowerCase()} problem. Which room is it in?`, actions: [], cards: [] }
  if (rooms.length && !wantsPattern) {
    const r = await a['get-open-requests']({ room: rooms.length > 1 && !floor ? rooms[0].id : rooms[0].id })
    return { text: r.answer, actions: act('get-open-requests'), cards: r.requests?.length ? [{ type: 'requests', requests: r.requests }] : [] }
  }
  // "What's going on upstairs?": the floor's open requests and any repeat problem there
  if (floor && !rooms.length && isQuestion && !wantsPattern) {
    const open = await a['get-open-requests']({ floor: String(floor) })
    const rep = await a['get-repeat-problems']({ floor: String(floor) })
    const top = rep.repeatProblems[0]
    const lead = top ? ` Worth a look: ${top.requests} ${top.kind.toLowerCase()} requests in ${top.where}. ${top.worthChecking}` : ''
    const cards = [...(open.requests?.length ? [{ type: 'requests', requests: open.requests }] : []), ...(rep.repeatProblems.length ? [{ type: 'insights', insights: rep.repeatProblems }] : [])]
    return { text: `${open.answer}${lead}`.trim(), actions: act('get-open-requests', 'get-repeat-problems'), cards }
  }
  if (wantsPattern || /broken|wrong|problem|issue|faulty/i.test(text)) {
    const r = await a['get-repeat-problems']({ floor })
    const top = r.repeatProblems[0]
    const lead = top ? ` The biggest: ${top.requests} ${top.kind.toLowerCase()} requests in ${top.where}. ${top.worthChecking}` : ''
    return { text: `${r.answer}${lead} ${r.repeatProblems.length ? CAUSE : ''}`.trim(), actions: act('get-repeat-problems'), cards: r.repeatProblems.length ? [{ type: 'insights', insights: r.repeatProblems }] : [] }
  }
  return { text: "I'm not sure I followed. I can tell you what keeps breaking and where, check a room, report a problem, or write up a repeat problem for a contractor.", actions: [], cards: [{ type: 'choice', options: STARTERS }] }
}

/** Runs one confirmed write from the chat panel (the panel's "Add me" / "Raise request" / "Save"). */
export async function run(agent, action, inputs) {
  if (!Object.hasOwn(ACTIONS, action)) throw new Error('not an Office Map action')
  return agent.actions[action](inputs ?? {})
}

export { stackedRooms }
