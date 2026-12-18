// Every Devpost loop from one command (brief 41). The loops are the "loop": true entries of e2e/shots.json.
//   npm run loops                       all of them: the preview ones, the Jira ones on the fresh site, the stills
//   node e2e/loops.mjs [--only name,name] [--target preview|site|still|take] [--site fresh|demo] [--keep] [--hq]
// A loop entry: name, target (preview | site | still), steps (drive.mjs actions before the take), acts (the actions
// filmed; beat:<ms> waits in the page's time), ms (the take's length in the page's time), crop (a data-testid),
// size (the window, WxH), caption. A still entry (from: a picture) becomes a slow eased push-in (to: the point it
// closes in on, as fractions of the picture, and zoom); with shoot (drive.mjs actions on the fresh site) the picture is
// taken first. card: [kicker, sentence] is burned in as a bar under the frame, so a loop explains itself on a phone and
// as a gallery still. The top-level "gallery" list is the upload order.
//
// How a take is made: drive.mjs's loop: action steps the page's clock 30 ms at a time and shoots every frame at 2x,
// so the motion is exact at 33.3 fps on any machine. Here: frames that don't change are trimmed (0.3 s kept before
// the first change, 0.6 s at most in the middle), the last frame is held for a second, and the take is encoded twice
// into docs/legal/media/ (published at https://officemap-1pt.pages.dev/media/):
//   <name>.avif  animated AVIF, 1320 px wide (the 660 px story column at 2x), ffmpeg libsvtav1
//   <name>.gif   the fallback, 660 px wide, gifski (not ffmpeg's palette, which bands the map's gradients), under 5 MB
// and a contact sheet (three frames, then the last and the first: the loop point) goes to app/proof/41-loops/.
//
// --hq: the README and Devpost story loops at the quality of PartySim's README (docs/readme there). The take steps the
// page's clock 1000/60 ms a frame (drive.mjs --loop-fps 60), so it is 60 frames a second, frame-exact; then:
//   docs/legal/media/<name>.avif  60 fps (a "take" entry: its source's 30), 1320 px wide, 10-bit AV1 (libsvtav1 preset 4,
//                                 crf 26 and up until it is under 2 MB), with the bar: the Devpost story's copy
//   docs/readme/<name>.avif       the same without the bar, for the GitHub README (its caption is the README's text)
//   docs/legal/media/<name>.gif   the fallback and the Devpost gallery copy: 30 fps (every second frame, never dropped
//                                 unevenly), gifski, 800 px wide (Devpost's gallery shows 806), stepping quality and
//                                 then width down until it is under 5 MB; the frame rate never steps down
// A "take" entry (target take) cuts a loop from a recorded video take instead (the 4K takes of the demo video, for
// moments only the real site has): from (the video), at ([start, end] in seconds), box ([x, y, w, h] in the video's
// pixels). hold: seconds the last frame is held (default 1; 0 for a seamless loop such as the banner); wide: the
// AVIF's width (default 1320); trim: [left, top, right, bottom] pixels of the take cut off first; mb: the AVIF's size
// cap (default 2); story: false for a README-only loop (the banner): no story copy, no GIF; skip: seconds cut off the start;
// xfade: seconds of the end dissolved into the start (a seamless loop).
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serveDocsLegal, freshQueueUrl } from './shots.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
export const MEDIA = join(root, 'docs/legal/media')
const SHEETS = join(root, 'app/proof/41-loops')
export const GALLERY = join(root, 'docs/img/devpost/loops')
const FPS = '100/3' // 30 ms a frame
export const MAX_MS = 5000 // a take: five seconds at most, six with the hold
const LEAD = 10, GAP = 20, HOLD = 33 // frames: 0.3 s before the first change, 0.6 s idle at most, 1 s on the last frame
const MAX_GIF = 4.9e6 // Devpost counts 5 MB in millions of bytes: stay under it
const WIDE = 1320, NARROW = 660
export const README = join(root, 'docs/readme')
// --hq: PartySim's README loops (libsvtav1, 10-bit, preset 4-5, crf 26-28, 1320 px, 60 fps from a frame-exact take)
export const HQ = { fps: 60, gifFps: 30, crf: [26, 28, 30, 32, 34], maxAvif: 2.0e6, gifWidths: [800, 720, 660], gifQ: [90, 80, 70] }

