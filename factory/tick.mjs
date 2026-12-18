// One factory tick: take the first `ready` brief, build it in its own worktree, run the checks, have two model
// families review it, merge on a pass. launchd runs this every hour; overlapping runs are refused by a lock.
//   node factory/tick.mjs [--dry]
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { runChecks } from './checks.mjs'
import { FACTORY, MODELS, REPO, STATE, briefPath, claude, codex, config, log, pausedUntil, readRoadmap, run, setStatus } from './lib.mjs'
import { review } from './review.mjs'

const dry = process.argv.includes('--dry')
const LOCK = join(STATE, 'tick.lock')

// the Paseo coordinator runs the queue now; this headless tick only runs if re-enabled
if (existsSync(join(STATE, 'tick-disabled'))) process.exit(0)

// ---- one tick at a time; a lock older than 3 hours is a crashed run
if (existsSync(LOCK) && Date.now() - statSync(LOCK).mtimeMs < 3 * 3600e3) process.exit(0)
writeFileSync(LOCK, String(process.pid))
process.on('exit', () => rmSync(LOCK, { force: true }))

/** folders builders may read for reference: the prototype, the fact-check, the earlier entries' writing */
const READ_ONLY_REFS = [
  join(REPO, '../office-map-poc'),
  join(REPO, '../research_notes'),
  join(REPO, '../../hauntplan-kiro'),
  join(REPO, '../../ourspaces-app'),
]
const BUILDER_TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(npm:*)', 'Bash(npx:*)', 'Bash(node:*)', 'Bash(git:*)', 'Bash(forge:*)', 'Bash(ls:*)', 'Bash(mkdir:*)', 'Bash(cp:*)', 'Bash(mv:*)', 'Bash(cat:*)']

/** which model builds a brief: tags decide; when Claude is out of usage, Astra builds what it can */
function builderFor(tags) {
  if (pausedUntil('claude')) return tags.includes('needs-claude') ? null : 'astra'
  if (tags.includes('ui')) return 'design'
  if (tags.includes('docs') || tags.includes('hard')) return 'lead'
  return 'builder'
}

// the queue moves in order: a `queued` row becomes ready once every row above it is done (or skipped)
let rows = readRoadmap()
for (let i = 0; i < rows.length; i++) {
  if (rows[i].status !== 'queued') continue
  if (rows.slice(0, i).every((r) => ['done', 'skipped', 'human'].includes(r.status))) setStatus(rows[i].id, 'ready')
  break
}
rows = readRoadmap()
const row = rows.find((r) => r.status === 'ready')
if (!row) {
  log({ kind: 'idle', why: 'no ready brief' })
  process.exit(0)
}
const who = builderFor(row.tags)
if (!who) {
  log({ kind: 'waiting', id: row.id, why: `claude paused until ${pausedUntil('claude')} and the brief needs Claude` })
  process.exit(0)
}
if (dry) {
  console.log(`would build ${row.id} (${row.title}) with ${who === 'astra' ? MODELS.astra : MODELS[who]}`)
  process.exit(0)
}

/** the roadmap and briefs live on main; commit their status changes so merges stay clean */
async function commitFactory(msg) {
  await run('git', ['add', 'factory/roadmap.md', 'factory/briefs'])
  await run('git', ['commit', '-q', '-m', `factory: ${msg}`])
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const branch = `factory/${row.id}`
const lane = join(STATE, 'lanes', row.id)
const runDir = join(STATE, 'runs', `${stamp}-${row.id}`)
mkdirSync(runDir, { recursive: true })
setStatus(row.id, 'running')
await commitFactory(`${row.id} running`)
log({ kind: 'start', id: row.id, builder: who })

// ---- a fresh worktree from main (or the existing lane on a retry)
if (!existsSync(lane)) {
  await run('git', ['worktree', 'add', '-B', branch, lane, 'main'])
}
const brief = readFileSync(briefPath(row.id), 'utf8')
const rules = readFileSync(join(FACTORY, 'FACTORY.md'), 'utf8')
const prompt = `${rules}\n\n---\n\nYou are the ${who === 'design' ? 'design builder (read the eye-candy skill named in FACTORY.md first)' : 'builder'} for this brief. Work only inside this worktree: ${lane}\n\n${brief}\n\nWhen done: make sure the brief's "Done when" lines are true, commit everything on this branch with a plain one-line message, and end with a report of at most 10 lines: what you changed, what you could not do, anything a human must do.`

const built = who === 'astra' ? await codex(prompt, { cwd: lane, sandbox: 'workspace-write', timeoutMs: 90 * 60e3 }) : await claude(MODELS[who], prompt, { cwd: lane, tools: BUILDER_TOOLS, timeoutMs: 90 * 60e3, addDirs: READ_ONLY_REFS })
writeFileSync(join(runDir, 'builder.txt'), built.text)
if (built.limited) {
  setStatus(row.id, 'ready')
  await commitFactory(`${row.id} back to ready (usage limit)`)
  log({ kind: 'limited', id: row.id, builder: who })
  process.exit(0)
}
await run('git', ['add', '-A'], { cwd: lane })
await run('git', ['commit', '-q', '-m', `${row.id}: ${row.title}`], { cwd: lane })

// ---- gate 0: scripts. gate 1: two model families.
const checks = await runChecks(lane, runDir)
const verdict = await review(briefPath(row.id), lane, runDir)
const passed = checks.pass && verdict.ruling === 'PASS'
log({ kind: 'reviewed', id: row.id, checks: checks.pass, ruling: verdict.ruling, votes: verdict.votes.map((v) => `${v.who}:${v.verdict}`), missing: verdict.missing, runDir })

if (passed) {
  await commitFactory(`${row.id} reviewed`)
  const m = await run('git', ['merge', '--no-ff', '-q', '-m', `merge ${row.id}: ${row.title}`, branch])
  if (m.code === 0) {
    setStatus(row.id, 'done')
    await commitFactory(`${row.id} done`)
    if (config().push !== false) {
      await run('git', ['push', '-q', 'origin', 'main'])
    }
    await run('git', ['worktree', 'remove', '--force', lane])
    log({ kind: 'merged', id: row.id, title: row.title, runDir })
  } else {
    await run('git', ['merge', '--abort'])
    setStatus(row.id, 'blocked')
    await commitFactory(`${row.id} blocked (merge conflict)`)
    log({ kind: 'merge-conflict', id: row.id, err: m.err.slice(0, 500) })
  }
} else {
  // feed the reviewers' words back into the brief; two tries, then a human looks
  const tries = (brief.match(/^### Review round/gm) ?? []).length + 1
  const fixes = verdict.votes.map((v) => `- ${v.who}: ${v.verdict}. ${v.fix ?? ''} ${(v.regressions ?? []).join('; ')}`).join('\n')
  const failed = checks.results.filter((r) => !r.ok && !r.skipped).map((r) => `- check "${r.name}" failed:\n\n\`\`\`\n${r.tail}\n\`\`\``).join('\n')
  appendFileSync(briefPath(row.id), `\n\n### Review round ${tries} (${new Date().toISOString().slice(0, 16)})\n${fixes}\n${failed}\n`)
  setStatus(row.id, tries >= 2 ? 'blocked' : 'ready')
  await commitFactory(`${row.id} review round ${tries}`)
  log({ kind: tries >= 2 ? 'blocked' : 'retry', id: row.id, runDir })
}
