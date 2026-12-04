// Measures the floor plan reader on the test floor plans (e2e/plan-fixtures.mjs draws them, with ground truth).
// Every provider goes through the code the app runs: shared/planTrace.js traceImage (prompt, guided JSON, one
// repair try, coercion) and traceRooms (rooms in metres on the footprint), then the builder's checkPlan.
//   node e2e/plan-trace-eval.mjs --provider mock         recorded replies (shared/planTraceRecorded.js)
//   node e2e/plan-trace-eval.mjs --provider claude [--model claude-sonnet-5-5] [--record]
//        the same prompt and picture through the `claude` CLI; --record saves the replies as the mock's
//   AI_PROXY_URL=… AI_PROXY_TOKEN=… node e2e/plan-trace-eval.mjs --provider cloudflare
//        Llama 4 Scout through the ai-proxy Worker, by src/planTrace.js's adapter (the token is never printed)
//   node e2e/plan-trace-eval.mjs --provider site --replies <dir>   re-score the site run's traced drafts
// Scores: rooms matched to the truth by overlap (IoU >= 0.3), mean IoU, names and kinds right, doors, whether
// the draft passes checkPlan, and the depth it guessed. Writes overlays and summary.md to app/proof/20-eval/<provider>/.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { mockAdapter, traceImage, traceRooms, TRACE_PROMPT, TRACE_SCHEMA, TRACE_MODEL } from '../shared/planTrace.js'
import { checkPlan } from '../shared/plan.js'
import { RECORDED } from '../shared/planTraceRecorded.js'
import { proxyFromEnv } from '../src/planTrace.js'

const here = dirname(fileURLToPath(import.meta.url))
const fixtures = resolve(here, '../test/fixtures/plans')
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : dflt
}
const provider = arg('provider', 'mock')
const model = arg('model', 'claude-sonnet-5-5')
const record = process.argv.includes('--record')
const outDir = resolve(here, `../proof/20-eval/${provider}`)
mkdirSync(outDir, { recursive: true })

/** the claude CLI as an adapter: the picture and the prompt as one user turn, the schema as structured output */
const claudeAdapter = () => ({
  complete: ({ messages }) =>
    new Promise((done) => {
      const content = messages[0].content
      const url = content.find((c) => c.type === 'image_url').image_url.url
      const [, mediaType, data] = url.match(/^data:([^;]+);base64,(.*)$/)
      const args = ['-p', '--model', model, '--tools', '', '--json-schema', JSON.stringify(TRACE_SCHEMA), '--output-format', 'stream-json', '--verbose', '--input-format', 'stream-json', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands']
      const c = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'] })
      let out = ''
      c.stdout.on('data', (d) => (out += d))
      const msg = { type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mediaType, data } }, { type: 'text', text: TRACE_PROMPT }] } }
      c.stdin.end(JSON.stringify(msg) + '\n')
      c.on('close', () => {
        const line = out.split('\n').find((l) => l.includes('"type":"result"'))
        const r = line ? JSON.parse(line) : null
        if (r?.structured_output) return done({ status: 200, text: JSON.stringify(r.structured_output) })
        done({ status: r ? 200 : 500, text: r ? String(r.result ?? '') : '', error: r ? '' : 'no result from the CLI' })
      })
    }),
})

const adapter = provider === 'mock' ? mockAdapter(RECORDED) : provider === 'claude' ? claudeAdapter() : provider === 'cloudflare' ? proxyFromEnv() : null
if (provider !== 'site' && !adapter) {
  console.error(provider === 'cloudflare' ? 'Set AI_PROXY_URL and AI_PROXY_TOKEN in the environment.' : `Unknown provider ${provider}`)
  process.exit(1)
}

