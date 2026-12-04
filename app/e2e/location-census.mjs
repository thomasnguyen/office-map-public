// Read-only list of every request in a project that has an officeMap.location issue property, with its
// value: JQL officeMapRoom IS NOT EMPTY, then the property itself per request (so a property the JQL
// index hasn't caught up with is still read for the keys it returns). Uses the owner's saved login, GET only.
// Run it before and after a judge-path run: --compare exits 0 only if every key and value is the same.
//
//   node app/e2e/location-census.mjs --out <file.json> [--site dev|demo] [--project FAC] [--auth <file>] [--compare <earlier.json>]
import { request } from 'playwright'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs, queuePageUrl, DEFAULT_AUTH, readLocation } from './lib.mjs'

const args = parseArgs(process.argv.slice(2), { out: 'str', site: 'str', project: 'str', auth: 'str', compare: 'str' })
if (!args.out) { console.error('usage: location-census.mjs --out <file.json> [--site demo] [--compare <earlier.json>]'); process.exit(2) }
const authFile = args.auth ?? DEFAULT_AUTH
if (!existsSync(authFile)) { console.error(`no saved login at ${authFile}`); process.exit(2) }
const project = args.project ?? 'FAC'
const origin = new URL(queuePageUrl({ site: args.site ?? 'dev', project })).origin
const api = await request.newContext({ baseURL: origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json' } })

const issues = []
let token
do {
  const q = new URLSearchParams({ jql: `project = "${project}" AND officeMapRoom IS NOT EMPTY ORDER BY key ASC`, fields: 'summary,labels,status', maxResults: '100', ...(token ? { nextPageToken: token } : {}) })
  const res = await api.get(`/rest/api/3/search/jql?${q}`)
  if (!res.ok()) throw new Error(`JQL -> HTTP ${res.status()}`)
  const body = await res.json()
  issues.push(...body.issues)
  token = body.isLast === false ? body.nextPageToken : undefined
} while (token)

const locations = {}
for (const i of issues) {
  const loc = await readLocation(api, i.key)
  locations[i.key] = {
    summary: i.fields.summary, status: i.fields.status?.name,
    sample: (i.fields.labels ?? []).includes('office-map-sample') || i.fields.summary.startsWith('Sample:'),
    location: loc.present ? loc.value : null,
  }
}
await api.dispose()
const census = { site: origin, project, at: new Date().toISOString(), count: issues.length, locations }
writeFileSync(args.out, JSON.stringify(census, null, 2))
console.log(`${origin}: ${issues.length} ${project} requests with ${'officeMap.location'}`)
for (const [k, v] of Object.entries(locations)) console.log(`  ${k}\t${v.sample ? 'sample' : 'real'}\t${v.status}\t${JSON.stringify(v.location)}`)

if (args.compare) {
  const before = JSON.parse(readFileSync(args.compare, 'utf8')).locations
  const keys = [...new Set([...Object.keys(before), ...Object.keys(locations)])].sort()
  const diff = keys.filter((k) => JSON.stringify(before[k]?.location ?? null) !== JSON.stringify(locations[k]?.location ?? null))
  for (const k of diff) console.log(`  changed ${k}: ${JSON.stringify(before[k]?.location ?? null)} -> ${JSON.stringify(locations[k]?.location ?? null)}`)
  console.log(diff.length ? `DIFFERENT: ${diff.length} requests changed` : `SAME: ${keys.length} officeMap.location values identical to ${args.compare}`)
  process.exit(diff.length ? 1 : 0)
}