export function parseLoopsCli(argv) {
  const o = { only: null, target: null, site: 'fresh', keep: false, hq: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--only') o.only = argv[++i].split(',')
    else if (a === '--target') o.target = argv[++i]
    else if (a === '--site') o.site = argv[++i]
    else if (a === '--keep') o.keep = true
    else if (a === '--hq') o.hq = true
    else throw new Error(`unknown argument ${a}`)
  }
  return o
}

/** Which frames to keep: runs of the same picture are cut to `lead` at the start and `gap` in the middle; the tail goes */
export function trimIdle(hashes, { lead = LEAD, gap = GAP } = {}) {
  const runs = []
  for (let i = 0; i < hashes.length; i++) {
    if (runs.length && hashes[runs.at(-1).from] === hashes[i]) runs.at(-1).n++
    else runs.push({ from: i, n: 1 })
  }
  const keep = []
  runs.forEach((r, k) => {
    const max = k === runs.length - 1 ? 1 : k === 0 ? lead : gap
    const n = Math.min(r.n, max)
    // the first run keeps its last frames (the ones just before the change), the others their first
    const start = k === 0 ? r.from + r.n - n : r.from
    for (let i = 0; i < n; i++) keep.push(start + i)
  })
  return keep
}

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...opts })
  if (r.status !== 0) throw new Error(`${cmd}: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ')}`)
  return r.stdout
}

/** frames (a folder of numbered pictures) -> <name>.avif, <name>.gif and the contact sheet */
export function encode(name, dir, bar = null) {
  const files = readdirSync(dir).filter((f) => /^\d+\.(jpg|png)$/.test(f)).sort()
  if (files.length < 10) throw new Error(`only ${files.length} frames in ${dir}`)
  const hashes = files.map((f) => createHash('md5').update(readFileSync(join(dir, f))).digest('hex'))
  const keep = trimIdle(hashes)
  const tmp = mkdtempSync(join(tmpdir(), 'loop-'))
  try {
    const seq = [...keep, ...Array(HOLD).fill(keep.at(-1))]
    const ext = files[0].split('.').pop()
    seq.forEach((k, i) => copyFileSync(join(dir, files[k]), join(tmp, `${String(i).padStart(4, '0')}.${ext}`)))
    mkdirSync(MEDIA, { recursive: true })
    mkdirSync(SHEETS, { recursive: true })
    const avif = join(MEDIA, `${name}.avif`)
    const gif = join(MEDIA, `${name}.gif`)
    // AVIF: 2x the story column, 4:2:0, film grain off; -loop 0 repeats for ever
    // the title bar goes under the frame (never over the thing being shown), in both encodes
    const stacked = (w) => (bar
      ? ['-i', bar, '-filter_complex', `[0:v]scale=${WIDE}:-2:flags=lanczos[v];[v][1:v]vstack=inputs=2${w === WIDE ? '' : `,scale=${w}:-2:flags=lanczos`}`]
      : ['-vf', `scale=${w}:-2:flags=lanczos`])
    run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', join(tmp, `%04d.${ext}`),
      ...stacked(WIDE), '-c:v', 'libsvtav1', '-crf', '30', '-preset', '5', '-pix_fmt', 'yuv420p',
      '-svtav1-params', 'tune=0:film-grain=0', '-loop', '0', avif])
    // GIF: gifski from PNGs at the column's own width; quality steps down until it fits, the frame rate never does
    const small = join(tmp, 'gif')
    mkdirSync(small)
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, `%04d.${ext}`), ...stacked(NARROW), join(small, '%04d.png')])
    const pngs = readdirSync(small).sort().map((f) => join(small, f))
    let q = 90
    for (; ; q -= 10) {
      run('gifski', ['-q', '--fps', '33.3334', '--width', String(NARROW), '--quality', String(q), '-o', gif, ...pngs])
      if (statSync(gif).size <= MAX_GIF || q <= 50) break
    }
    // the gallery's copy starts on the held last frame: Devpost shows a gallery GIF as a still of its first frame, so
    // that still is the result, not the screen before anything happened
    mkdirSync(GALLERY, { recursive: true })
    const turned = [...pngs.slice(-HOLD), ...pngs.slice(0, -HOLD)]
    run('gifski', ['-q', '--no-sort', '--fps', '33.3334', '--width', String(NARROW), '--quality', String(q), '-o', join(GALLERY, `${name}.gif`), ...turned])
    // the sheet: three frames across the take, then the last frame and the first (what the eye sees at the loop point)
    const at = [0.2, 0.5, 0.8].map((k) => Math.round(k * (keep.length - 1)))
    const picks = [...at, keep.length - 1, 0].map((i) => pngs[i])
    run('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap((p) => ['-i', p]),
      '-filter_complex', `${picks.map((_, i) => `[${i}:v]scale=${NARROW}:-2[v${i}]`).join(';')};${picks.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${picks.length}`,
      '-frames:v', '1', '-q:v', '3', join(SHEETS, `${name}.jpg`)])
    const secs = (seq.length * 0.03).toFixed(1)
    const mb = (f) => (statSync(f).size / 1e6).toFixed(2)
    const over = statSync(gif).size > MAX_GIF
    return { ok: !over, line: `${name}  ${secs} s (${files.length} frames shot, ${keep.length} kept + 1 s hold)  avif ${mb(avif)} MB  gif ${mb(gif)} MB q${q}${over ? '  OVER 5 MB: shorten ms or crop tighter' : ''}` }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/**
 * --hq: frames at fps -> docs/legal/media/<name>.avif (with the bar), docs/readme/<name>.avif (bare), <name>.gif (30 fps,
 * 800 px) and its gallery copy, and the contact sheet. hold: seconds on the last frame; wide: the AVIF's width.
 */
