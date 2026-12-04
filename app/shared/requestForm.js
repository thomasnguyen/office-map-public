// Filling a JSM request type's form: shared by the sample office (static/office-map/src/data/sample.ts) and the
// agent's create-request (src/rovo.js). Jira's Facilities template makes "Report a maintenance issue" require
// "What type of maintenance issue is it?" (a select), "What is the location of the maintenance issue?" (text) and the
// priority, on top of summary and description (brief 33). Plain JS, so the backend and the page both import it.

/** fields every caller fills by name: summary, description, labels */
export const REQUEST_FILLED = new Set(['summary', 'description', 'labels'])
const TEXT_FIELDS = /:(textfield|textarea)$/
/** a text field's name that asks where: the only text the agent writes for someone (brief 34) */
export const PLACE_NAME = /\b(where|location|room|area|floor|place)\b/i

/**
 * How to fill a required field that isn't filled by name, or null if it can't be: a select gets "Minor repair" (or
 * its first option), the priority Medium (or the middle one), a text field the request's room ({ where: true }).
 * With placeOnly (the agent, raising a request for a person), a text field only if its name asks where.
 * Each carries the field's name and the picked value's label, so a confirm card can say what it sets.
 */
export function fillField(f, { placeOnly = false } = {}) {
  const name = f.name ?? f.fieldId
  const s = f.jiraSchema ?? {}
  const vals = f.validValues ?? []
  if ((s.type === 'priority' || s.system === 'priority') && vals.length) {
    const v = vals.find((x) => /^medium$/i.test(x.label ?? '')) ?? vals[Math.floor(vals.length / 2)]
    return { fieldId: f.fieldId, name, value: { id: v.value }, label: v.label ?? v.value }
  }
  if (s.type === 'option' && vals.length) {
    // "Minor repair" before "Major repair": both say repair
    const v = vals.find((x) => /minor/i.test(x.label ?? '')) ?? vals.find((x) => /repair|fault|break/i.test(x.label ?? '')) ?? vals[0]
    return { fieldId: f.fieldId, name, value: { id: v.value }, label: v.label ?? v.value }
  }
  if (s.type === 'string' && TEXT_FIELDS.test(s.custom ?? '') && (!placeOnly || PLACE_NAME.test(name))) return { fieldId: f.fieldId, name, where: true }
  return null
}

/** The extra values a form needs, or null if one of its required fields can't be filled. */
export function extraFields(fields, opts = {}) {
  const out = []
  for (const f of fields ?? []) {
    if (!f.required || REQUEST_FILLED.has(f.fieldId)) continue
    const x = fillField(f, opts)
    if (!x) return null
    out.push(x)
  }
  return out
}

/** requestFieldValues for the extras, with `where` (the room as words) in the text fields */
export function extraValues(extra, where) {
  return Object.fromEntries((extra ?? []).map((x) => [x.fieldId, 'where' in x ? where : x.value]))
}

/** What a confirm card says it sets: "What type of maintenance issue is it?: Minor repair · Priority: Medium" */
export function extraSummary(extra, where) {
  return (extra ?? []).map((x) => `${x.name ?? x.fieldId}: ${'where' in x ? where : x.label ?? ''}`).join(' · ')
}
