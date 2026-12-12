// The demo video's screen takes, from the "takes" list in e2e/shots.json (one per "type": "screen" shot in
// docs/local/video/shots.json, by id). Each take is drive.mjs's loop: recorder in video mode (--fps 30): the page's clock
// stepped a frame at a time on the real demo site (software WebGL, so slow takes are still smooth), Jira at 110% (a 1745 x 982 window at 1.1x = 1920 x 1080), the pointer
// drawn and eased onto every click, live waits cut with a visible jump (no freeze). Untrimmed: every frame is kept.
//
//   node e2e/takes.mjs [--only id,id] [--no-reset] [--keep] [--scale 2]
// (--no-reset: no sample office reload before or after, for a take that cleans up after itself, like automation-note)
// (--scale 2: masters for the polish pass's camera, docs/local/video/polish/camera.mjs: the same window at 2.2 device
//  pixels per CSS pixel, 3840 x 2160, into takes/4k/<id>.mp4, so a push-in stays sharp. The 1080p takes are left alone)
//
// A contract shot with "from" (repeat-list, pipe-reveal, ...) is cut from another shot's take and is not filmed itself;
// a take that feeds several shots sets its own "ms". take.json beside a master has "marks" (each action's first and
// last frame) and "presses" (the frame of every click), for the camera.
// Writes docs/local/video/takes/<id>.mp4 (1920 x 1080, 30 fps, H.264, no audio) and takes/sheets/<id>.jpg (four
// frames across the take, to look at). The session, around all the takes:
//   1. the env lock (refreshed before each take: a lock older than 15 minutes counts as abandoned)
//   2. census of the demo site before; the real (non-sample) requests must be the same after
//   3. with any take that writes ("writes": true), the sample office is reloaded first (Remove sample requests, Load
//      sample office), so Place on map, Add me and Resolve find their requests as the script needs them; then the keys
//      of the printers and tap requests go to <VIDEO_DIR>/anim/keys.json ({"printers":"FAC-…","tap":"FAC-…"}) for the
//      scenes that print one (the closing reload makes new keys, so only takes filmed in this session agree with it)
//   4. after: the room notes the takes kept are deleted, and the sample office is reloaded again, so the site ends as
//      it started (the sample office loaded, as it was before the shoot), then the census, then the lock goes
// Writes only to sample things: Sample: requests, the sample office, the app's saved office plan (Reset to sample after).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
// VIDEO_DIR picks the video workspace (default docs/local/video), e.g. VIDEO_DIR=docs/local/video-astra
const VIDEO_ROOT = join(root, process.env.VIDEO_DIR || 'docs/local/video')
const OUT = join(VIDEO_ROOT, 'takes')
const CONTRACT = join(VIDEO_ROOT, 'shots.json')
const WORK = join(root, 'app/.loops/takes') // the frames; gitignored, removed unless --keep
const LOCK = 'takes'
const FPS = 30
// Jira at 110% zoom in a 1920 x 1080 recording: a 1745 x 982 CSS window at 1.1 device pixels per CSS pixel
export const VIDEO = { width: 1745, height: 982, dpr: 1.1 }

export function parseTakesCli(argv) {
  const o = { only: null, reset: true, keep: false, scale: 1 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--only') o.only = argv[++i].split(',')
    else if (a === '--no-reset') o.reset = false
    else if (a === '--keep') o.keep = true
    else if (a === '--scale') { o.scale = Number(argv[++i]); if (!(o.scale >= 1 && o.scale <= 3)) throw new Error('--scale is 1 to 3') }
    else throw new Error(`unknown argument ${a}`)
  }
  return o
}

/** drive.mjs's command line for one take: ms is the shot's length plus a handle at each end */
export function takeArgs(take, dir, scale = 1) {
  const ms = Math.round(take.ms ?? (take.dur + 3) * 1000)
  // the software renderer, as the Jira loops use: headless on the GPU with a device scale other than 1 misplaces clicks
  // inside the app's cross-origin frame (and draws it at half size at 2x). "gpu": true for a take that only clicks Jira
  return ['--site', 'demo', ...(take.gpu ? ['--gpu'] : []), '--fps', String(FPS), '--dpr', String(Math.round(VIDEO.dpr * scale * 100) / 100), '--width', String(VIDEO.width), '--height', String(VIDEO.height),
    ...(take.flags ?? []), ...(take.steps ?? []), `loop:${dir}@${ms}`, ...(take.acts ?? [])]
}