export function encodeHq(name, dir, bar = null, { fps = HQ.fps, hold = 1, wide = WIDE, trim = null, mb: capMb = HQ.maxAvif / 1e6, story: makeGif = true, skip = 0, xfade = 0 } = {}) {
  // skip: seconds cut from the start (the banner starts as its drag does, so the loop point is the same camera)
  const files = readdirSync(dir).filter((f) => /^\d+\.(jpg|png)$/.test(f)).sort().slice(Math.round(skip * fps))
  if (files.length < 10) throw new Error(`only ${files.length} frames in ${dir}`)
  const hashes = files.map((f) => createHash('md5').update(readFileSync(join(dir, f))).digest('hex'))
  const keep = trimIdle(hashes, { lead: Math.round(0.3 * fps), gap: Math.round(0.6 * fps) })
  const tmp = mkdtempSync(join(tmpdir(), 'loop-'))
  try {
    let seq = [...keep, ...Array(Math.round(hold * fps)).fill(keep.at(-1))]
    const ext = files[0].split('.').pop()
    const frameAt = (i) => join(tmp, `${String(i).padStart(4, '0')}.${ext}`)
    if (xfade) {
      // a seamless loop: the last n frames dissolve into the first n, which then open the loop from frame n on
      const n = Math.round(xfade * fps)
      const body = seq.slice(n, seq.length - n)
      body.forEach((k, i) => copyFileSync(join(dir, files[k]), frameAt(i)))
      for (let j = 0; j < n; j++) {
        run('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, files[seq[seq.length - n + j]]), '-i', join(dir, files[seq[j]]),
          '-filter_complex', `[1:v][0:v]blend=all_mode=normal:all_opacity=${((j + 1) / (n + 1)).toFixed(4)}`, '-q:v', '1', frameAt(body.length + j)])
      }
      seq = [...body, ...seq.slice(0, n)]
    } else seq.forEach((k, i) => copyFileSync(join(dir, files[k]), frameAt(i)))
    for (const d of [MEDIA, README, SHEETS, GALLERY]) mkdirSync(d, { recursive: true })
    // trim: [left, top, right, bottom] in the take's pixels, cut off every frame first (the banner's folded-list strip)
    const cut = trim ? `crop=iw-${trim[0] + trim[2]}:ih-${trim[1] + trim[3]}:${trim[0]}:${trim[1]},` : ''
    const frames = ['-framerate', String(fps), '-i', join(tmp, `%04d.${ext}`)]
    const scaled = (w, withBar) => (withBar && bar
      ? ['-i', bar, '-filter_complex', `[0:v]${cut}scale=${w}:-2:flags=lanczos[v];[1:v]scale=${w}:-2:flags=lanczos[b];[v][b]vstack=inputs=2,format=yuv420p10le`]
      : ['-vf', `${cut}scale=${w}:-2:flags=lanczos,format=yuv420p10le`])
    // AV1 at the lowest crf that fits 2 MB: UI text stays crisp at 26-28; -r keeps the timing exact (an AVIF given a
    // fractional rate is muxed at 25 fps)
    const avif = (out, withBar) => {
      let crf
      for (crf of HQ.crf) {
        run('ffmpeg', ['-y', '-loglevel', 'error', ...frames, ...scaled(wide, withBar), '-c:v', 'libsvtav1', '-preset', '4', '-crf', String(crf),
          '-svtav1-params', 'tune=0:film-grain=0', '-r', String(fps), '-an', '-loop', '0', out])
        if (statSync(out).size <= capMb * 1e6) break
      }
      return crf
    }
    const story = join(MEDIA, `${name}.avif`)
    const bare = join(README, `${name}.avif`)
    const crfStory = makeGif ? avif(story, true) : null
    const crfBare = avif(bare, false)
    // the GIF: every (fps / 30)th frame, so each one lasts the same 3.3 hundredths (no uneven drops), with the bar
    const every = Math.max(1, Math.round(fps / HQ.gifFps))
    const small = join(tmp, 'gif')
    mkdirSync(small)
    const big = join(tmp, 'big')
    mkdirSync(big)
    run('ffmpeg', ['-y', '-loglevel', 'error', ...frames, ...(bar
      ? ['-i', bar, '-filter_complex', `[0:v]select='not(mod(n,${every}))',${cut}scale=${WIDE}:-2:flags=lanczos[v];[v][1:v]vstack=inputs=2`]
      : ['-vf', `select='not(mod(n,${every}))',${cut}scale=${WIDE}:-2:flags=lanczos`]), '-fps_mode', 'passthrough', join(big, '%04d.png')])
    const pngs = readdirSync(big).sort().map((f) => join(big, f))
    const holdN = Math.round((hold * fps) / every)
    const gif = join(MEDIA, `${name}.gif`)
    let gw, q
    if (makeGif) gifs: for (gw of HQ.gifWidths) for (q of HQ.gifQ) {
      run('gifski', ['-q', '--fps', String(fps / every), '--width', String(gw), '--quality', String(q), '-o', gif, ...pngs])
      if (statSync(gif).size <= MAX_GIF) break gifs
    }
    // the gallery's copy starts on the held last frame (Devpost shows a gallery GIF as its first frame)
    const turned = holdN ? [...pngs.slice(-holdN), ...pngs.slice(0, -holdN)] : pngs
    if (makeGif) run('gifski', ['-q', '--no-sort', '--fps', String(fps / every), '--width', String(gw), '--quality', String(q), '-o', join(GALLERY, `${name}.gif`), ...turned])
    // the sheet: three frames across the take, then the last and the first (the loop point), from the bare frames
    run('ffmpeg', ['-y', '-loglevel', 'error', ...frames, '-vf', `${cut}scale=${NARROW}:-2:flags=lanczos`, join(small, '%04d.png')])
    const all = readdirSync(small).sort().map((f) => join(small, f))
    const at = [0.2, 0.5, 0.8].map((k) => Math.round(k * (Math.min(keep.length, seq.length) - 1)))
    const picks = [...at, seq.length - 1, 0].map((i) => all[i])
    run('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap((p) => ['-i', p]),
      '-filter_complex', `${picks.map((_, i) => `[${i}:v]scale=${NARROW}:-2[v${i}]`).join(';')};${picks.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${picks.length}`,
      '-frames:v', '1', '-q:v', '3', join(SHEETS, `${name}.jpg`)])
    const mb = (f) => (statSync(f).size / 1e6).toFixed(2)
    const over = makeGif && statSync(gif).size > MAX_GIF
    const [w, h] = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', bare]).trim().split('\n')[0].split(',')
    return { ok: !over, line: `${name}  ${(seq.length / fps).toFixed(1)} s at ${fps} fps (${files.length} frames shot, ${keep.length} kept${hold ? ` + ${hold} s hold` : ''})  readme ${w}x${h} ${mb(bare)} MB crf ${crfBare}${makeGif ? `  story ${mb(story)} MB crf ${crfStory}` : ''}  ${makeGif ? `gif ${gw} px ${fps / every} fps ${mb(gif)} MB q${q}` : 'no gif'}${over ? '  OVER 5 MB' : ''}` }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** A take entry's frames: [start, end] seconds of a recorded video, cropped to box, at the video's own frame rate */
