// Shared helpers for the judge-path scripts: flags, the owner's config, the queue page URL
// and where the saved login lives.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const appDir = resolve(here, '..')
const checkoutRoot = resolve(appDir, '..')

/**
 * The main repo, even when this runs inside a factory lane (a worktree at
 * <repo>/factory/state/lanes/<brief>). One login in <repo>/factory/state/auth.json serves every lane.
 */
export function mainRepoRoot() {
  const marker = `${sep}factory${sep}state${sep}lanes${sep}`
  const i = checkoutRoot.lastIndexOf(marker)
  return i === -1 ? checkoutRoot : checkoutRoot.slice(0, i)
}

export const DEFAULT_AUTH = resolve(mainRepoRoot(), 'factory', 'state', 'auth.json')

/** The development environment's id, as it appears in the queue page URL (from brief 01's working URL). */
const DEV_ENV_ID = 'a17abc89-b8b4-40ce-854f-047c3e4d5449'

export function parseArgs(argv, known) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) throw new Error(`unexpected argument: ${a}`)
    const [k, inline] = a.slice(2).split('=', 2)
    if (!(k in known)) throw new Error(`unknown flag --${k}. Known: ${Object.keys(known).map((x) => '--' + x).join(' ')}`)
    if (known[k] === 'bool') out[k] = true
    else out[k] = inline ?? argv[++i]
  }
  return out
}

function readConfig() {
  const file = resolve(mainRepoRoot(), 'factory', 'config.local.json')
  if (!existsSync(file)) throw new Error(`missing ${file} (needs devSite and demoSite)`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function appId() {
  const m = readFileSync(resolve(appDir, 'manifest.yml'), 'utf8').match(/ari:cloud:ecosystem::app\/([0-9a-f-]+)/)
  if (!m) throw new Error('no app id in manifest.yml')
  return m[1]
}

/** Office Map's queue page on the chosen site. --url wins over everything. */
export function queuePageUrl({ site = 'dev', project = 'FAC', url } = {}) {
  if (url) return url
  if (site !== 'dev' && site !== 'demo') throw new Error(`--site must be dev or demo, got ${site}`)
  const host = readConfig()[site === 'dev' ? 'devSite' : 'demoSite']
  if (!host) throw new Error(`config.local.json has no ${site}Site`)
  return `https://${host}/jira/servicedesk/projects/${project}/queues/apps/${appId()}/${DEV_ENV_ID}`
}

export const LOCATION_PROP = 'officeMap.location'

/**
 * Read, put back or remove a request's officeMap.location issue property over the REST API, with the
 * saved login. `api` is a playwright APIRequestContext on the site's origin.
 * readLocation gives { present: false } when the request has no spot, or { present: true, value }.
 */
export async function readLocation(api, key) {
  const res = await api.get(`/rest/api/3/issue/${key}/properties/${LOCATION_PROP}`)
  if (res.status() === 404) return { present: false }
  if (!res.ok()) throw new Error(`GET ${key} ${LOCATION_PROP} -> HTTP ${res.status()}`)
  return { present: true, value: (await res.json()).value }
}

/** Put `saved` (from readLocation) back exactly: the old value, or no property at all. */
export async function restoreLocation(api, key, saved) {
  const path = `/rest/api/3/issue/${key}/properties/${LOCATION_PROP}`
  const headers = { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' }
  const res = saved.present
    ? await api.put(path, { headers, data: saved.value })
    : await api.delete(path, { headers })
  if (!res.ok() && !(res.status() === 404 && !saved.present)) throw new Error(`restore ${key} ${LOCATION_PROP} -> HTTP ${res.status()}`)
  const now = await readLocation(api, key)
  if (now.present !== saved.present || JSON.stringify(now.value) !== JSON.stringify(saved.value)) {
    throw new Error(`restore ${key}: property reads ${JSON.stringify(now)} after restoring ${JSON.stringify(saved)}`)
  }
  return saved.present ? `restored ${key} ${LOCATION_PROP} to ${JSON.stringify(saved.value)}` : `removed ${key} ${LOCATION_PROP} (it had none)`
}

/**
 * What must never be in a Devpost image (brief 40): an email address, an Atlassian site name, or the sites in
 * config.local.json. Returns a description of the first hit (never the hit itself), or null.
 */
export function privateText(text) {
  const at = text.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i)
  if (at) {
    // where it is, with the address itself masked, so the next person can find what put it there
    const i = at.index
    const near = (text.slice(Math.max(0, i - 40), i) + '<email>' + text.slice(i + at[0].length, i + at[0].length + 40)).replace(/\s+/g, ' ')
    return `an email address ("…${near}…")`
  }
  if (/[a-z0-9-]+\.(atlassian\.net|jira\.com)/i.test(text)) return 'an Atlassian site name'
  let cfg = {}
  try { cfg = readConfig() } catch {}
  for (const k of ['devSite', 'demoSite']) {
    const host = cfg[k]
    if (host && text.toLowerCase().includes(String(host).toLowerCase().split('.')[0])) return `the ${k}`
  }
  return null
}
