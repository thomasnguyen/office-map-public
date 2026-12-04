// Brief 27: a floor switch as a strip of frames, so the motion can be judged without a video player.
//   node proof/27-filmstrip.mjs <dist dir or url> <out.jpg> [label]
// Real Chrome on the Mac's GPU, 1040 x 684 (the app's frame in Jira), the local stand-in with the sample office.
// Frames come from Chrome's screencast with their own timestamps; the strip shows the frame nearest each mark.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { GPU_ARGS } from '../e2e/perf.mjs'

const [src, outFile, label = ''] = process.argv.slice(2)
if (!src || !outFile) {
  console.error('usage: 27-filmstrip.mjs <dist dir | url> <out.jpg> [label]')
  process.exit(2)
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
let server = null
let url = src
if (!/^https?:/.test(src)) {
  const root = resolve(src)
  server = createServer((req, res) => {
    let f = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (!existsSync(f) || statSync(f).isDirectory()) f = join(root, 'index.html')
    res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' })
    res.end(readFileSync(f))
  })
  await new Promise((r) => server.listen(0, r))
  url = `http://localhost:${server.address().port}/?standin`
}
const MARKS = [0, 50, 100, 150, 200, 300, 400, 500, 700, 1000]
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS })
const page = await (await browser.newContext({ viewport: { width: 1040, height: 684 } })).newPage()
await page.goto(url)
await page.locator('canvas').first().waitFor()
await page.waitForTimeout(2500)
await page.getByRole('button', { name: 'Load sample office', exact: true }).click().catch(() => {})
await page.waitForTimeout(4000)
await page.evaluate(() => addEventListener('pointerdown', () => (window.__down = Date.now() / 1000), true))
const cdp = await page.context().newCDPSession(page)
let frames = []
cdp.on('Page.screencastFrame', (f) => {
  frames.push({ t: f.metadata.timestamp, data: f.data })
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
const rows = []
for (const [i, name] of [[1, 'Level 1 to Level 2'], [2, 'Level 2 to Both floors'], [0, 'Both floors to Level 1']]) {
  frames = []
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
  // keep the screencast fed before the click: it only sends a frame when the page paints
  await page.mouse.move(700 + i, 300)
  await page.waitForTimeout(150)
  await page.getByRole('tab').nth(i).click()
  await page.waitForTimeout(1500)
  await cdp.send('Page.stopScreencast')
  const down = await page.evaluate(() => window.__down)
  const after = frames.filter((f) => f.t >= down - 0.004)
  rows.push({
    name,
    painted: after.length,
    cells: MARKS.map((m) => {
      // the picture on screen at that moment: the last frame painted at or before the mark
      const f = [...frames].reverse().find((x) => (x.t - down) * 1000 <= m + 4) ?? frames[0]
      return { m, at: Math.round((f.t - down) * 1000), data: f.data }
    }),
  })
  console.log(`${label} ${name}: ${after.length} frames painted in the 1.5 s after the press`)
  await page.waitForTimeout(400)
}
const html = `<body style="margin:0;font:13px Inter,system-ui;background:#fff;color:#172b4d">${rows
  .map(
    (r) => `<div style="padding:10px 12px 4px"><b>${label ? label + ' · ' : ''}${r.name}</b> · ${r.painted} frames painted in the 1.5 s after the press (at rest, the repeat rooms' slow breath paints about 15 a second)</div>
<div style="display:flex;gap:4px;padding:0 12px 8px">${r.cells.map((c) => `<figure style="margin:0"><img src="data:image/jpeg;base64,${c.data}" style="width:300px;display:block"><figcaption style="padding:2px 0;color:#626f86">${c.m} ms</figcaption></figure>`).join('')}</div>`,
  )
  .join('')}</body>`
const sheet = await (await browser.newContext({ viewport: { width: 12 + MARKS.length * 304 + 12, height: 400 } })).newPage()
await sheet.setContent(html)
await sheet.screenshot({ path: resolve(outFile), fullPage: true, type: 'jpeg', quality: 78 })
console.log(`wrote ${outFile}`)
await browser.close()
server?.close()
