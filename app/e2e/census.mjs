// Read-only head count of a site's requests with JQL, using the owner's saved login: every request in
// the project (key, summary, labels) and every request on the site labelled office-map-sample.
// Run it before and after a sample-office load-and-undo to check the real requests are untouched.
// Only GET calls. Never prints the saved session.
//
//   node app/e2e/census.mjs --out <file.json> [--site dev|demo] [--project FAC] [--auth <file>] [--compare <earlier.json>]
import { request } from 'playwright'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs, queuePageUrl, DEFAULT_AUTH } from './lib.mjs'

const args = parseArgs(process.argv.slice(2), { out: 'str', site: 'str', project: 'str', auth: 'str', compare: 'str' })
if (!args.out) { console.error('usage: census.mjs --out <file.json> [--site demo] [--compare <earlier.json>]'); process.exit(2) }
const authFile = args.auth ?? DEFAULT_AUTH
if (!existsSync(authFile)) { console.error(`no saved login at ${authFile}`); process.exit(2) }
const project = args.project ?? 'FAC'
const origin = new URL(queuePageUrl({ site: args.site ?? 'dev', project })).origin

const api = await request.newContext({ baseURL: origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json' } })
async function search(jql) {
  const out = []
  let token
  do {
    const q = new URLSearchParams({ jql, fields: 'summary,labels,status', maxResults: '100', ...(token ? { nextPageToken: token } : {}) })
    const res = await api.get(`/rest/api/3/search/jql?${q}`)
    if (!res.ok()) throw new Error(`JQL ${jql} -> HTTP ${res.status()}`)
    const body = await res.json()
    // a real request's summary stays on the site: the file keeps only the app's own "Sample:" summaries
    const summary = (s) => (s?.startsWith('Sample:') ? s : '(real request: summary not kept)')
    out.push(...body.issues.map((i) => ({ key: i.key, summary: summary(i.fields.summary), labels: i.fields.labels, status: i.fields.status?.name })))
    token = body.isLast === false ? body.nextPageToken : undefined
  } while (token)
  return out
}

const census = {
  site: origin,
  at: new Date().toISOString(),
  project: await search(`project = "${project}" ORDER BY key ASC`),
  labelled: await search('labels = "office-map-sample" ORDER BY key ASC'),
}
await api.dispose()
writeFileSync(args.out, JSON.stringify(census, null, 2))
console.log(`${origin}: ${census.project.length} ${project} requests, ${census.labelled.length} labelled office-map-sample${census.labelled.length ? ` (${census.labelled.map((i) => i.key).join(', ')})` : ''}`)

if (args.compare) {
  const before = JSON.parse(readFileSync(args.compare, 'utf8'))
  const was = new Set(before.project.map((i) => i.key))
  const now = new Set(census.project.map((i) => i.key))
  const missing = [...was].filter((k) => !now.has(k))
  const extra = [...now].filter((k) => !was.has(k))
  const same = !missing.length && !extra.length && !census.labelled.length
  console.log(`compared with ${args.compare}: ${missing.length} missing, ${extra.length} extra, ${census.labelled.length} labelled left${missing.length ? `; missing ${missing.join(', ')}` : ''}${extra.length ? `; extra ${extra.join(', ')}` : ''}`)
  console.log(same ? 'SAME: exactly the earlier requests, none labelled office-map-sample' : 'DIFFERENT')
  process.exit(same ? 0 : 1)
}
