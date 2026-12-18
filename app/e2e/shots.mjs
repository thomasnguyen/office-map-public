// Every Devpost image from one command (brief 40). The shot list is e2e/shots.json: adding a shot is adding an entry.
//   npm run shots                 the preview set: the built preview (docs/legal/preview) on a local server. No Jira, no lock
//   npm run shots:site            the Jira set on the demo site (takes the environment lock, reads only)
//   node e2e/shots.mjs [--target preview|site] [--site demo|fresh] [--only name,name] [--gallery]
//   --site fresh: the production install on the fresh site (no DEV tag, no environment lock). npm run loops: e2e/loops.mjs
// Each shot runs its drive.mjs steps in a fresh page at 2x, then snap: (refuses on an email address or a site name in
// the page's text, exits 1 on a missing test id) to docs/img/devpost/<nn>-<name>.png. One line per shot.
// --gallery only rewrites docs/devpost/gallery.md from the shot list.
// After a UI change: npm run build:preview && npm run shots
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mainRepoRoot } from './lib.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
const outDir = join(root, 'docs/img/devpost')
const LANE = '40-shot-script'

export function parseShotsCli(argv) {
  const o = { target: 'preview', site: 'demo', only: null, gallery: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--gallery') o.gallery = true
    else if (a === '--target') o.target = argv[++i]
    else if (a === '--site') o.site = argv[++i]
    else if (a === '--only') o.only = argv[++i].split(',')
    else throw new Error(`unknown argument ${a}`)
  }
  if (!['preview', 'site'].includes(o.target)) throw new Error(`--target preview or site, got ${o.target}`)
  return o
}

export const fileName = (s) => (s.loop ? `${s.name}.gif` : `${String(s.n).padStart(2, '0')}-${s.name}.${s.gif ? 'gif' : 'png'}`)
/** where the story's loops are published (docs/legal/media/ on the Pages project) */
export const MEDIA_URL = 'https://officemap-1pt.pages.dev/media/'
/** the gallery: the loops in story order, each as the GIF that starts on its last frame (docs/img/devpost/loops/) */
export function galleryItems(shots, order = null) {
  const loops = shots.filter((s) => s.loop)
  const inOrder = order ? order.map((n) => loops.find((s) => s.name === n)).filter(Boolean) : loops
  return [
    // first, the designed still (npm run cover): Devpost shows the first gallery image until the video is in
    { src: '../img/devpost/thumb.jpg', caption: 'Office Map: facilities requests on a 3D map of your office, inside Jira Service Management.' },
    ...inOrder.map((s) => ({ src: `../img/devpost/loops/${s.name}.gif`, caption: s.caption })),
  ]
}
const MAX_GIF = 3 * 1024 * 1024

/** The drive.mjs command line for one shot: its steps, then the snap */
export function driveArgs(shot, { url, site }) {
  const [w, h] = (shot.size ?? '1440x900').split('x')
  // query: the preview's other states (home=empty: Apps › Office Map on a site with no service space)
  const where = url ? ['--url', shot.query ? `${url}?${shot.query}` : url] : site === 'fresh' ? ['--url', freshQueueUrl(), '--project', 'WOR'] : ['--site', site]
  const out = join(outDir, fileName(shot))
  const crop = shot.crop ? `#${shot.crop}` : ''
  // a GIF films the page for ms while its one action runs (gif: true, action, ms)
  // GIFs on the Mac's GPU: the software renderer paints the map at ~6 fps
  if (shot.gif) return [...where, '--gpu', '--dpr', '2', '--width', w, '--height', h, ...shot.steps, `film:${out}@${shot.ms ?? 4000}${crop}`, shot.action]
  return [...where, '--dpr', '2', '--width', w, '--height', h, ...shot.steps, `snap:${out}${crop}`]
}

/**
 * --site fresh: the production install on the owner's fresh site (brief 41: Jira shots come from there, not from the
 * demo site's development install with its DEV tag). The queue page's address is the one brief 33 recorded.
 */
export function freshQueueUrl() {
  const m = readFileSync(join(root, 'app/proof/33-REPORT.md'), 'utf8').match(/Production queue page: `(https:\/\/[^`]+)`/)
  if (!m) throw new Error('no "Production queue page" line in app/proof/33-REPORT.md')
  return m[1]
}

export function galleryMarkdown(shots, order = null) {
  return [
    '# Devpost image gallery',
    '',
    'In upload order. Devpost\'s image gallery is uploaded by hand: drag these in this order, and paste each caption.',
    'Devpost shows a gallery GIF as a still of its first frame, so each of these starts on its last frame.',
    'Made by `npm run loops` (and the stills by `npm run shots`, `npm run shots:site`) in `app/` from `app/e2e/shots.json`;',
    '`npm run loops -- --hq` remakes a loop at 60 fps, with an 800 px GIF at 30 fps. Re-upload any GIF it remade.',
    'The cover is `docs/img/devpost/cover.jpg`, a 3:2 still.',
    '',
    ...galleryItems(shots, order).map((g, i) => `${i + 1}. \`${g.src.replace('../', 'docs/')}\`: ${g.caption}`),
    '',
    'The stills behind them (not uploaded unless a loop is refused):',
    '',
    ...shots.filter((s) => !s.loop).map((s) => `- \`docs/img/devpost/${fileName(s)}\`: ${s.caption}`),
    '',
    `Loops made but not in the gallery: ${shots.filter((s) => s.loop && s.story !== false && order && !order.includes(s.name)).map((s) => fileName(s)).join(', ') || 'none'}.`,
    '',
  ].join('\n')
}