const iou = (a, b) => {
  const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0))
  const iz = Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0))
  const i = ix * iz
  return i / ((a.x1 - a.x0) * (a.z1 - a.z0) + (b.x1 - b.x0) * (b.z1 - b.z0) - i)
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function score(truth, traced) {
  const pairs = []
  for (const t of truth.rooms) for (const r of traced.rooms) pairs.push({ t, r, v: iou(t, r) })
  pairs.sort((a, b) => b.v - a.v)
  const usedT = new Set()
  const usedR = new Set()
  const matches = []
  for (const p of pairs) {
    if (p.v < 0.3 || usedT.has(p.t) || usedR.has(p.r)) continue
    usedT.add(p.t)
    usedR.add(p.r)
    matches.push(p)
  }
  const mean = matches.length ? matches.reduce((s, p) => s + p.v, 0) / matches.length : 0
  return {
    truthRooms: truth.rooms.length,
    traced: traced.rooms.length,
    matched: matches.length,
    meanIoU: Math.round(mean * 100) / 100,
    names: matches.filter((p) => norm(p.t.name) === norm(p.r.name)).length,
    kinds: matches.filter((p) => p.t.kind === p.r.kind).length,
    doors: traced.openings.length,
    truthDoors: truth.openings.length,
    depth: traced.planD,
    truthDepth: truth.planD,
    missed: truth.rooms.filter((t) => !usedT.has(t)).map((t) => t.name),
    extra: traced.rooms.filter((r) => !usedR.has(r)).map((r) => r.name),
  }
}

/** the picture with the truth (green, dashed) and the traced rooms (blue) over it, in plan metres */
function overlaySvg(truth, traced, dataUrl) {
  const P = 30
  const M = 20
  const W = Math.max(truth.planW, traced.planW)
  const D = Math.max(truth.planD, traced.planD)
  const X = (x) => M + x * P
  const Z = (z) => M + z * P
  const im = traced.image
  const parts = [`<rect width="100%" height="100%" fill="#fff"/>`, `<image href="${dataUrl}" x="${X(im.x)}" y="${Z(im.z)}" width="${im.w * P}" height="${im.d * P}" preserveAspectRatio="none" opacity="0.35"/>`]
  for (const t of truth.rooms) parts.push(`<rect x="${X(t.x0)}" y="${Z(t.z0)}" width="${(t.x1 - t.x0) * P}" height="${(t.z1 - t.z0) * P}" fill="none" stroke="#1f845a" stroke-width="2" stroke-dasharray="6 4"/>`)
  for (const r of traced.rooms) {
    parts.push(`<rect x="${X(r.x0) + 1.5}" y="${Z(r.z0) + 1.5}" width="${(r.x1 - r.x0) * P - 3}" height="${(r.z1 - r.z0) * P - 3}" fill="rgb(12 102 228 / 0.10)" stroke="#0c66e4" stroke-width="2"/>`)
    parts.push(`<text x="${X((r.x0 + r.x1) / 2)}" y="${Z((r.z0 + r.z1) / 2) + 18}" text-anchor="middle" font-family="Arial" font-size="11" fill="#0c66e4">${r.name} · ${r.kind}</text>`)
  }
  for (const o of traced.openings) {
    const h = (o.width / 2) * P
    const [x1, y1, x2, y2] = o.axis === 'x' ? [X(o.x) - h, Z(o.z), X(o.x) + h, Z(o.z)] : [X(o.x), Z(o.z) - h, X(o.x), Z(o.z) + h]
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e2483d" stroke-width="5"/>`)
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W * P + M * 2}" height="${D * P + M * 2}">${parts.join('')}</svg>`, w: W * P + M * 2, h: D * P + M * 2 }
}

const ids = readdirSync(fixtures)
  .filter((f) => f.endsWith('.truth.json'))
  .map((f) => f.replace('.truth.json', ''))
