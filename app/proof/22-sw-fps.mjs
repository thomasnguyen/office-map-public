import { chromium } from 'playwright'
import { resolve } from 'node:path'
const { createServer } = await import('vite')
const server = await createServer({ configFile: resolve(process.argv[2], 'static/office-map/vite.config.ts'), server: { port: 5224, strictPort: false }, logLevel: 'error' })
await server.listen()
const port = server.httpServer.address().port
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const page = await (await browser.newContext({ viewport: { width: 1040, height: 684 } })).newPage()
await page.goto(`http://localhost:${port}/`)
await page.locator('canvas').first().waitFor()
for (let i = 0; i < 4; i++) { await page.waitForTimeout(2500); console.log('software renderer fps:', await page.evaluate(() => window.__officeMapFps)) }
await page.screenshot({ path: '/tmp/22-sw.png' })
await browser.close(); await server.close()
