// Brief 15: local preview shots (vite dev server on :5191), for iterating between demo-site holds.
//   node app/proof/15-local.mjs <outDir> [--sw] [--w 1040] [--h 640] [--port 5191] [--uncapped]
// --uncapped lifts Chromium's 60 fps limit, so the in-app counter shows how much headroom there is.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
const dir = resolve(process.argv[2] ?? '/tmp/15-local')
mkdirSync(dir, { recursive: true })
const sw = process.argv.includes('--sw')
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d }
const browser = await chromium.launch(sw ? { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } : { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.argv.includes('--uncapped') ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] })
const ctx = await browser.newContext({ viewport: { width: arg('--w', 1040), height: arg('--h', 640) }, deviceScaleFactor: sw ? 1 : 2 })
await ctx.addInitScript(() => { window.__officeMapE2E = true; window.__officeMapQuality = 'high' })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error' || /fps/.test(m.text())) console.log('console:', m.text().slice(0, 200)) })
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
const port = arg('--port', 5191)
await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' })
await page.locator('canvas').first().waitFor()
await page.waitForTimeout(3500)
console.log('renderer:', await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' }))
const shot = (n) => page.screenshot({ path: resolve(dir, n + '.png') })
const tab = async (name) => { await page.getByRole('tab', { name, exact: true }).click(); await page.waitForTimeout(1400) }
await shot('1-level1')
await tab('Both floors'); await shot('2-both')
await tab('Level 2'); await shot('3-level2')
await tab('Level 1')
const row = page.locator('.queue li[data-pin="placed"]').first()
if (await row.count()) { await row.click(); await page.waitForTimeout(1500); await shot('4-selected') }
await page.waitForTimeout(2200)
console.log('fps:', await page.evaluate(() => window.__officeMapFps))
await browser.close()