const browser = await chromium.launch()
const page = await browser.newPage()
const rows = []
const recorded = {}
for (const id of ids) {
  const truth = JSON.parse(readFileSync(resolve(fixtures, `${id}.truth.json`), 'utf8'))
  const bytes = readFileSync(resolve(fixtures, truth.file))
  const dataUrl = `data:${truth.file.endsWith('.png') ? 'image/png' : 'image/jpeg'};base64,${bytes.toString('base64')}`
  const t0 = Date.now()
  let traced
  let tries = 0
  if (provider === 'site') {
    const site = JSON.parse(readFileSync(resolve(arg('replies', outDir), `${id}.traced.json`), 'utf8'))
    traced = site.traced
    tries = site.tries
  } else {
    // record every reply the adapter gives, so --record can replay them in the preview
    const seen = []
    const watching = { complete: async (a) => (seen.push(await adapter.complete(a)), seen.at(-1)) }
    const r = await traceImage(watching, { dataUrl, name: truth.file })
    recorded[truth.file] = seen.filter((x) => x.status === 200).map((x) => x.text)
    tries = r.tries
    if (!r.ok) {
      rows.push({ id, error: `${r.status}: ${r.message} (${r.detail})` })
      console.log(`${id}: ${r.status} ${r.detail}`)
      continue
    }
    traced = traceRooms(r.read, { floor: 1, planW: truth.planW, width: truth.width, height: truth.height })
    writeFileSync(resolve(outDir, `${id}.traced.json`), JSON.stringify({ tries, traced, replies: recorded[truth.file] }, null, 1))
  }
  const seconds = Math.round((Date.now() - t0) / 100) / 10
  const plan = { building: 'Eval', planW: traced.planW, planD: traced.planD, floors: [{ id: 1, name: 'Level 1' }], rooms: traced.rooms, openings: traced.openings }
  const checked = checkPlan(plan)
  const s = score(truth, traced)
  rows.push({ id, seconds, tries, check: checked.error ?? 'ok', ...s })
  const ov = overlaySvg(truth, traced, dataUrl)
  await page.setViewportSize({ width: Math.ceil(ov.w), height: Math.ceil(ov.h) })
  await page.setContent(`<html><body style="margin:0">${ov.svg}</body></html>`)
  await page.screenshot({ path: resolve(outDir, `${id}.overlay.png`) })
  console.log(`${id}: ${s.matched}/${s.truthRooms} rooms matched (${s.traced} traced), mean IoU ${s.meanIoU}, names ${s.names}, kinds ${s.kinds}, doors ${s.doors}/${s.truthDoors}, depth ${s.depth}/${s.truthDepth} m, check ${checked.error ?? 'ok'}, ${seconds}s, ${tries} tries`)
}
await browser.close()

if (record && provider !== 'mock' && provider !== 'site') {
  const src = `// The preview's stand-in for the floor plan reader: model replies recorded on the test floor plans
// (test/fixtures/plans/), keyed by file name. Outside Forge (vite dev, ?standin) the page sends its picture
// through these with shared/planTrace.js's mockAdapter, so the upload, the draft and the fixes can be tried
// without a model. It says so on screen. Written by e2e/plan-trace-eval.mjs --provider ${provider} --record
// (${provider === 'claude' ? model : TRACE_MODEL}, ${new Date().toISOString().slice(0, 10)}).
export const RECORDED = ${JSON.stringify(recorded, null, 1)}
`
  writeFileSync(resolve(here, '../shared/planTraceRecorded.js'), src)
  console.log('recorded the replies in shared/planTraceRecorded.js')
}

const head = '| Plan | Rooms matched | Traced | Mean IoU | Names right | Kinds right | Doors (truth) | Depth m (truth) | checkPlan | Seconds | Tries |\n|---|---|---|---|---|---|---|---|---|---|---|'
const body = rows.map((r) => (r.error ? `| ${r.id} | failed: ${r.error} |||||||||| ` : `| ${r.id} | ${r.matched}/${r.truthRooms} | ${r.traced} | ${r.meanIoU} | ${r.names}/${r.matched} | ${r.kinds}/${r.matched} | ${r.doors} (${r.truthDoors}) | ${r.depth} (${r.truthDepth}) | ${r.check} | ${r.seconds} | ${r.tries} |`)).join('\n')
const notes = rows.filter((r) => !r.error && (r.missed.length || r.extra.length)).map((r) => `- ${r.id}: missed ${r.missed.join(', ') || 'none'}; extra ${r.extra.join(', ') || 'none'}`)
writeFileSync(resolve(outDir, 'summary.md'), `# Floor plan reader eval: ${provider}${provider === 'claude' ? ` (${model})` : provider === 'cloudflare' || provider === 'site' ? ` (${TRACE_MODEL})` : ''}\n\n${new Date().toISOString()}\n\n${head}\n${body}\n\n${notes.join('\n')}\n`)
console.log(`wrote ${resolve(outDir, 'summary.md')}`)
