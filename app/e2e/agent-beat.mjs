// The agent beat from one command (lane 46). On the real site, with the owner's saved login:
//  1. takes the env lock (factory/envlock.mjs; waits for it), and releases it at the end, pass or fail
//  2. census: every request in the project, before
//  3. drive.mjs queue … agent:beat:<take>: opens the queue page, files "Sample: the sink upstairs is leaking again" in
//     the help center as plain text (JSM request API, no map spot, labelled office-map-sample), shoots the page every
//     second until the agent's pin lands on it, opens the request's card for the agent's note, asks the chat
//     "What's going on upstairs?" and shoots each tour stop, checks the chat's count is the map's, deletes the request
//     by key. Every picture is 1440x900 and passes snap:'s check (no email, no site name)
//  4. census again: exactly the same keys as before (the run's own request gone), else exit 1
// WRITES one Sample request and deletes it. Nothing else on the site is touched. Load the sample office first
// (drive.mjs sample:load) for the repeat problem; this script never loads or removes it.
//
//   node app/e2e/agent-beat.mjs [--site demo] [--project FAC] [--out app/proof/46-takes/run-<n>] [--lane <id>] [--headed]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from './lib.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
const args = parseArgs(process.argv.slice(2), { site: 'str', project: 'str', out: 'str', lane: 'str', headed: 'bool' })
const site = args.site ?? 'demo'
const project = args.project ?? 'FAC'
const lane = args.lane ?? 'agent-beat'

// the lock is the main checkout's (a lane's worktree sits inside it, under factory/state/lanes/)
const main = root.includes('/factory/state/lanes/') ? root.slice(0, root.indexOf('/factory/state/lanes/')) : root
const envlock = join(main, 'factory/envlock.mjs')
if (!existsSync(envlock)) { console.error(`no env lock at ${envlock}`); process.exit(2) }

const takes = resolve(root, 'app/proof/46-takes')
const out = resolve(args.out ?? join(takes, `run-${(existsSync(takes) ? readdirSync(takes).filter((d) => d.startsWith('run-')).length : 0) + 1}`))
mkdirSync(out, { recursive: true })

const node = (file, argv, opts = {}) => {
  const r = spawnSync(process.execPath, [file, ...argv], { stdio: 'inherit', cwd: root, ...opts })
  return r.status ?? 1
}
const census = (file) => {
  const status = node(join(here, 'census.mjs'), ['--site', site, '--project', project, '--out', file])
  if (status !== 0) throw new Error(`census failed (${file})`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

if (node(envlock, ['take', lane, '--wait']) !== 0) { console.error('could not take the env lock'); process.exit(1) }
const t0 = Date.now()
let code = 1
const summary = { site, project, out, startedAt: new Date().toISOString() }
try {
  const before = census(join(out, 'census-before.json'))
  const drive = node(join(here, 'drive.mjs'), ['--site', site, '--project', project, '--gpu', ...(args.headed ? ['--headed'] : []), 'queue', 'wait:4000', `agent:beat:${out}`])
  const after = census(join(out, 'census-after.json'))
  const was = new Set(before.project.map((i) => i.key))
  const now = new Set(after.project.map((i) => i.key))
  const missing = [...was].filter((k) => !now.has(k))
  const extra = [...now].filter((k) => !was.has(k))
  const live = existsSync(join(out, 'live.json')) ? JSON.parse(readFileSync(join(out, 'live.json'), 'utf8')) : {}
  Object.assign(summary, {
    drive: drive === 0 ? 'pass' : 'fail',
    key: live.key ?? null,
    deleted: live.deleted ?? null,
    pinnedAfter: live.pinnedAfter ?? null,
    landedAfter: live.landedAfter ?? null,
    chatCount: live.chatCount ?? null,
    pipeCount: live.pipeCount ?? null,
    tourStops: live.tourStops ?? null,
    census: { before: was.size, after: now.size, missing, extra, same: !missing.length && !extra.length },
    shots: readdirSync(out).filter((f) => f.endsWith('.png')).sort(),
  })
  code = drive === 0 && summary.census.same ? 0 : 1
  console.log(`census: ${was.size} ${project} requests before, ${now.size} after, ${missing.length} missing, ${extra.length} extra: ${summary.census.same ? 'SAME' : 'DIFFERENT'}`)
} catch (e) {
  summary.error = String(e?.message ?? e)
  console.error(summary.error)
} finally {
  node(envlock, ['release', lane])
  summary.lockHeldS = Math.round((Date.now() - t0) / 1000)
  summary.result = code === 0 ? 'PASS' : 'FAIL'
  writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2))
  console.log(`${summary.result}: the agent beat, ${out} (lock held ${summary.lockHeldS} s)`)
}
process.exit(code)
