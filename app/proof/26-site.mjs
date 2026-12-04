// Brief 26: the help center panel, the Confluence guide and the room builder on the demo site, the same
// shots before and after the clean-up. Take the environment lock first (factory/envlock.mjs).
//   node app/proof/26-site.mjs <round>        → app/proof/26-<round>-site/*.png and run.log
// It loads the sample office (so the duplicate box and a room note have something to show), saves one room
// note from a sample request, and removes both again before it ends. The builder saves nothing: the traced
// draft is left by Cancel. If the chain stops after the load, the sample requests are removed by a second run.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const round = process.argv[2]
if (!round) {
  console.error('usage: 26-site.mjs <round>')
  process.exit(2)
}
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, `26-${round}-site`)
mkdirSync(out, { recursive: true })
const drive = resolve(here, '../e2e/drive.mjs')
const s = (name) => `shot:${resolve(out, name)}`

const chain = [
  'queue', 'sample:load', 'note:make',
  'portal', 'top', s('portal-1-empty.png'),
  'room:l1-harbour', 'kind:hvac', 'top', 'wait:1200', s('portal-2-room-note.png'),
  'room:l1-kitchen', 'kind:plumbing', 'top', 'wait:1200', s('portal-3-duplicate.png'),
  'guide', s('guide-1.png'),
  'queue', 'office:open', 'wait:1500', s('builder-1-open.png'),
  'office:upload:mill-street.png@30', 'wait:2000', s('builder-2-traced.png'),
  'office:fix', 'wait:1500', s('builder-3-room-picked.png'),
  'office:cancel',
  'queue', 'note:remove', 'sample:remove',
]

function run(actions) {
  const r = spawnSync(process.execPath, [drive, '--site', 'demo', '--gpu', ...actions], { encoding: 'utf8', timeout: 9 * 60e3 })
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`
  process.stdout.write(text)
  return { ok: r.status === 0, text }
}

// after a deploy the site needs about two minutes to serve the new build: --settle <seconds> waits first
const settle = process.argv.includes('--settle') ? Number(process.argv[process.argv.indexOf('--settle') + 1]) : 0
if (settle) await new Promise((r) => setTimeout(r, settle * 1000))

let log = `$ drive.mjs --site demo --gpu ${chain.join(' ')}\n`
const first = run(chain)
log += first.text
if (!first.ok && /WROTE sample:load/.test(first.text) && !/WROTE sample:remove/.test(first.text)) {
  log += '\n$ the chain stopped after the load: removing the sample requests this run made\n'
  const undo = run(['queue', 'sample:remove'])
  log += undo.text
}
writeFileSync(resolve(out, 'run.log'), log)
process.exit(first.ok ? 0 : 1)
