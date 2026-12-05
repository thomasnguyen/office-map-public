// Brief 38: move ONE space to Jira's trash, the extra one a create run made on the owner's test site. It stays
// recoverable from Jira's trash (enableUndo). Refuses unless the space is plainly one Office Map created and is
// empty: the key isn't one of the kept spaces, its description is the one src/home.js writes, it's a service
// space, and it has no requests. Uses the owner's saved login in a browser session; prints nothing from it.
//   node proof/38-trash-space.mjs <a queue page URL on the site> <KEY>
import { chromium } from 'playwright'
import { DEFAULT_AUTH } from '../e2e/lib.mjs'

const [url, key] = process.argv.slice(2)
const KEEP = ['WOR', 'FAC']
if (!url || !/^FAC[S0-9]$/.test(key ?? '') || KEEP.includes(key)) {
  console.error(`refused: ${key ?? '(no key)'} is not a space this script may trash (never ${KEEP.join(' or ')})`)
  process.exit(2)
}
if (/one-atlas-mxlo/.test(url)) { console.error('refused: not on the demo site'); process.exit(2) }
const browser = await chromium.launch()
const context = await browser.newContext({ storageState: DEFAULT_AUTH })
const page = await context.newPage()
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90_000 })
await page.waitForTimeout(6000) // the site's own sign-in settles
const api = (p, init = {}) => context.request.fetch(new URL(p, url).href, { ...init, headers: { Accept: 'application/json', 'X-Atlassian-Token': 'no-check', ...(init.headers ?? {}) } })
let code = 0
try {
  const res = await api(`/rest/api/3/project/${key}`)
  if (!res.ok()) throw new Error(`reading ${key} failed (HTTP ${res.status()})`)
  const p = await res.json()
  console.log(`found ${p.key} "${p.name}" (${p.projectTypeKey}), description: "${p.description}"`)
  if (p.key !== key) throw new Error('Jira returned a different space')
  if (p.projectTypeKey !== 'service_desk') throw new Error('not a service space')
  if (p.description !== "Created by Office Map from Atlassian's Facilities template.") throw new Error("its description isn't the one Office Map writes: not trashing it")
  const q = await api(`/rest/api/3/search/jql?jql=${encodeURIComponent(`project = "${key}"`)}&maxResults=1&fields=summary`)
  if (!q.ok()) throw new Error(`counting ${key}'s requests failed (HTTP ${q.status()})`)
  const n = ((await q.json()).issues ?? []).length
  if (n) throw new Error(`${key} has requests in it: not trashing it`)
  console.log(`${key} has no requests`)
  const del = await api(`/rest/api/3/project/${key}?enableUndo=true`, { method: 'DELETE' })
  if (!del.ok()) throw new Error(`Jira refused to trash ${key} (HTTP ${del.status()}): ${(await del.text()).slice(0, 200)}`)
  console.log(`WROTE moved ${key} "${p.name}" to Jira's trash (HTTP ${del.status()}); restore it from Jira settings › Spaces › Trash`)
  const trash = await api('/rest/api/3/project/search?status=deleted&maxResults=50')
  const hit = trash.ok() ? ((await trash.json()).values ?? []).find((v) => v.key === key) : null
  console.log(hit ? `in the trash: ${hit.key} "${hit.name}", kept until ${hit.retentionTillDate ?? '(no date given)'}` : `couldn't read the trash list (HTTP ${trash.status()})`)
  const left = await api('/rest/api/3/project/search?maxResults=50')
  if (left.ok()) console.log(`spaces left: ${((await left.json()).values ?? []).map((v) => `${v.name} (${v.key})`).join(', ')}`)
} catch (e) {
  console.error(`FAIL ${e.message}`)
  code = 1
}
await browser.close()
process.exit(code)
