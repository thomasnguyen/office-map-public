#!/usr/bin/env node
// One lane at a time on the shared Forge development environment and the demo site.
// Take the lock before `forge deploy -e development` and the real-site run; release it right after.
//   node factory/envlock.mjs take <lane-id> [--wait]   → exit 0 when held (waits up to 20 min with --wait), 1 if busy
//   node factory/envlock.mjs release <lane-id>
//   node factory/envlock.mjs status
// A lock older than 15 minutes counts as abandoned and can be taken.
import { existsSync, readFileSync, writeFileSync, unlinkSync, openSync, closeSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const LOCK = join(dirname(fileURLToPath(import.meta.url)), 'state', 'dev-env.lock')
const STALE_MS = 15 * 60e3
const [cmd, id, flag] = process.argv.slice(2)
const read = () => { try { return JSON.parse(readFileSync(LOCK, 'utf8')) } catch { return null } }
const age = (l) => Date.now() - Date.parse(l.at)

function tryTake() {
  const cur = read()
  if (cur && cur.id !== id && age(cur) < STALE_MS) return cur
  if (cur && (cur.id === id || age(cur) >= STALE_MS)) unlinkSync(LOCK)
  try {
    const fd = openSync(LOCK, 'wx') // atomic: fails if another lane created it first
    writeFileSync(fd, JSON.stringify({ id, at: new Date().toISOString() }))
    closeSync(fd)
    return null
  } catch { return read() ?? { id: '?', at: new Date().toISOString() } }
}

if (cmd === 'take' && id) {
  const deadline = Date.now() + (flag === '--wait' ? 20 * 60e3 : 0)
  for (;;) {
    const holder = tryTake()
    if (!holder) { console.log(`${id} holds the development environment`); process.exit(0) }
    if (Date.now() >= deadline) { console.log(`busy: ${holder.id} since ${holder.at}`); process.exit(1) }
    await new Promise((r) => setTimeout(r, 15e3))
  }
} else if (cmd === 'release' && id) {
  const cur = read()
  if (cur?.id === id) { unlinkSync(LOCK); console.log(`${id} released`) } else console.log(`not held by ${id}${cur ? ` (held by ${cur.id})` : ''}`)
} else if (cmd === 'status') {
  const cur = read()
  console.log(cur ? `held by ${cur.id} since ${cur.at}${age(cur) >= STALE_MS ? ' (stale)' : ''}` : 'free')
} else {
  console.log('usage: envlock.mjs take <lane> [--wait] | release <lane> | status')
}
