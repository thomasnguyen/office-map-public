// Brief 43 on the real site: the agent puts a plain-text request on the map by itself.
//  1. Raises "Sample: the sink upstairs is leaking again" through the JSM request API, as the owner, with no
//     map spot (what a help center request looks like when the employee doesn't touch the map), and labels it
//     office-map-sample.
//  2. Polls officeMap.location until the create trigger (src/portal.js copySpot → src/placeOnMap.js) writes it,
//     and times it from the create call.
//  3. Reads the request's comments for the agent's internal note.
//  4. Always: deletes the request it raised, by key, only if it still says "Sample:" and carries the label.
// Writes <out>/43-agent-places.json. Needs the sample office loaded for the repeat-problem note (drive.mjs sample:load).
//
//   node app/e2e/agent-places-path.mjs --out <dir> [--site demo] [--project FAC] [--auth <file>] [--text "Sample: ..."]
// Also used by judge-path.mjs --agent-places.
import { request } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_AUTH, LOCATION_PROP, parseArgs, queuePageUrl } from './lib.mjs'

export const TEXT = 'Sample: the sink upstairs is leaking again'
const LABEL = 'office-map-sample'

const adfText = (n) => (!n ? '' : n.type === 'text' ? n.text : (n.content ?? []).map(adfText).join(' '))

// onRaised(key, t0) runs right after the raise; whilePlaced(result) after the pin and note are read, before the delete (lane 45)
export async function runAgentPlaces({ origin, authFile, project = 'FAC', text = TEXT, description = 'Raised by the brief 43 test run. Plain text, no map spot.', log = console.log, waitMs = 30_000, onRaised = null, whilePlaced = null }) {
  if (!text.startsWith('Sample:')) throw new Error('the test request must start with "Sample:"')
  const api = await request.newContext({ baseURL: origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json', 'X-Atlassian-Token': 'no-check' } })
  const result = { site: origin, text, key: null }
  const json = async (res, what) => {
    if (!res.ok()) throw new Error(`${what}: HTTP ${res.status()} ${(await res.text()).slice(0, 200)}`)
    return res.status() === 204 ? null : res.json().catch(() => null)
  }
  try {
    // the project's help center and a request type that needs only a summary (and maybe a description)
    const desks = await json(await api.get('/rest/servicedeskapi/servicedesk?limit=50'), 'Listing service desks')
    const desk = desks.values.find((d) => d.projectKey === project)
    if (!desk) throw new Error(`no service desk for ${project}`)
    const types = await json(await api.get(`/rest/servicedeskapi/servicedesk/${desk.id}/requesttype?limit=50`), 'Listing request types')
    let type = null
    for (const t of types.values) {
      const f = await json(await api.get(`/rest/servicedeskapi/servicedesk/${desk.id}/requesttype/${t.id}/field`), 'Reading a request form')
      const required = f.requestTypeFields.filter((x) => x.required).map((x) => x.fieldId)
      if (required.every((id) => id === 'summary' || id === 'description')) {
        type = { id: t.id, name: t.name, description: f.requestTypeFields.some((x) => x.fieldId === 'description') }
        if (/maintenance|repair|facilit/i.test(t.name)) break
      }
    }
    if (!type) throw new Error(`no request type in ${project} that needs only a summary`)
    result.requestType = type.name

    const t0 = Date.now()
    const made = await json(
      await api.post('/rest/servicedeskapi/request', {
        data: { serviceDeskId: desk.id, requestTypeId: type.id, requestFieldValues: { summary: text, ...(type.description ? { description } : {}) } },
      }),
      'Raising the request',
    )
    result.key = made.issueKey
    onRaised?.(result.key, t0)
    log(`raised ${result.key} (${type.name}): "${text}"`)
    await json(await api.put(`/rest/api/3/issue/${result.key}`, { data: { update: { labels: [{ add: LABEL }] } } }), `Labelling ${result.key}`)

    // the agent's pin
    let spot = null
    while (Date.now() - t0 < waitMs) {
      const res = await api.get(`/rest/api/3/issue/${result.key}/properties/${LOCATION_PROP}`)
      if (res.ok()) {
        spot = (await res.json()).value
        break
      }
      await new Promise((r) => setTimeout(r, 400))
    }
    result.seconds = spot ? Math.round((Date.now() - t0) / 100) / 10 : null
    result.location = spot
    log(spot ? `placed in ${spot.roomId} by ${spot.placedBy} after ${result.seconds} s: ${spot.reason}` : `no spot after ${waitMs / 1000} s`)

    // the internal note (posted right after the pin; give it a moment)
    for (let i = 0; i < 10; i++) {
      const c = await json(await api.get(`/rest/api/3/issue/${result.key}/comment?expand=properties`), 'Reading comments')
      result.comments = (c.comments ?? []).map((x) => ({ text: adfText(x.body), internal: (x.properties ?? []).some((p) => p.key === 'sd.public.comment' && p.value?.internal === true) }))
      if (result.comments.length || !spot) break
      await new Promise((r) => setTimeout(r, 1000))
    }
    log(result.comments?.length ? `comment${result.comments[0].internal ? ' (internal)' : ''}: ${result.comments[0].text}` : 'no comment')
    if (whilePlaced) await whilePlaced(result)
  } finally {
    if (result.key) {
      const issue = await api.get(`/rest/api/3/issue/${result.key}?fields=summary,labels`).then((r) => (r.ok() ? r.json() : null))
      if (issue?.fields?.summary?.startsWith('Sample:') && issue.fields.labels?.includes(LABEL)) {
        const del = await api.delete(`/rest/api/3/issue/${result.key}`)
        result.deleted = del.ok()
        log(`${del.ok() ? 'deleted' : `couldn't delete (HTTP ${del.status()})`} ${result.key}`)
      } else {
        result.deleted = false
        log(`left ${result.key}: it no longer looks like this run's Sample request`)
      }
    }
    await api.dispose()
  }
  return result
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2), { out: 'str', site: 'str', project: 'str', auth: 'str', text: 'str' })
  const authFile = args.auth ?? DEFAULT_AUTH
  if (!existsSync(authFile)) {
    console.log(`No saved login at ${authFile}; skipping.`)
    process.exit(0)
  }
  const outDir = resolve(args.out ?? 'agent-places-out')
  mkdirSync(outDir, { recursive: true })
  const origin = new URL(queuePageUrl({ site: args.site ?? 'demo', project: args.project ?? 'FAC' })).origin
  const r = await runAgentPlaces({ origin, authFile, project: args.project ?? 'FAC', ...(args.text ? { text: args.text } : {}) })
  writeFileSync(resolve(outDir, '43-agent-places.json'), JSON.stringify(r, null, 2))
  const ok = r.location?.placedBy === 'agent' && r.deleted
  process.exit(ok ? 0 : 1)
}
