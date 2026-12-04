// Shared by the page (static/office-map) and the backend (src/): plain JS so the Forge bundler and
// Node's test runner take it as is. Types: portal.d.ts.
//
// The help center's raise-request form carries Office Map's panel (manifest: portal-request-create
// panel). The panel calls view.submit({ fields: [{ key: 'officeMap', value: { v, roomId, x, z, category } }] })
// and JSM writes that, when the customer sends the form, as an issue property whose key is the app id
// (the UUID part of app.id in manifest.yml). The trigger in src/portal.js then copies the spot to
// officeMap.location, the property the queue page and the JQL index read.

/** JSM writes the panel's fields under this property key: the UUID part of app.id in manifest.yml. */
export const APP_PROPERTY_KEY = '06b9f6b6-329e-4c9a-8dc7-a6d22117d0df'
/** The one field the panel submits. */
export const PANEL_FIELD = 'officeMap'
export const LOCATION_PROPERTY = 'officeMap.location'
export const SAMPLE_PROPERTY = 'officeMap.sample'

export const CATEGORY_IDS = ['hvac', 'plumbing', 'electrical', 'cleaning', 'av', 'furniture', 'other']
const CATEGORY_SET = new Set(CATEGORY_IDS)
export const isCategory = (c) => typeof c === 'string' && CATEGORY_SET.has(c)

/** Room ids on the plan look like "l1-kitchen" (shared/plan.js). Checked before a room goes into JQL. */
export { ROOM_ID } from './plan.js'
import { LIMITS, ROOM_ID } from './plan.js'
/** Inside the largest footprint a plan can have; whether the room exists is checked where it's shown. */
const inPlan = (x, z) => Number.isFinite(x) && Number.isFinite(z) && x >= 0 && x <= LIMITS.maxSide && z >= 0 && z <= LIMITS.maxSide

/**
 * Map colour from the words in the request. JSM requests don't carry the map's six kinds, so this is
 * a guess used for the pin colour and icon; anything it can't place is "Other".
 */
export function guessCategory(text) {
  const s = String(text).toLowerCase()
  if (/\b(hdmi|projector|screen|monitor|tv|display|speaker|microphone|camera|video|zoom|av)\b/.test(s)) return 'av'
  if (/\b(toilet|tap|sink|leak\w*|drip\w*|water|drain\w*|flood\w*|plumb\w*|pipe|dishwasher)\b/.test(s)) return 'plumbing'
  if (/\b(cold|freezing|hot|warm|heat\w*|cool\w*|air ?con\w*|a\/c|hvac|temperature|thermostat|draft|draught)\b/.test(s)) return 'hvac'
  if (/\b(light|lights|bulb|power|socket|outlet|electric\w*|flicker\w*|badge|plug|burnt|burning)\b/.test(s)) return 'electrical'
  if (/\b(clean\w*|spill\w*|stain\w*|bins?|rubbish|trash|mess|dirty|smell\w*|vacuum)\b/.test(s)) return 'cleaning'
  if (/\b(chair|desk|table|sofa|couch|furniture|shelf|shelves|cabinet|drawer|wobbl\w*|locker)\b/.test(s)) return 'furniture'
  return 'other'
}

/** What the panel submits, rounded to centimetres. Null when the spot isn't on the plan (`size`: the plan's footprint). */
export function panelValue(spot, category, size) {
  if (!spot || !ROOM_ID.test(String(spot.roomId)) || !inPlan(spot.x, spot.z)) return null
  if (size && (spot.x > size.planW || spot.z > size.planD)) return null
  const r = (n) => Math.round(n * 100) / 100
  return { v: 1, roomId: spot.roomId, x: r(spot.x), z: r(spot.z), ...(isCategory(category) ? { category } : {}) }
}

function checkedSpot(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { roomId, x, z, category } = raw
  if (typeof roomId !== 'string' || !ROOM_ID.test(roomId)) return null
  if (typeof x !== 'number' || typeof z !== 'number' || !inPlan(x, z)) return null
  return { roomId, x, z, category: isCategory(category) ? category : null }
}

/**
 * The panel's spot, read back from the app-id property. On the demo site (Dec 3, 2026) JSM stored the
 * whole view.submit payload: { fields: [{ key: 'officeMap', value }], isValid: true }. The docs only say
 * "an object containing your fields", so this also accepts the field keyed by name ({ officeMap: {...} }),
 * a bare fields list and the bare value.
 */
export function parsePanelProperty(raw) {
  if (!raw || typeof raw !== 'object') return null
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.fields) ? raw.fields : null
  if (list) {
    const f = list.find((x) => x && x.key === PANEL_FIELD)
    return f ? checkedSpot(f.value) : null
  }
  if (raw[PANEL_FIELD]) return checkedSpot(raw[PANEL_FIELD])
  return checkedSpot(raw)
}

/** The value the trigger copies into officeMap.location: the same { roomId, x, z } the queue page writes. */
export function locationFromPanel(raw) {
  const p = parsePanelProperty(raw)
  return p ? { roomId: p.roomId, x: p.x, z: p.z } : null
}

/** The kind of problem of a request: Office Map's own record first, then a guess from its words. */
export function categoryOfIssue(issue) {
  const sample = issue?.properties?.[SAMPLE_PROPERTY]
  if (sample && sample.v === 1 && isCategory(sample.category)) return sample.category
  const panel = parsePanelProperty(issue?.properties?.[APP_PROPERTY_KEY])
  if (panel?.category) return panel.category
  const f = issue?.fields ?? {}
  return guessCategory(`${f.issuetype?.name ?? ''} ${f.summary ?? ''}`)
}

/** Open requests with a spot in one room, newest first. projectKey and roomId are checked by the caller. */
export function openInRoomJql(projectKey, roomId) {
  if (!/^[A-Z][A-Z0-9_]{0,49}$/.test(projectKey)) throw new Error('not a Jira project key')
  if (!ROOM_ID.test(roomId)) throw new Error('not a room on the plan')
  return `project = "${projectKey}" AND officeMapRoom = "${roomId}" AND statusCategory != Done ORDER BY created DESC`
}
