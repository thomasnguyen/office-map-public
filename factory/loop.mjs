#!/usr/bin/env node
// The coordinator's one command for the queue. Workers build; this keeps state, lanes, checks and merges honest.
//   node factory/loop.mjs next                      → pauses, next brief (promotes queued rows in order), counts
//   node factory/loop.mjs lane <id>                 → create (or reuse) the brief's worktree; prints its path
//   node factory/loop.mjs set <id> <status>         → ready | doing | blocked | done | skipped (commits the roadmap)
//   node factory/loop.mjs checks <id>               → scripted gate in the lane; writes a run folder; prints the summary
//   node factory/loop.mjs merge <id> "<title>"      → commit the lane, merge to main, push, remove the lane
//   node factory/loop.mjs note <id> "<text>"        → append a "Coordinator note" to the brief
//   node factory/loop.mjs pause <claude|codex> [hours] → after a usage-limit error
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runChecks } from './checks.mjs'
import { REPO, STATE, briefPath, log, pause, pausedUntil, readRoadmap, run, setStatus } from './lib.mjs'

const [cmd, id, ...rest] = process.argv.slice(2)
const laneOf = (i) => join(STATE, 'lanes', i)
const runsOf = (i) => (existsSync(join(STATE, 'runs')) ? readdirSync(join(STATE, 'runs')).filter((d) => d.endsWith(`-${i}`)).sort() : [])

async function commitFactory(msg) {
  await run('git', ['add', 'factory/roadmap.md', 'factory/briefs'])
  await run('git', ['commit', '-q', '-m', `factory: ${msg}`])
  await run('git', ['push', '-q'])
}

