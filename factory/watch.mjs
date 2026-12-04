// Live factory status for a terminal: the queue, pauses, the last events, and what the builder is saying now.
//   node factory/watch.mjs        (refreshes every 10 s; Ctrl+C to stop)
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { STATE, pausedUntil, readRoadmap } from './lib.mjs'

const C = { dim: '\x1b[2m', bold: '\x1b[1m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', blue: '\x1b[34m', reset: '\x1b[0m' }
const colour = { done: C.green, running: C.blue, ready: C.yellow, blocked: C.red, gate: C.red, human: C.yellow }

function frame() {
  const out = []
  out.push(`${C.bold}Office Map factory${C.reset}  ${C.dim}${new Date().toLocaleTimeString()}${C.reset}`)
  for (const p of ['claude', 'codex']) if (pausedUntil(p)) out.push(`${C.red}${p} paused until ${new Date(pausedUntil(p)).toLocaleTimeString()}${C.reset}`)
  out.push('')
  for (const r of readRoadmap()) out.push(`${colour[r.status] ?? C.dim}${r.status.padEnd(8)}${C.reset} ${r.id.padEnd(24)} ${C.dim}${r.title.slice(0, 70)}${C.reset}`)
  out.push('')
  const log = existsSync(join(STATE, 'log.jsonl')) ? readFileSync(join(STATE, 'log.jsonl'), 'utf8').trim().split('\n').slice(-8) : []
  out.push(`${C.bold}Recent${C.reset}`)
  for (const l of log) {
    try {
      const e = JSON.parse(l)
      out.push(`${C.dim}${new Date(e.at).toLocaleTimeString()}${C.reset} ${e.kind} ${e.id ?? ''} ${e.ruling ?? ''} ${(e.votes ?? []).join(' ')}`)
    } catch {
      // skip
    }
  }
  const runs = existsSync(join(STATE, 'runs')) ? readdirSync(join(STATE, 'runs')).sort() : []
  const last = runs.at(-1)
  if (last) {
    const dir = join(STATE, 'runs', last)
    out.push('', `${C.bold}Latest run${C.reset} ${last}`)
    for (const f of ['builder.txt', 'review.json']) {
      const p = join(dir, f)
      if (existsSync(p)) out.push(`${C.dim}${f} (${Math.round((Date.now() - statSync(p).mtimeMs) / 60000)} min ago)${C.reset}`, readFileSync(p, 'utf8').trim().split('\n').slice(-6).join('\n').slice(0, 900))
    }
  }
  process.stdout.write('\x1b[2J\x1b[H' + out.join('\n') + '\n')
}

frame()
setInterval(frame, 10000)
