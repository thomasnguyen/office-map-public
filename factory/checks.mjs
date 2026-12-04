// Gate 0: the scripted checks. Plain commands from factory/checks.json, run in a lane; no model, no credits.
// A check whose `when` file doesn't exist yet is skipped (the Forge app arrives in Night 0).
//   node factory/checks.mjs [laneDir] [outDir]   → prints JSON { pass, results:[{name, ok, skipped, tail}] }
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { FACTORY, readJson, run } from './lib.mjs'

export async function runChecks(lane, outDir) {
  mkdirSync(outDir, { recursive: true })
  const checks = readJson(join(FACTORY, 'checks.json'), { checks: [] }).checks
  const results = []
  for (const c of checks) {
    if (c.when && !existsSync(join(lane, c.when))) {
      results.push({ name: c.name, ok: true, skipped: true, tail: `skipped: ${c.when} not there yet` })
      continue
    }
    // Forge needs Node 24; a login shell resets PATH, so put it first inside the command.
    // `retries` re-runs a check that died on a network blip (e.g. forge deploy "fetch failed").
    let r
    for (let attempt = 0; attempt <= (c.retries ?? 0); attempt++) {
      r = await run('/bin/zsh', ['-lc', `export PATH=/opt/homebrew/opt/node@24/bin:$PATH; ${c.run}`], {
        cwd: join(lane, c.cwd ?? '.'),
        timeoutMs: (c.timeoutMin ?? 15) * 60e3,
        env: { FACTORY_SHOTS: outDir, CI: '1' },
      })
      if (r.code === 0 || !/fetch failed|ECONNRESET|ETIMEDOUT|socket hang up/i.test(`${r.out}\n${r.err}`)) break
    }
    const tail = `${r.out}\n${r.err}`.trim().split('\n').slice(-25).join('\n')
    results.push({ name: c.name, ok: r.code === 0, skipped: false, blocking: c.blocking !== false, tail })
  }
  const pass = results.every((r) => r.ok || r.skipped || r.blocking === false)
  writeFileSync(join(outDir, 'checks.json'), JSON.stringify({ pass, results }, null, 2))
  return { pass, results }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lane = resolve(process.argv[2] ?? '.')
  const out = resolve(process.argv[3] ?? join(FACTORY, 'state', 'checks-manual'))
  console.log(JSON.stringify(await runChecks(lane, out), null, 2))
}