/** The story's image blocks (the image, then its caption in italics) take their caption from the shot list */
export function syncCaptions(md, shots) {
  for (const s of shots) {
    if (s.loop) {
      // a loop: the AVIF at its public address, then the caption
      // (no caption line under a loop: its title bar is burned in. The alt text is the caption)
      md = md.replace(new RegExp(`!\\[[^\\]]*\\]\\(${MEDIA_URL.replace(/[.\/]/g, '\\$&')}${s.name}\\.avif\\)`, 'g'), () => `![${s.caption}](${MEDIA_URL}${s.name}.avif)`)
      continue
    }
    const file = fileName(s).replace('.', '\\.')
    md = md.replace(new RegExp(`!\\[[^\\]]*\\]\\(\\.\\./img/devpost/${file}\\)\\n\\*[^\\n]*\\*`, 'g'), () => `![${s.caption}](../img/devpost/${fileName(s)})\n*${s.caption}*`)
  }
  return md
}

export function serveDocsLegal() {
  const site = join(root, 'docs/legal')
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm', '.mjs': 'text/javascript' }
  const server = createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (path.endsWith('/')) path += 'index.html'
    const file = join(site, path)
    if (!file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end('not found')
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
  })
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)))
}

function runShot(shot, opts) {
  return new Promise((done) => {
    const t0 = Date.now()
    const p = spawn(process.execPath, [join(here, 'drive.mjs'), ...driveArgs(shot, opts)], { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => {
      const secs = ((Date.now() - t0) / 1000).toFixed(0)
      const size = code === 0 && existsSync(join(outDir, fileName(shot))) ? statSync(join(outDir, fileName(shot))).size : 0
      if (code === 0 && shot.gif && size > MAX_GIF) {
        console.log(`FAIL ${fileName(shot)}  ${secs}s  ${(size / 1048576).toFixed(1)} MB, over 3 MB: shorten ms or crop tighter`)
        return done(false)
      }
      if (code === 0) console.log(`ok   ${fileName(shot)}  ${secs}s${shot.gif ? `  ${(size / 1048576).toFixed(1)} MB` : ''}`)
      else console.log(`FAIL ${fileName(shot)}  ${secs}s  ${(out.match(/FAIL .*/g) ?? ['drive.mjs exited ' + code]).join(' | ')}`)
      done(code === 0)
    })
  })
}

async function main() {
  const o = parseShotsCli(process.argv.slice(2))
  const { shots, gallery } = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'))
  if (o.gallery) {
    writeFileSync(join(root, 'docs/devpost/gallery.md'), galleryMarkdown(shots, gallery))
    const story = join(root, 'docs/devpost/story.md')
    writeFileSync(story, syncCaptions(readFileSync(story, 'utf8'), shots))
    // the simulator's entry (docs/local/devpost-sim) reads its gallery from here
    const entry = join(root, 'docs/devpost/entry.json')
    if (existsSync(entry)) writeFileSync(entry, JSON.stringify({ ...JSON.parse(readFileSync(entry, 'utf8')), gallery: galleryItems(shots, gallery) }, null, 2) + '\n')
    return console.log('ok   docs/devpost/gallery.md, the gallery in docs/devpost/entry.json, and the captions in docs/devpost/story.md')
  }
  mkdirSync(outDir, { recursive: true })
  const mine = shots.filter((s) => !s.loop && (s.target === o.target || (o.target === 'preview' && s.target === 'copy')) && (!o.only || o.only.includes(s.name)))
  const t0 = Date.now()
  let failed = 0
  let server = null
  let locked = false
  const opts = { site: o.site }
  try {
    if (o.target === 'preview') {
      if (!existsSync(join(root, 'docs/legal/preview/index.html'))) throw new Error('no preview build: npm run build:preview first')
      server = await serveDocsLegal()
      opts.url = `http://127.0.0.1:${server.address().port}/preview/`
    } else {
      // the fresh site runs the production install: nothing shared with the lanes, so no lock
      if (o.site !== 'fresh') {
        const lock = spawnSync(process.execPath, [join(mainRepoRoot(), 'factory/envlock.mjs'), 'take', LANE, '--wait'], { stdio: 'inherit' })
        if (lock.status !== 0) throw new Error('could not take the environment lock')
        locked = true
      }
    }
    // the preview keeps nothing between visits, so its shots run three at a time; the site's one by one
    const queue = [...mine]
    const worker = async () => {
      for (let s; (s = queue.shift()); ) {
        if (s.target === 'copy') {
          copyFileSync(join(root, s.from), join(outDir, fileName(s)))
          console.log(`ok   ${fileName(s)}  copied from ${s.from}`)
        } else if (!(await runShot(s, opts))) failed++
      }
    }
    await Promise.all(Array.from({ length: o.target === 'preview' ? 3 : 1 }, worker))
  } finally {
    server?.close()
    if (locked) spawnSync(process.execPath, [join(mainRepoRoot(), 'factory/envlock.mjs'), 'release', LANE], { stdio: 'inherit' })
  }
  console.log(`${failed ? 'FAIL' : 'ok  '} ${mine.length - failed}/${mine.length} shots in ${((Date.now() - t0) / 1000).toFixed(0)}s -> docs/img/devpost/`)
  process.exit(failed ? 1 : 0)
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1) })