if (cmd === 'next') {
  let rows = readRoadmap()
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].status !== 'queued') continue
    if (rows.slice(0, i).every((r) => ['done', 'skipped', 'human'].includes(r.status))) {
      setStatus(rows[i].id, 'ready')
      await commitFactory(`${rows[i].id} ready`)
    }
    break
  }
  rows = readRoadmap()
  const counts = rows.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {})
  const doing = rows.filter((r) => ['doing', 'running'].includes(r.status))
  const next = rows.find((r) => r.status === 'ready')
  console.log(`usage: claude ${pausedUntil('claude') ? `paused until ${pausedUntil('claude')}` : 'ok'} · astra ${pausedUntil('codex') ? `paused until ${pausedUntil('codex')}` : 'ok'}`)
  console.log(`counts: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`)
  console.log(`in progress: ${doing.map((r) => r.id).join(', ') || 'none'}`)
  console.log(next ? `next: ${next.id} [${next.tags.join(' ') || 'build'}] ${next.title}\nbrief: ${briefPath(next.id)}\nruns so far: ${runsOf(next.id).length}` : 'next: none (queue empty or waiting on a human row)')
  const human = rows.filter((r) => ['human', 'gate', 'blocked'].includes(r.status)).map((r) => `${r.id} (${r.status})`)
  if (human.length) console.log(`needs a person or a decision: ${human.join(', ')}`)
} else if (cmd === 'lane') {
  const lane = laneOf(id)
  if (!existsSync(lane)) await run('git', ['worktree', 'add', '-B', `factory/${id}`, lane, 'main'])
  console.log(lane)
} else if (cmd === 'set') {
  const status = rest[0] === 'doing' ? 'running' : rest[0]
  setStatus(id, status)
  await commitFactory(`${id} ${status}`)
  log({ kind: status === 'running' ? 'start' : status, id })
  console.log(`${id} → ${status}`)
} else if (cmd === 'checks') {
  const lane = laneOf(id)
  const runDir = join(STATE, 'runs', `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${id}`)
  mkdirSync(runDir, { recursive: true })
  await run('git', ['add', '-A'], { cwd: lane })
  await run('git', ['commit', '-q', '-m', `${id}: work in progress`], { cwd: lane })
  // proof screenshots the worker saved travel with the run, so reviewers see them
  await run('/bin/zsh', ['-c', `cp ${lane}/app/proof/*.png ${runDir}/ 2>/dev/null; true`])
  // the gate deploys and drives the demo site, so it takes the shared environment lock like any lane
  const lock = await run('node', [join(REPO, 'factory', 'envlock.mjs'), 'take', `gate-${id}`, '--wait'])
  if (lock.code !== 0) { console.log(`environment busy, gate not run: ${lock.out.trim()}`); process.exit(1) }
  let r
  try { r = await runChecks(lane, runDir) } finally { await run('node', [join(REPO, 'factory', 'envlock.mjs'), 'release', `gate-${id}`]) }
  console.log(`run: ${runDir}\nchecks: ${r.pass ? 'PASS' : 'FAIL'}`)
  for (const c of r.results) console.log(`- ${c.name}: ${c.skipped ? 'skipped' : c.ok ? 'ok' : 'FAILED'}${!c.ok && !c.skipped ? `\n${c.tail}` : ''}`)
  log({ kind: 'checks', id, pass: r.pass, runDir })
} else if (cmd === 'merge') {
  const lane = laneOf(id)
  await run('git', ['add', '-A'], { cwd: lane })
  await run('git', ['commit', '-q', '-m', `${id}: ${rest[0] ?? 'done'}`], { cwd: lane })
  const m = await run('git', ['merge', '--no-ff', '-q', '-m', `merge ${id}: ${rest[0] ?? ''}`, `factory/${id}`], { cwd: REPO })
  if (m.code !== 0) {
    await run('git', ['merge', '--abort'])
    console.log(`merge conflict: ${m.err.slice(0, 400)}`)
    process.exit(1)
  }
  setStatus(id, 'done')
  await commitFactory(`${id} done`)
  await run('git', ['worktree', 'remove', '--force', lane])
  log({ kind: 'merged', id, title: rest[0] ?? '', runDir: join(STATE, 'runs', runsOf(id).at(-1) ?? '') })
  console.log(`${id} merged and pushed`)
} else if (cmd === 'pause') {
  // `pause claude` after a usage-limit error: workers on that provider wait 5 hours (or the given hours)
  const hours = Number(rest[0] ?? 5)
  const until = pause(id, `manual pause ${hours}h|${Math.round(Date.now() / 1000 + hours * 3600)}`)
  console.log(`${id} paused until ${until}`)
} else if (cmd === 'note') {
  appendFileSync(briefPath(id), `\n\n### Coordinator note (${new Date().toISOString().slice(0, 16)})\n${rest.join(' ')}\n`)
  await commitFactory(`${id} note`)
  console.log('noted')
} else if (cmd === 'sync') {
  // bring main into a lane (after another lane merged); commits the lane's work first
  const lane = laneOf(id)
  await run('git', ['add', '-A'], { cwd: lane })
  await run('git', ['commit', '-q', '-m', `${id}: work in progress`], { cwd: lane })
  const m = await run('git', ['merge', '-q', '--no-edit', 'main'], { cwd: lane })
  if (m.code !== 0) {
    const files = (await run('git', ['diff', '--name-only', '--diff-filter=U'], { cwd: lane })).out.trim()
    await run('git', ['merge', '--abort'], { cwd: lane })
    console.log(`conflict, merge aborted; files:\n${files}`)
    process.exit(1)
  }
  console.log(`${id} synced with main`)
} else if (cmd === 'prompt') {
  // print a filled worker or reviewer prompt: loop.mjs prompt worker <id> [--context "..."] | prompt review <id>
  const kind = id
  const bid = rest[0]
  const ctxAt = rest.indexOf('--context')
  const extra = ctxAt >= 0 ? rest.slice(ctxAt + 1).join(' ') : ''
  const lane = laneOf(bid)
  const brief = readFileSync(briefPath(bid), 'utf8').split(/\n### (?:Review round|Coordinator note|Lead's note)/)[0].trim()
  const common = readFileSync(join(REPO, 'factory', 'playbooks', 'worker-context.md'), 'utf8').trim()
  if (kind === 'worker') {
    console.log(`You are the Builder worker for brief ${bid} of the Office Map factory. Work only inside this git worktree: ${lane}.
First read ${REPO}/factory/FACTORY.md (rules, honesty, voice). Then do this brief:

${brief}

${common.replaceAll('<id>', bid.slice(0, 2)).replaceAll('<lane>', lane)}
${extra ? `\nFor this brief:\n${extra}\n` : ''}
Reply with a report of at most 120 words: what changed, the proof files, what a human must still do.`)
  } else if (kind === 'review') {
    const runDir = join(STATE, 'runs', runsOf(bid).at(-1) ?? '')
    console.log(`You are the reviewer for brief ${bid} in the Office Map factory (a hackathon entry: the owner wants speed and a good-looking app that works). Judge only the evidence. Don't edit any file.

Brief and any notes: ${briefPath(bid)}
Work: ${lane} (\`git -C ${lane} diff main...HEAD\`)
Checks: ${runDir}/checks.json
Proof: ${lane}/app/proof/${bid.slice(0, 2)}-REPORT.md and the ${bid.slice(0, 2)}-* files beside it.
Rules: ${REPO}/factory/FACTORY.md
${extra ? `\n${extra}\n` : ''}
The hackathon bar. FAIL only for:
- a Done-when line not shown working on the real site (the demo site stands in for the dev site);
- something visibly broken or ugly in the shots;
- an honesty-rule break;
- real data or privacy harm to a site's users.
Everything else goes in notes. You may run \`npm test\` in app/. Don't run judge-path, don't log in, don't read factory/state/auth.json. Keep the reply short.

End your reply with exactly one line of JSON and nothing after it:
{"verdict":"PASS"|"FAIL","failing":["<item>: <why>"],"fix":"<what the worker should do next>"}`)
  } else console.log('usage: loop.mjs prompt worker|review <id> [--context "..."]')
} else {
  console.log('usage: loop.mjs next | lane <id> | set <id> <status> | checks <id> | sync <id> | prompt worker|review <id> [--context "..."] | merge <id> "<title>" | note <id> "<text>"')
}
