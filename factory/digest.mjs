// The digest email, three times a day: what merged, what failed and why, pauses, what's next, and the latest
// screenshots attached. The script writes every word; Haiku only sends it through the owner's Gmail connector.
// The 8 am digest also tags the night on main so any night can be rolled back.
//   node factory/digest.mjs [--dry] [--shots a.png,b.png] [--note "text"]
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MODELS, STATE, claude, config, log, pausedUntil, readJson, readRoadmap, run } from './lib.mjs'

const argv = process.argv.slice(2)
const dry = argv.includes('--dry')
const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null)
const to = config().email
if (!to) throw new Error('set "email" in factory/config.local.json')

const LAST = join(STATE, 'last-digest.json')
const since = readJson(LAST, { at: new Date(Date.now() - 12 * 3600e3).toISOString() }).at
const events = existsSync(join(STATE, 'log.jsonl'))
  ? readFileSync(join(STATE, 'log.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((e) => e.at > since)
  : []

// nothing happened and nothing is waiting on the owner: no email (use --force to send anyway)
const quiet = !events.some((e) => !['idle', 'digest-sent', 'digest-failed'].includes(e.kind))
if (quiet && !argv.includes('--force') && !opt('shots')) {
  console.log('nothing new since the last digest; not sending')
  process.exit(0)
}

const merged = events.filter((e) => e.kind === 'merged')
const failed = events.filter((e) => e.kind === 'retry' || e.kind === 'blocked' || e.kind === 'merge-conflict')
const pauses = ['claude', 'codex'].map((p) => pausedUntil(p) && `${p === 'claude' ? 'Claude' : 'Astra'} paused until ${new Date(pausedUntil(p)).toLocaleString()}`).filter(Boolean)
const rows = readRoadmap()
const next = rows.filter((r) => r.status === 'ready').slice(0, 3)
const blocked = rows.filter((r) => r.status === 'blocked')

// ---- the newest screenshots: from --shots, else the latest runs that have images
let shots = (opt('shots') ?? '').split(',').filter(Boolean)
if (!shots.length && existsSync(join(STATE, 'runs'))) {
  for (const d of readdirSync(join(STATE, 'runs')).sort().reverse()) {
    const dir = join(STATE, 'runs', d)
    for (const f of readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort()) if (shots.length < 3) shots.push(join(dir, f))
    if (shots.length >= 3) break
  }
}
shots = shots.filter((s) => existsSync(s) && statSync(s).size < 7e6).slice(0, 3)
// the Gmail connector only attaches files inside the run's own folder, so copy them in first
mkdirSync(join(STATE, 'digest'), { recursive: true })
shots = shots.map((s, i) => {
  const dest = join(STATE, 'digest', `${i + 1}-${s.split('/').pop()}`)
  copyFileSync(s, dest)
  return dest
})

// ---- tag the night at the morning digest
const hour = new Date().getHours()
let tag = null
if (hour >= 6 && hour < 11 && merged.length && !dry) {
  tag = `night-${new Date().toISOString().slice(0, 10)}`
  await run('git', ['tag', '-f', tag, 'main'])
  if (config().push !== false) await run('git', ['push', '-q', '-f', 'origin', tag])
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
const li = (items) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '<p>None.</p>')
const when = new Date().toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
const subject = `Office Map factory · ${when} · ${merged.length} merged, ${failed.length} need another go`
const html = [
  opt('note') ? `<p>${esc(opt('note'))}</p>` : '',
  `<h3>Merged</h3>${li(merged.map((e) => `<b>${esc(e.id)}</b> ${esc(e.title ?? '')}`))}`,
  `<h3>Didn't pass yet</h3>${li(failed.map((e) => `<b>${esc(e.id)}</b> ${e.kind === 'blocked' ? 'blocked after two tries, needs you' : e.kind === 'merge-conflict' ? 'merge conflict' : 'sent back with the reviewers’ notes'}`))}`,
  blocked.length ? `<h3>Blocked, needs you</h3>${li(blocked.map((r) => `<b>${esc(r.id)}</b> ${esc(r.title)}`))}` : '',
  pauses.length ? `<h3>Paused</h3>${li(pauses.map(esc))}` : '',
  `<h3>Next up</h3>${li(next.map((r) => `<b>${esc(r.id)}</b> ${esc(r.title)}`))}`,
  tag ? `<p>Tonight's work is tagged <code>${tag}</code> on main.</p>` : '',
  shots.length ? `<p>Latest screenshots attached.</p>` : '',
].join('\n')

const attachments = shots.map((s) => {
  const sha = createHash('sha256').update(readFileSync(s)).digest('hex')
  return { content: `sha256:${sha}:${s}`, filename: s.split('/').pop(), mimeType: s.endsWith('.png') ? 'image/png' : 'image/jpeg' }
})
const payload = { to: [to], subject, htmlBody: html, attachments }
if (dry) {
  console.log(JSON.stringify(payload, null, 2))
  process.exit(0)
}

const sent = await claude(
  MODELS.scout,
  `Send exactly this email with the mcp__claude_ai_Gmail__send_message tool, once, with these arguments unchanged (the attachment contents are file references the app fills in). Then reply SENT, or FAILED and the error.\n\n${JSON.stringify(payload)}`,
  { tools: ['mcp__claude_ai_Gmail__send_message'], timeoutMs: 5 * 60e3 },
)
const ok = sent.ok && /SENT/.test(sent.text)
log({ kind: ok ? 'digest-sent' : 'digest-failed', merged: merged.length, failed: failed.length, shots: shots.length, why: ok ? undefined : sent.text.slice(0, 300) })
if (ok) writeFileSync(LAST, JSON.stringify({ at: new Date().toISOString() }))
console.log(ok ? 'sent' : `not sent: ${sent.text.slice(0, 300)}`)
