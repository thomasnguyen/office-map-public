// Performance numbers for the map, taken the same way on any build: real Chrome on the Mac's GPU.
//   node e2e/perf.mjs --dist <built dir> --out <file.json> [--label before] [--shots <dir>] [--uncapped] [--headed]
//                     [--dpr 2] [--size 1440x900] [--url http://localhost:5192/?standin]
//                     [--only load,idle,rested,switch,room,insight,hover,settle,orbit,hidden] [--quality mid]
// --dist serves a production build itself on a free port and opens it with ?standin (the local stand-in for Jira),
// loads the sample office, and measures. `drive.mjs ... perf:<file.json>` runs the same measurement on the real site.
//
// How it counts, without any help from the app: an init script wraps the WebGL draw calls and requestAnimationFrame.
// A frame is "rendered" when the app's rAF callback issued at least one draw call. So the numbers mean the same thing
// on a build that draws all the time and on one that draws on demand.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Runs in every frame before the page's own scripts. */
export function PROBE() {
  if (window.__perf) return
  const P = (window.__perf = { rec: false, frames: [], raf: [], long: [], pix: false, changes: [], down: 0, firstDraw: 0, firstRaf: 0 })
  let draws = 0
  let tris = 0
  const TRI = 4
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue
    const p = C.prototype
    const de = p.drawElements
    p.drawElements = function (m, n, t, o) {
      draws++
      if (m === TRI) tris += n / 3
      return de.call(this, m, n, t, o)
    }
    const da = p.drawArrays
    p.drawArrays = function (m, f, n) {
      draws++
      if (m === TRI) tris += n / 3
      return da.call(this, m, f, n)
    }
    if (p.drawElementsInstanced) {
      const dei = p.drawElementsInstanced
      p.drawElementsInstanced = function (m, n, t, o, k) {
        draws++
        if (m === TRI) tris += (n / 3) * k
        return dei.call(this, m, n, t, o, k)
      }
      const dai = p.drawArraysInstanced
      p.drawArraysInstanced = function (m, f, n, k) {
        draws++
        if (m === TRI) tris += (n / 3) * k
        return dai.call(this, m, f, n, k)
      }
    }
  }
  // the pixel check: a small copy of the map, read straight after the app drew it (same task, so the buffer is still there)
  let small = null
  let prev = null
  const look = (t) => {
    const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
    if (!cv) return
    if (!small) {
      small = document.createElement('canvas')
      small.width = 192
      small.height = 120
    }
    const g = small.getContext('2d', { willReadFrequently: true })
    g.drawImage(cv, 0, 0, 192, 120)
    const d = g.getImageData(0, 0, 192, 120).data
    if (prev) {
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - prev[i]) > 8 || Math.abs(d[i + 1] - prev[i + 1]) > 8 || Math.abs(d[i + 2] - prev[i + 2]) > 8) n++
      if (n >= 3) P.changes.push([t, n])
    }
    prev = d
  }
  const raf = window.requestAnimationFrame.bind(window)
  let lastT = -1
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const d0 = draws
      const t0 = tris
      cb(t)
      if (!P.firstRaf) P.firstRaf = performance.now()
      const drew = draws - d0
      if (drew && !P.firstDraw && document.querySelector('canvas')) P.firstDraw = performance.now()
      if (!P.rec) return
      if (t !== lastT) P.raf.push(t)
      lastT = t
      if (drew) {
        P.frames.push([t, drew, Math.round(tris - t0), performance.now() - t])
        if (P.pix) look(t)
      }
    })
  addEventListener('pointerdown', (e) => (P.down = e.timeStamp), true)
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (P.rec) P.long.push([e.entryType, Math.round(e.startTime), Math.round(e.duration)])
    }).observe({ entryTypes: ['longtask', 'long-animation-frame'] })
  } catch {
    // older browsers: no long-task list
  }
  P.start = (pix = false) => {
    P.frames = []
    P.raf = []
    P.long = []
    P.changes = []
    prev = null
    P.pix = pix
    P.rec = true
    P.t0 = performance.now()
  }
  P.stop = () => {
    P.rec = false
    P.pix = false
    const ms = performance.now() - P.t0
    const gaps = P.raf.slice(1).map((t, i) => t - P.raf[i])
    const iv = P.frames.slice(1).map((f, i) => f[0] - P.frames[i][0]).sort((a, b) => a - b)
    const q = (p) => (iv.length ? Math.round(iv[Math.min(iv.length - 1, Math.floor(iv.length * p))] * 10) / 10 : null)
    const avg = (i) => (P.frames.length ? Math.round(P.frames.reduce((s, f) => s + f[i], 0) / P.frames.length) : 0)
    return {
      ms: Math.round(ms),
      frames: P.frames.length,
      fps: Math.round((P.frames.length * 10000) / ms) / 10,
      rafHz: Math.round((P.raf.length * 1000) / ms),
      maxRafGap: gaps.length ? Math.round(Math.max(...gaps) * 10) / 10 : null,
      interval: { p50: q(0.5), p95: q(0.95), max: q(1) },
      drawsPerFrame: avg(1),
      trisPerFrame: avg(2),
      cpuMsPerFrame: P.frames.length ? Math.round((P.frames.reduce((s, f) => s + f[3], 0) / P.frames.length) * 100) / 100 : null,
      long: P.long,
      down: P.down,
      lastChange: P.changes.length ? P.changes[P.changes.length - 1][0] : null,
      // every drawn frame after the last pointer press: [ms after the press, share of the picture that changed, %]
      ramp: P.frames.filter((f) => f[0] >= P.down).slice(0, 14).map((f) => [Math.round(f[0] - P.down), Math.round(((P.changes.find((c) => c[0] === f[0])?.[1] ?? 0) / 23040) * 1000) / 10]),
      firstChange: (P.changes.find((c) => c[0] >= P.down) ?? [null])[0],
      lastFrame: P.frames.length ? P.frames[P.frames.length - 1][0] : null,
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const round = (n, k = 1) => Math.round(n * 10 ** k) / 10 ** k

/** the longest stretch of main-thread work in a CPU profile, and where the time went */
function readProfile(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  let run = 0
  let longest = 0
  let busy = 0
  const self = new Map()
  for (let i = 0; i < profile.samples.length; i++) {
    const n = byId.get(profile.samples[i])
    const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000
    const name = n.callFrame.functionName
    if (name === '(idle)') {
      longest = Math.max(longest, run)
      run = 0
      continue
    }
    run += dt
    busy += dt
    const key = `${name || '(anonymous)'}${n.callFrame.url ? ' ' + n.callFrame.url.split('/').pop().slice(0, 28) + ':' + n.callFrame.lineNumber : ''}`
    self.set(key, (self.get(key) ?? 0) + dt)
  }
  longest = Math.max(longest, run)
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${round(v)} ms ${k}`)
  return { longestTaskMs: round(longest), busyMs: round(busy), top }
}

async function processes(browser) {
  try {
    const s = await browser.newBrowserCDPSession()
    const { processInfo } = await s.send('SystemInfo.getProcessInfo')
    await s.detach()
    const sum = (t) => processInfo.filter((p) => p.type === t).reduce((a, p) => a + p.cpuTime, 0)
    return { gpu: sum('gpu'), renderer: sum('renderer') }
  } catch {
    return null
  }
}

/**
 * The measurement. `app` is the frame the map is in (the page itself locally, the Forge iframe on a site).
 * The sample office should already be loaded, the map on its first floor, and the pointer parked off the map.
 */
export async function measure(page, app, { log = console.log, browser = page.context().browser(), only = '' } = {}) {
  const out = {}
  /** --only idle,rested,switch,room,insight,hover,settle,orbit,hidden: just those parts */
  const want = (n) => !only || String(only).split(',').includes(n)
  const ev = (fn, arg) => app.evaluate(fn, arg)
  out.where = await ev(() => {
    const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return { renderer: gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?', canvas: `${cv.width}x${cv.height}`, css: `${cv.clientWidth}x${cv.clientHeight}`, dpr: devicePixelRatio, model: document.querySelector('[data-model]')?.getAttribute('data-model') }
  })
  log(`  ${out.where.renderer}, canvas ${out.where.canvas} (${out.where.css} css, dpr ${out.where.dpr})`)
  await page.mouse.move(4, 4)
  await sleep(4000)

  // 1. idle for 10 s
  if (want('idle')) {
  const p0 = await processes(browser)
  await ev(() => window.__perf.start())
  await sleep(10_000)
  const idle = await ev(() => window.__perf.stop())
  const p1 = await processes(browser)
  out.idle = { fps: idle.fps, frames: idle.frames, rafHz: idle.rafHz, drawsPerFrame: idle.drawsPerFrame, trisPerFrame: idle.trisPerFrame, cpuMsPerFrame: idle.cpuMsPerFrame, gpuProcessCpuPct: p0 && p1 ? round(((p1.gpu - p0.gpu) / 10) * 100) : null, rendererCpuPct: p0 && p1 ? round(((p1.renderer - p0.renderer) / 10) * 100) : null }
  log(`  idle 10 s: ${idle.fps} frames/s rendered (${idle.frames} frames), ${idle.drawsPerFrame} draw calls and ${idle.trisPerFrame} triangles a frame, GPU process ${out.idle.gpuProcessCpuPct}% CPU, renderers ${out.idle.rendererCpuPct}%`)
  }
  // and again once the page has been left alone for 28 s (the repeat rooms' slow pulse rests after 20 s without input)
  if (want('rested')) {
  await sleep(want('idle') ? 14_000 : 24_000)
  const q0 = await processes(browser)
  await ev(() => window.__perf.start())
  await sleep(10_000)
  const rest = await ev(() => window.__perf.stop())
  const q1 = await processes(browser)
  out.idleRested = { fps: rest.fps, frames: rest.frames, rendererCpuPct: q0 && q1 ? round(((q1.renderer - q0.renderer) / 10) * 100) : null }
  log(`  idle 10 s, 28 s after the last input: ${rest.fps} frames/s rendered (${rest.frames} frames), renderers ${out.idleRested.rendererCpuPct}% CPU`)
  }

  // 2. floor switches: the longest main-thread task (CPU profile), long tasks, the worst frame gap
  const tabs = app.locator('[role=tablist]:not([hidden]) [role=tab]')
  const nTabs = await tabs.count()
  const cdp = await page.context().newCDPSession(app).catch(() => page.context().newCDPSession(page))
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
  const act = async (name, click, settleMs = 2600) => {
    await cdp.send('Profiler.start')
    await ev(() => window.__perf.start())
    await sleep(120)
    await click()
    await sleep(1500)
    const s = await ev(() => window.__perf.stop())
    const { profile } = await cdp.send('Profiler.stop')
    const r = readProfile(profile)
    const longTasks = s.long.filter((l) => l[0] === 'longtask').map((l) => l[2])
    const row = { name, longestTaskMs: r.longestTaskMs, busyMs: r.busyMs, longTasksOver50: longTasks, maxFrameGapMs: s.maxRafGap, frames: s.frames, top: r.top.slice(0, 8) }
    log(`  ${name}: longest task ${r.longestTaskMs} ms, busy ${r.busyMs} ms of 1500, worst frame gap ${s.maxRafGap} ms, long tasks ${JSON.stringify(longTasks)}`)
    await sleep(settleMs - 1500)
    return row
  }
  out.switches = []
  if (nTabs >= 3 && want('switch')) {
    const seq = [[1, 'Level 1 to Level 2 (first time)'], [2, 'Level 2 to Both floors (first time)'], [0, 'Both floors to Level 1'], [1, 'Level 1 to Level 2'], [0, 'Level 2 to Level 1'], [2, 'Level 1 to Both floors'], [1, 'Both floors to Level 2'], [0, 'Level 2 to Level 1 (again)']]
    for (const [i, name] of seq) out.switches.push(await act(name, () => tabs.nth(i).click()))
    out.switchWorst = { longestTaskMs: Math.max(...out.switches.map((s) => s.longestTaskMs)), maxFrameGapMs: Math.max(...out.switches.map((s) => s.maxFrameGapMs ?? 0)) }
    out.switchWarm = { longestTaskMs: Math.max(...out.switches.slice(2).map((s) => s.longestTaskMs)), maxFrameGapMs: Math.max(...out.switches.slice(2).map((s) => s.maxFrameGapMs ?? 0)) }
  }

  // 3. a room click and a hover sweep
  const point = (room) => ev((r) => window.__officeMapScreenPoint?.(r), room)
  const box = await app.locator('canvas').first().boundingBox()
  const pt = await point('l1-harbour')
  if (pt && want('room')) {
    out.roomClick = await act('Click a room (Harbour)', () => page.mouse.click(box.x + pt.x, box.y + pt.y))
    out.roomClose = await act('Close the room (Escape)', async () => {
      const close = app.locator('[data-testid="room-panel"] button[aria-label*="lose"]').first()
      if (await close.count()) await close.click()
      else await page.keyboard.press('Escape')
    })
  }
  // a repeat problem on two floors: the x-ray, where walls turn to glass
  const pill = app.locator('[data-testid="repeat-problems"][data-state="pill"]')
  if (want('insight') && (await pill.count())) {
    await pill.click()
    await sleep(2500)
  }
  const insight = app.locator('[data-testid="repeat-problems"] .insight').first()
  if (want('insight') && (await insight.count())) {
    out.insightOpen = await act('Open a repeat problem (first time)', () => insight.click(), 4500)
    out.insightClose = await act('Back to Level 1', () => tabs.nth(0).click())
    if (await app.locator('[data-testid="repeat-problems"] .insight').count()) {
      out.insightAgain = await act('Open a repeat problem (again)', () => app.locator('[data-testid="repeat-problems"] .insight').first().click(), 4500)
      await tabs.nth(0).click()
      await sleep(2500)
    }
  }
  await page.mouse.move(4, 4)
  await sleep(600)
  if (want('hover')) {
  await ev(() => window.__perf.start())
  for (let i = 0; i <= 120; i++) {
    await page.mouse.move(box.x + box.width * (0.25 + 0.5 * (i / 120)), box.y + box.height * (0.5 + 0.12 * Math.sin(i / 9)))
    await sleep(12)
  }
  await sleep(300)
  const hov = await ev(() => window.__perf.stop())
  out.hover = { fps: hov.fps, maxFrameGapMs: hov.maxRafGap, longTasks: hov.long.filter((l) => l[0] === 'longtask').map((l) => l[2]), cpuMsPerFrame: hov.cpuMsPerFrame }
  log(`  hover sweep: ${hov.fps} frames/s, worst frame gap ${hov.maxRafGap} ms, ${hov.cpuMsPerFrame} ms of script a frame`)
  await page.mouse.move(4, 4)
  await sleep(1500)
  }

  // 4. click to settled: when the picture stops changing after a floor switch
  out.settle = []
  if (nTabs >= 3 && want('settle')) {
    for (const [i, name] of [[1, 'Level 1 to Level 2'], [2, 'Level 2 to Both floors'], [0, 'Both floors to Level 1'], [1, 'Level 1 to Level 2 (again)'], [0, 'Level 2 to Level 1'], [2, 'Level 1 to Both floors']]) {
      await ev(() => window.__perf.start(true))
      await sleep(100)
      await tabs.nth(i).click()
      await sleep(3200)
      const s = await ev(() => window.__perf.stop())
      const ms = s.lastChange == null ? null : Math.round(s.lastChange - s.down)
      const stopped = s.lastFrame == null ? null : Math.round(s.lastFrame - s.down)
      const first = s.firstChange == null ? null : Math.round(s.firstChange - s.down)
      // when a tenth of what will change has changed: the moment the switch reads as under way
      const peak = Math.max(...s.ramp.map((r) => r[1]), 0)
      const under = (s.ramp.find((r) => r[1] >= peak * 0.25) ?? [null])[0]
      out.settle.push({ name, firstChangeMs: first, underWayMs: under, settledMs: ms, lastFrameMs: stopped, ramp: s.ramp })
      log(`  ${name}: first changed frame ${first} ms after the press, under way at ${under} ms, settled at ${ms} ms (last frame ${stopped} ms)`)
      log(`    frames after the press [ms, % of picture changed]: ${s.ramp.map((r) => r.join(':')).join('  ')}`)
      await sleep(600)
    }
  }

  // 5. orbit: drag the map round for 4 s
  if (want('orbit')) {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height * 0.55
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await ev(() => window.__perf.start())
  const t0 = Date.now()
  let k = 0
  while (Date.now() - t0 < 4000) {
    k++
    await page.mouse.move(cx + 260 * Math.sin(k / 55), cy + 50 * Math.sin(k / 31))
  }
  const orb = await ev(() => window.__perf.stop())
  await page.mouse.up()
  out.orbit = { fps: orb.fps, interval: orb.interval, drawsPerFrame: orb.drawsPerFrame, trisPerFrame: orb.trisPerFrame, cpuMsPerFrame: orb.cpuMsPerFrame, longTasks: orb.long.filter((l) => l[0] === 'longtask').map((l) => l[2]) }
  log(`  orbit 4 s: ${orb.fps} frames/s, frame interval p50 ${orb.interval.p50} / p95 ${orb.interval.p95} / max ${orb.interval.max} ms, ${orb.cpuMsPerFrame} ms of script a frame, ${orb.drawsPerFrame} draw calls, ${orb.trisPerFrame} triangles`)
  await page.mouse.move(4, 4)
  await sleep(2500)
  }

  // 6. hidden tab: nothing may draw (the page is told it is hidden; a real hidden tab also stops rAF itself)
  if (want('hidden')) {
  await ev(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  if (nTabs >= 3) await tabs.nth(1).click().catch(() => {})
  await ev(() => window.__perf.start())
  await sleep(4000)
  const hid = await ev(() => window.__perf.stop())
  out.hidden = { fps: hid.fps, frames: hid.frames }
  log(`  told it is hidden, then a floor click: ${hid.frames} frames in 4 s`)
  await ev(() => {
    delete document.hidden
    delete document.visibilityState
    document.dispatchEvent(new Event('visibilitychange'))
  })
  if (nTabs >= 3) await tabs.nth(0).click().catch(() => {})
  await sleep(2000)
  }
  await cdp.detach().catch(() => {})
  return out
}

export const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.wasm': 'application/wasm' }
function serve(dir) {
  return new Promise((done) => {
    const s = createServer((req, res) => {
      let p = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname))
      if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html')
      if (!existsSync(p)) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': MIME[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
    }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }))
  })
}

/** sizes of a build: what the page fetches before the map shows, and what it fetches later */
export function bundle(dir) {
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  const files = []
  const walk = (d) => {
    for (const f of readdirSyncSafe(d)) {
      const p = join(d, f)
      if (statSync(p).isDirectory()) walk(p)
      else files.push([p.slice(dir.length + 1), statSync(p).size])
    }
  }
  walk(dir)
  const kb = (n) => Math.round(n / 102.4) / 10
  const js = files.filter(([f]) => f.endsWith('.js'))
  const entry = js.filter(([f]) => html.includes(f.split('/').pop()))
  return {
    entryJsKb: kb(entry.reduce((s, [, n]) => s + n, 0)),
    allJsKb: kb(js.reduce((s, [, n]) => s + n, 0)),
    jsChunks: js.length,
    cssKb: kb(files.filter(([f]) => f.endsWith('.css')).reduce((s, [, n]) => s + n, 0)),
    texturesKb: kb(files.filter(([f]) => /\.(webp|png|jpg)$/.test(f)).reduce((s, [, n]) => s + n, 0)),
    totalKb: kb(files.reduce((s, [, n]) => s + n, 0)),
  }
}
import { readdirSync } from 'node:fs'
const readdirSyncSafe = (d) => readdirSync(d)

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]] : a), []))
  if (!args.dist && !args.url) {
    console.error('usage: perf.mjs --dist <built dir> | --url <url>  [--out file.json] [--label x] [--shots dir] [--uncapped] [--headed] [--dpr 2] [--size 1440x900]')
    process.exit(2)
  }
  const [width, height] = String(args.size ?? '1440x900').split('x').map(Number)
  const dpr = Number(args.dpr ?? 2)
  const server = args.dist ? await serve(resolve(args.dist)) : null
  // --query <a=b>: more of the address after ?standin (brief 44: cue=land:l2-bath plays an agent cue once the sample office is in)
  const url = args.url ?? `${server.url}?standin${args.query ? `&${args.query}` : ''}`
  const browser = await chromium.launch({ channel: 'chrome', headless: !args.headed, args: [...GPU_ARGS, ...(args.uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] })
  const out = { label: args.label ?? '', url: args.dist ? `${args.dist} ?standin` : url, at: new Date().toISOString(), chrome: browser.version(), viewport: `${width}x${height}@${dpr}x`, uncapped: !!args.uncapped }
  if (args.dist) out.bundle = bundle(resolve(args.dist))

  const open = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, ...opts })
    await ctx.addInitScript(PROBE)
    await ctx.addInitScript((q) => {
      window.__officeMapE2E = true
      if (q) window.__officeMapQuality = q // --quality mid|low|high: pin the map's quality step
    }, typeof args.quality === 'string' ? args.quality : '')
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log('  page error:', e.message.slice(0, 300)))
    page.on('console', (m) => m.type() === 'error' && console.log('  console error:', m.text().slice(0, 300)))
    let bytes = 0
    let requests = 0
    page.on('response', async (r) => {
      requests++
      bytes += Number((await r.allHeaders().catch(() => ({})))['content-length'] ?? 0)
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('canvas').first().waitFor({ timeout: 30_000 })
    await page.waitForFunction(() => window.__perf.firstDraw > 0, null, { timeout: 30_000 })
    await page.waitForTimeout(400)
    const load = await page.evaluate(() => ({ firstMapMs: Math.round(window.__perf.firstDraw), effectsChunkMs: Math.round(performance.getEntriesByType('resource').find((r) => /Effects-/.test(r.name))?.responseEnd ?? 0) || null, domContentLoadedMs: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd), jsHeapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }))
    return { ctx, page, load: { ...load, requests, transferredKb: Math.round(bytes / 1024) } }
  }
  const sample = async (page) => {
    const btn = page.getByRole('button', { name: 'Load sample office', exact: true })
    if (!(await btn.count())) return
    await btn.click()
    await page.locator('[data-testid="sample-office"][data-busy="idle"]:not([data-sample-count="0"])').waitFor({ timeout: 60_000 })
    await page.locator('[data-testid="sample-office"]').getByRole('button', { name: 'Dismiss', exact: true }).click({ timeout: 2000 }).catch(() => {})
  }

  console.log(`${out.label || 'run'}: ${out.url}, Chrome ${out.chrome}, ${out.viewport}${args.uncapped ? ', frame rate uncapped' : ''}`)
  if (!args.only || String(args.only).split(',').includes('load')) {
    // load: five cold loads, the median
    const loads = []
    for (let i = 0; i < 5; i++) {
      const { ctx, load } = await open()
      loads.push(load)
      await ctx.close()
    }
    loads.sort((a, b) => a.firstMapMs - b.firstMapMs)
    out.load = loads[2]
    console.log(`  load: first map drawn at ${out.load.firstMapMs} ms (five loads: ${loads.map((l) => l.firstMapMs).join(', ')}), ${out.load.requests} requests`)
  }
  if (args.only !== 'load') {
    const { ctx, page } = await open()
    await sample(page)
    await sleep(2500)
    Object.assign(out, await measure(page, page.mainFrame(), { browser, only: args.only }))
    await ctx.close()
  }
  if (args.shots) {
    const dir = resolve(String(args.shots))
    mkdirSync(dir, { recursive: true })
    // stills with motion reduced: nothing breathes or eases, so two builds can be compared pixel for pixel
    for (const [tag, opts, wait] of [['still', { reducedMotion: 'reduce' }, 1800], ['live', {}, 3200]]) {
      const { ctx, page } = await open(opts)
      await sample(page)
      await sleep(3000)
      const shot = async (n) => {
        await page.mouse.move(4, 4)
        await sleep(wait)
        await page.screenshot({ path: join(dir, `${tag}-${n}.png`) })
      }
      const tab = (name) => page.getByRole('tab', { name, exact: true }).click()
      await shot('1-level1')
      await tab('Level 2')
      await shot('2-level2')
      await tab('Both floors')
      await shot('3-both')
      const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
      if (await pill.count()) await pill.click()
      await sleep(800)
      const insight = page.locator('[data-testid="repeat-problems"] .insight').first()
      if (await insight.count()) {
        await insight.click()
        await sleep(2500)
        await shot('4-pipe')
      }
      await tab('Level 1')
      await sleep(1500)
      const box = await page.locator('canvas').first().boundingBox()
      const pt = await page.evaluate(() => window.__officeMapScreenPoint?.('l1-harbour'))
      if (pt) {
        await page.mouse.click(box.x + pt.x, box.y + pt.y)
        await shot('5-room')
      }
      await ctx.close()
    }
    console.log(`  shots in ${dir}`)
  }
  await browser.close()
  server?.close()
  if (args.out) {
    mkdirSync(resolve(String(args.out), '..'), { recursive: true })
    writeFileSync(resolve(String(args.out)), JSON.stringify(out, null, 2))
    console.log(`  wrote ${args.out}`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
