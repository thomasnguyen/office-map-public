// Brief 22: the six fixed views on the local preview (vite dev server), for iterating between demo-site holds.
// The local preview runs on the invented sample office in the browser: design work only, never proof of the real site.
//   node app/proof/22-local.mjs <outDir> [--port 5222] [--only level1,pipe] [--uncapped] [--look a|b|c]
// 1040x684 is the size of the app's frame in Jira at a 1440px window. --uncapped lifts Chromium's 60 fps limit, so
// the in-app counter shows headroom.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const dir = resolve(process.argv[2] ?? '/tmp/22-local')
mkdirSync(dir, { recursive: true })
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
// with no --port, the script runs its own vite dev server for as long as it shoots (other lanes' servers come and go)
let port = Number(arg('--port', 0))
let server = null
if (!port) {
  const { createServer } = await import('vite')
  server = await createServer({ configFile: resolve(import.meta.dirname, '../static/office-map/vite.config.ts'), server: { port: 5222, strictPort: false }, logLevel: 'error' })
  await server.listen()
  port = server.config.server.port ?? server.httpServer.address().port
  port = server.httpServer.address().port
}
const only = arg('--only', '')
const lookName = arg('--look', '')
const want = (n) => !only || only.split(',').includes(n)
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.argv.includes('--uncapped') ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] })

async function open(query, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  await ctx.addInitScript((l) => { window.__officeMapE2E = true; window.__officeMapQuality = 'high'; if (l) window.__officeMapLook = l }, lookName)
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 240)) })
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  await page.goto(`http://localhost:${port}/${query}`, { waitUntil: 'domcontentloaded' })
  await page.locator('canvas').first().waitFor()
  await page.waitForTimeout(3800)
  return { ctx, page }
}
const fps = async (page) => { await page.waitForTimeout(2300); return page.evaluate(() => window.__officeMapFps) }

if (['level1', 'level2', 'both', 'selected', 'pipe'].some(want)) {
  const { ctx, page } = await open('', 1040, 684)
  const shot = (n) => page.screenshot({ path: resolve(dir, n + '.png') })
  const tab = async (name) => { await page.getByRole('tab', { name, exact: true }).click(); await page.waitForTimeout(1700) }
  if (want('level1')) { await shot('1-level1'); console.log('fps level1:', await fps(page)) }
  if (want('level2')) { await tab('Level 2'); await shot('2-level2') }
  if (want('both')) { await tab('Both floors'); await shot('3-both'); console.log('fps both:', await fps(page)) }
  if (want('pipe')) {
    const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
    if (await pill.count()) await pill.click()
    await page.waitForTimeout(1200)
    await page.locator('[data-testid="repeat-problems"] .insight').first().click()
    await page.waitForTimeout(4200)
    await shot('4-pipe')
    console.log('fps pipe:', await fps(page))
    const back = page.getByRole('button', { name: /All repeat problems/ })
    if (await back.count()) await back.click()
    await page.waitForTimeout(600)
  }
  if (want('selected')) {
    await tab('Level 1')
    const head = page.locator('.queue .queue-head')
    if (!(await page.locator('.queue li[data-pin="placed"]').count()) && (await head.count())) await head.click()
    const row = page.locator('.queue li[data-pin="placed"]').filter({ hasText: 'Level 1' }).first()
    if (await row.count()) { await row.click(); await page.waitForTimeout(2200); await shot('5-selected'); console.log('fps selected:', await fps(page)) }
  }
  await ctx.close()
}
if (want('portal')) {
  const { ctx, page } = await open('?portal', 1000, 900)
  for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4]]) {
    const pt = await page.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), ['l1-harbour', fx, fz])
    if (!pt) break
    await page.locator('canvas').first().click({ position: pt })
    await page.waitForTimeout(1800)
    if (await page.locator('[data-testid="portal-where"][data-room]:not([data-room=""])').count()) break
  }
  const stage = page.locator('.scene-wrap').first()
  await stage.screenshot({ path: resolve(dir, '6-portal.png') })
  await ctx.close()
}
await browser.close()
await server?.close()