export function takeFrames(shot, dir) {
  // docs/local is never committed: in a git worktree the takes are in the main checkout's copy
  const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).stdout.trim()
  const src = [join(root, shot.from), ...(common ? [join(common, '..', shot.from)] : [])].find((f) => existsSync(f))
  if (!src) throw new Error(`no ${shot.from} (the demo video's takes are local only)`)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const [num, den] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', src]).trim().split('/').map(Number)
  const fps = num / (den || 1)
  const [x, y, w, h] = shot.box
  const [a, b] = shot.at
  // exact frames: -ss after -i decodes from the start, so the first frame is the one at a, never a keyframe before it
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ss', String(a), '-to', String(b), '-vf', `crop=${w}:${h}:${x}:${y},scale=${Math.min(w, WIDE * 2)}:-2:flags=lanczos`, '-fps_mode', 'passthrough', '-start_number', '0', join(dir, '%04d.png')])
  return fps
}

/** A still as a loop: a slow push-in on one point, eased in and out, then eased back (so the loop point doesn't jump) */
export function stillFrames(shot, dir, fps = 100 / 3) {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const src = join(root, shot.from)
  const [w, h] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src]).trim().split(',').map(Number)
  // the window the loop shows at rest (crop: x,y,w,h as fractions of the picture), and what it closes in on
  const [cx, cy, cw, ch] = shot.window ?? [0, 0, 1, 1]
  const [tx, ty] = shot.to ?? [0.5, 0.5]
  const zoom = shot.zoom ?? 1.25
  const n = Math.round(((shot.ms ?? 4200) * fps) / 1000)
  const outW = WIDE * 2 > cw * w ? Math.round(cw * w / 2) * 2 : WIDE * 2
  const outH = Math.round(outW * (ch * h) / (cw * w) / 2) * 2
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  // the rest window and the close one (the rest window shrunk by zoom around the point, kept inside it)
  const rest = { x: cx * w, y: cy * h, w: cw * w, h: ch * h }
  const near = { w: rest.w / zoom, h: rest.h / zoom }
  near.x = Math.min(Math.max(tx * w - near.w / 2, rest.x), rest.x + rest.w - near.w)
  near.y = Math.min(Math.max(ty * h - near.h / 2, rest.y), rest.y + rest.h - near.h)
  for (let i = 0; i < n; i++) {
    // in for the first 45%, held, back out for the last 30%: the last frame is the first frame
    const k = i / (n - 1)
    const e = k < 0.45 ? ease(k / 0.45) : k < 0.7 ? 1 : 1 - ease((k - 0.7) / 0.3)
    const mix = (p, q) => p + (q - p) * e
    const vw = mix(rest.w, near.w), vh = mix(rest.h, near.h), x = mix(rest.x, near.x), y = mix(rest.y, near.y)
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', `crop=${vw.toFixed(2)}:${vh.toFixed(2)}:${x.toFixed(2)}:${y.toFixed(2)}:exact=1,scale=${outW}:${outH}:flags=lanczos`, '-frames:v', '1', '-q:v', '2', join(dir, `${String(i).padStart(4, '0')}.jpg`)])
  }
}