const node = (args) => new Promise((done) => {
  const p = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  p.stdout.on('data', (d) => { out += d; process.stdout.write(`    ${String(d).trimEnd().replace(/\n/g, '\n    ')}\n`) })
  p.stderr.on('data', (d) => { out += d; process.stdout.write(`    ${String(d).trimEnd().replace(/\n/g, '\n    ')}\n`) })
  p.on('close', (code) => done({ code, out }))
})
const lock = (op) => spawnSync(process.execPath, [join(root, 'factory/envlock.mjs'), op, LOCK, ...(op === 'take' ? ['--wait'] : [])], { stdio: 'inherit' }).status === 0
const drive = (args) => node([join(here, 'drive.mjs'), ...args])

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error(`${cmd}: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ')}`)
  return r.stdout
}

/** where a scale's takes go: takes/ at 1, takes/4k/ at 2 (takes/<n>x/ otherwise) */
export const outDir = (scale = 1) => (scale === 1 ? OUT : join(OUT, scale === 2 ? '4k' : `${scale}x`))

/** the frames -> <id>.mp4 at 1920 x 1080 (times scale), 30 fps, H.264 (yuv420p, faststart), no audio; and a sheet of four frames */
export function encodeTake(id, dir, scale = 1) {
  const OUT = outDir(scale), W = Math.round(1920 * scale / 2) * 2, H = Math.round(1080 * scale / 2) * 2
  const files = readdirSync(dir).filter((f) => /^\d+\.jpg$/.test(f)).sort()
  if (files.length < FPS) throw new Error(`only ${files.length} frames in ${dir}`)
  mkdirSync(join(OUT, 'sheets'), { recursive: true })
  const mp4 = join(OUT, `${id}.mp4`)
  run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'),
    // the JPEG frames are full range: to TV range BT.709, what every editor and player expects of H.264
    '-vf', `scale=${W}:${H}:flags=lanczos:force_original_aspect_ratio=decrease:in_range=full:out_range=tv:out_color_matrix=bt709,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p`,
    '-c:v', 'libx264', '-preset', scale > 1 ? 'medium' : 'slow', '-crf', '15', '-tune', 'film', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-r', String(FPS), '-an', '-movflags', '+faststart', mp4])
  const take = JSON.parse(readFileSync(join(dir, 'take.json'), 'utf8'))
  // a master keeps its take's facts (the jump cuts' frames) beside it, for the camera
  if (scale !== 1) writeFileSync(join(OUT, `${id}.json`), JSON.stringify(take))
  const picks = [0.08, 0.38, 0.68, 0.97].map((k) => files[Math.min(files.length - 1, Math.round(k * (files.length - 1)))])
  run('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap((p) => ['-i', join(dir, p)]),
    '-filter_complex', `${picks.map((_, i) => `[${i}:v]scale=960:-2[v${i}]`).join(';')};[v0][v1]hstack[a];[v2][v3]hstack[b];[a][b]vstack`,
    '-frames:v', '1', '-q:v', '3', join(OUT, 'sheets', `${id}.jpg`)])
  return `${id}.mp4  ${(files.length / FPS).toFixed(1)} s, ${files.length} frames${take.jumps?.length ? `, jump cut${take.jumps.length > 1 ? 's' : ''} at ${take.jumps.map((j) => `${(j.frame / FPS).toFixed(1)} s (${j.what}, ${j.seconds} s cut)`).join(', ')}` : ''}`
}

/** the requests that aren't sample ones: what the shoot must leave exactly as it found */
function realKeys(file) {
  const c = JSON.parse(readFileSync(file, 'utf8'))
  const sample = new Set(c.labelled.map((i) => i.key))
  return c.project.filter((i) => !sample.has(i.key) && !/^Sample:/.test(i.summary)).map((i) => `${i.key}|${i.summary}|${i.status}`).sort()
}

/** the sample requests the scenes print a key for, by summary, from drive.mjs's list (key ... summary, tab separated) */
export const KEY_ROWS = { printers: 'Something smells burnt near the printers', tap: 'Kitchen tap drips all night' }
export function keysFromList(out) {
  const keys = {}
  for (const [name, words] of Object.entries(KEY_ROWS)) {
    const row = out.split('\n').map((l) => l.trim().split('\t')).find((c) => /^[A-Z]+-\d+$/.test(c[0]) && c.at(-1).includes(words))
    if (!row) throw new Error(`no "${words}" row in the queue list`)
    keys[name] = row[0]
  }
  return keys
}
async function sessionKeys() {
  const r = await drive(['--site', 'demo', 'queue', 'list'])
  if (r.code !== 0) throw new Error('could not list the queue for anim/keys.json')
  return keysFromList(r.out)
}

