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