/**
 * The title bars: one PNG per loop, 1320 px wide, in the app's own type (Inter) on Jira's navy. A kicker in small
 * capitals and one sentence. Drawn by the browser, so the letters are as sharp as the app's.
 */
export async function renderBars(loops, dir) {
  const { chromium } = await import('playwright')
  const font = join(root, 'app/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const browser = await chromium.launch()
  const out = {}
  try {
    const page = await browser.newPage({ viewport: { width: WIDE, height: 400 } })
    for (const s of loops.filter((x) => x.card)) {
      await page.setContent(`<!doctype html><style>
        @font-face{font-family:Inter;src:url("data:font/woff2;base64,${readFileSync(font).toString('base64')}") format("woff2");font-weight:100 900}
        html,body{margin:0;background:#172b4d}
        #bar{width:${WIDE}px;box-sizing:border-box;padding:26px 40px 30px;font-family:Inter,system-ui,sans-serif;color:#fff}
        #k{font-size:25px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#7ab8ff;margin:0 0 6px}
        #l{font-size:42px;font-weight:650;line-height:1.18;letter-spacing:-.012em;margin:0}
      </style><div id="bar"><p id="k">${esc(s.card[0])}</p><p id="l">${esc(s.card[1])}</p></div>`)
      await page.evaluate(() => document.fonts.ready)
      const h = await page.evaluate(() => { const b = document.getElementById('bar'); const h = Math.ceil(b.getBoundingClientRect().height / 2) * 2; b.style.height = h + 'px'; return h })
      const file = join(dir, `${s.name}.bar.png`)
      await page.locator('#bar').screenshot({ path: file })
      out[s.name] = { file, height: h }
    }
  } finally {
    await browser.close()
  }
  return out
}

/** app/proof/41-loops/index.html: every loop at the story column's width, with its caption and sizes, to look at */
export function reviewPage(loops) {
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const mb = (f) => (existsSync(f) ? `${(statSync(f).size / 1e6).toFixed(2)} MB` : 'missing')
  const rows = loops.map((s, i) => {
    // a README-only loop (story: false) has no story copy: show the README's
    const avif = s.story === false ? join(README, `${s.name}.avif`) : join(MEDIA, `${s.name}.avif`)
    const rel = s.story === false ? `../../../docs/readme/${s.name}.avif` : `../../../docs/legal/media/${s.name}.avif`
    const img = existsSync(avif) ? `<img src="${rel}" width="660" alt="">` : '<div class="miss">not made yet</div>'
    return `<section><h2>${i + 1}. ${s.name} <small>${s.target} · AVIF ${mb(avif)} · GIF ${mb(join(MEDIA, `${s.name}.gif`))}</small></h2>${img}<p>${esc(s.caption)}</p></section>`
  })
  mkdirSync(SHEETS, { recursive: true })
  writeFileSync(join(SHEETS, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Office Map loops</title><style>body{font:15px/1.5 -apple-system,system-ui,sans-serif;max-width:660px;margin:32px auto;padding:0 16px;color:#172b4d}h1{font-size:22px}h2{font-size:16px;margin:36px 0 8px}small{font-weight:400;color:#626f86}img{display:block;width:100%;height:auto;border:1px solid #dcdfe4;border-radius:6px}.miss{height:120px;display:grid;place-items:center;background:#f1f2f4;color:#626f86;border-radius:6px}p{margin:8px 0 0;color:#44546f}</style><h1>Office Map: the Devpost loops, at the story column's width (660 px)</h1><p>${loops.length} loops from <code>npm run loops</code>. Each plays as it will in the story: animated AVIF (60 frames a second when made with --hq, else 33), last frame held one second. README-only loops show their docs/readme/ copy.</p>${rows.join('')}`)
}

function drive(args) {
  return new Promise((done) => {
    const p = spawn(process.execPath, [join(here, 'drive.mjs'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => done({ code, out }))
  })
}

/** drive.mjs's command line for one loop */
export function loopArgs(shot, dir, { url, site, fps = null }) {
  const [w, h] = (shot.size ?? '960x600').split('x')
  const where = url ? ['--url', shot.query ? `${url}?${shot.query}` : url] : site === 'fresh' ? ['--url', freshQueueUrl(), '--project', 'WOR'] : ['--site', site]
  // the preview on the Mac's GPU. Inside Jira that headless mode draws the app's cross-origin frame at half size when
  // the page is 2x, so the Jira takes use the software renderer the stills use: slow, but a stepped take doesn't mind
  return [...where, ...(url ? ['--gpu'] : []), ...(fps ? ['--loop-fps', String(fps)] : []), '--dpr', '2', '--width', w, '--height', h, ...(shot.steps ?? []), `loop:${dir}@${shot.ms ?? 4200}${shot.crop ? `#${shot.crop}` : ''}`, ...(shot.acts ?? [])]
}

async function main() {
  const o = parseLoopsCli(process.argv.slice(2))
  const { shots } = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'))
  // a README-only loop (story: false) is only made with --hq
  const mine = shots.filter((s) => s.loop && (o.hq || s.story !== false) && (!o.only || o.only.includes(s.name)) && (!o.target || s.target === o.target))
  if (!mine.length) throw new Error('no loops match')
  const work = join(root, 'app/.loops') // the takes' frames; gitignored, removed unless --keep
  mkdirSync(work, { recursive: true })
  const t0 = Date.now()
  let failed = 0
  let server = null
  try {
    if (mine.some((s) => s.target === 'preview')) {
      if (!existsSync(join(root, 'docs/legal/preview/index.html'))) throw new Error('no preview build: npm run build:preview first')
      server = await serveDocsLegal()
    }
    const bars = await renderBars(mine, work)
    const one = async (s) => {
      const dir = join(work, s.name)
      const t = Date.now()
      try {
        if (s.target === 'take') {
          const e = encodeHq(s.name, dir, bars[s.name]?.file, { fps: takeFrames(s, dir), hold: s.hold ?? 1, wide: s.wide ?? WIDE, trim: s.trim ?? null, mb: s.mb ?? 2, story: s.story ?? true, skip: s.skip ?? 0, xfade: s.xfade ?? 0 })
          console.log(`${e.ok ? 'ok  ' : 'FAIL'} ${e.line}  ${((Date.now() - t) / 1000).toFixed(0)}s`)
          if (!e.ok) failed++
          return
        }
        if (s.target === 'still') {
          if (s.shoot) {
            // the picture first: these steps on the fresh site, then the checked snap (no email, no site name)
            const [w, h] = (s.size ?? '1100x700').split('x')
            const r = await drive(['--url', freshQueueUrl(), '--project', 'WOR', '--dpr', '2', '--width', w, '--height', h, ...s.shoot, `snap:${join(root, s.from)}`])
            if (r.code !== 0) throw new Error((r.out.match(/FAIL .*/g) ?? ['drive.mjs exited ' + r.code]).join(' | '))
          }
          stillFrames(s, dir, o.hq ? HQ.fps : 100 / 3)
        } else {
          const at = s.target === 'preview' ? { url: `http://127.0.0.1:${server.address().port}/preview/` } : { site: o.site }
          const r = await drive(loopArgs(s, dir, { ...at, fps: o.hq ? HQ.fps : null }))
          if (r.code !== 0) throw new Error((r.out.match(/FAIL .*/g) ?? ['drive.mjs exited ' + r.code]).join(' | '))
        }
        const e = o.hq ? encodeHq(s.name, dir, bars[s.name]?.file, { hold: s.hold ?? 1, wide: s.wide ?? WIDE, trim: s.trim ?? null, mb: s.mb ?? 2, story: s.story ?? true, skip: s.skip ?? 0, xfade: s.xfade ?? 0 }) : encode(s.name, dir, bars[s.name]?.file)
        console.log(`${e.ok ? 'ok  ' : 'FAIL'} ${e.line}  ${((Date.now() - t) / 1000).toFixed(0)}s`)
        if (!e.ok) failed++
      } catch (err) {
        console.log(`FAIL ${s.name}  ${err.message.split('\n')[0]}`)
        failed++
      }
    }
    // the preview keeps nothing between visits, so its loops run three at a time; the site's one by one
    const onSite = (s) => s.target === 'site' || !!s.shoot
    const queue = mine.filter((s) => !onSite(s))
    const worker = async () => { for (let s; (s = queue.shift()); ) await one(s) }
    await Promise.all(Array.from({ length: 3 }, worker))
    for (const s of mine.filter(onSite)) await one(s)
  } finally {
    server?.close()
    if (!o.keep) rmSync(work, { recursive: true, force: true })
  }
  reviewPage(shots.filter((s) => s.loop))
  console.log(`${failed ? 'FAIL' : 'ok  '} ${mine.length - failed}/${mine.length} loops in ${((Date.now() - t0) / 1000).toFixed(0)}s -> docs/legal/media/ (sheets in app/proof/41-loops/)`)
  process.exit(failed ? 1 : 0)
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1) })