async function main() {
  const o = parseTakesCli(process.argv.slice(2))
  const contract = JSON.parse(readFileSync(CONTRACT, 'utf8'))
  // a shot with "from" is cut from another shot's take (repeat-list from repeat-pipe, ...): it has no take of its own
  const screen = Object.values(contract.beats).flat().filter((s) => s.type === 'screen' && !s.from)
  const { takes } = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'))
  const byId = new Map(takes.map((t) => [t.id, t]))
  const missing = screen.filter((s) => !byId.has(s.id)).map((s) => s.id)
  if (missing.length) console.log(`note no take entry yet for: ${missing.join(', ')}`)
  // the script's order: the writes happen in the order the story needs them (Add me before Resolve, the note after)
  const mine = screen.filter((s) => byId.has(s.id) && (!o.only || o.only.includes(s.id))).map((s) => ({ ...byId.get(s.id), dur: s.dur }))
  if (!mine.length) throw new Error('no takes match')
  mkdirSync(WORK, { recursive: true })
  mkdirSync(outDir(o.scale), { recursive: true })
  const census = (name) => node([join(here, 'census.mjs'), '--site', 'demo', '--out', join(WORK, `census-${name}.json`)])
  const t0 = Date.now()
  let failed = 0
  const notes = [] // [noteId, roomId] kept by a take (--keep-note), deleted at the end
  const writes = mine.some((t) => t.writes)
  if (!lock('take')) throw new Error('the env lock is busy')
  try {
    if ((await census('before')).code !== 0) throw new Error('census before failed')
    if (writes && o.reset) {
      lock('take')
      // a second try when the first fails (Load sample office can come back "Failed to fetch" with the requests made:
      // the retry removes them and loads again)
      let r = await drive(['--site', 'demo', 'queue', 'sample:remove', 'sample:load'])
      if (r.code !== 0) { lock('take'); r = await drive(['--site', 'demo', 'queue', 'sample:remove', 'sample:load']) }
      if (r.code !== 0) throw new Error('could not reload the sample office')
      // this session's request keys, for the scenes that print one (anim/keys.json): the closing reload makes new ones,
      // so they are read here, inside the session, and every take filmed after agrees with them
      const keys = await sessionKeys()
      mkdirSync(join(VIDEO_ROOT, 'anim'), { recursive: true })
      writeFileSync(join(VIDEO_ROOT, 'anim/keys.json'), JSON.stringify(keys) + '\n')
      console.log(`ok   anim/keys.json: printers ${keys.printers}, tap ${keys.tap}`)
    }
    for (const t of mine) {
      lock('take') // refresh: a take can run for many minutes
      const dir = join(WORK, t.id)
      const s = Date.now()
      console.log(`take ${t.id} (${t.dur} s in the cut)`)
      // a 4K take can run past the lock's 15 minutes: keep it fresh while the take films
      const alive = setInterval(() => lock('take'), 5 * 60e3)
      const r = await drive(takeArgs(t, dir, o.scale)).finally(() => clearInterval(alive))
      for (const m of r.out.matchAll(/kept room note (note-[a-z0-9-]+) on (l[12]-[a-z0-9-]+)/g)) notes.push([m[1], m[2]])
      if (r.code !== 0 || !existsSync(join(dir, 'take.json'))) {
        console.log(`FAIL ${t.id}  ${(r.out.match(/FAIL .*/g) ?? ['drive.mjs exited ' + r.code]).join(' | ')}`)
        failed++
        continue
      }
      try {
        console.log(`ok   ${encodeTake(t.id, dir, o.scale)}  ${((Date.now() - s) / 1000).toFixed(0)}s`)
      } catch (e) {
        console.log(`FAIL ${t.id}  ${e.message}`)
        failed++
      }
    }
  } finally {
    lock('take')
    for (const [id, room] of notes) await drive(['--site', 'demo', `note:remove:${id}@${room}`])
    // the site as it was: the sample office loaded, fresh (what the takes placed, joined and resolved goes with it)
    if (writes && o.reset) await drive(['--site', 'demo', 'queue', 'sample:remove', 'sample:load'])
    const after = await census('after')
    const before = join(WORK, 'census-before.json')
    if (after.code === 0 && existsSync(before)) {
      const a = realKeys(before), b = realKeys(join(WORK, 'census-after.json'))
      const same = a.length === b.length && a.every((k, i) => k === b[i])
      console.log(`${same ? 'ok  ' : 'FAIL'} census: ${a.length} real requests before, ${b.length} after${same ? ', the same keys, summaries and statuses' : ': DIFFERENT, look at app/.loops/takes/census-*.json'}`)
      if (!same) failed++
    }
    lock('release')
    if (!o.keep) for (const t of mine) rmSync(join(WORK, t.id), { recursive: true, force: true })
  }
  console.log(`${failed ? 'FAIL' : 'ok  '} ${mine.length - failed}/${mine.length} takes in ${((Date.now() - t0) / 60000).toFixed(1)} min -> ${OUT.slice(root.length + 1)}/${o.scale === 1 ? '' : outDir(o.scale).split('/').pop() + '/'}`)
  process.exit(failed ? 1 : 0)
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1) })
