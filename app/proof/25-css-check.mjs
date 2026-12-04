// screenshots of the guide, the portal panel and the queue page, to prove a CSS deletion changed nothing
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
for (const [name, q, w, h] of [['guide', 'guide', 1100, 900], ['guide-narrow', 'guide', 700, 900], ['portal', 'portal', 1000, 900], ['queue', 'standin', 1040, 684]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto(`http://localhost:5193/?${q}`)
  await page.locator('canvas').first().waitFor({ timeout: 30000 })
  await page.waitForTimeout(3000)
  // the 3D canvas is not what the CSS decides: hide it, compare the chrome
  await page.addStyleTag({ content: 'canvas, .label-layer { visibility: hidden !important } *, *::before, *::after { animation: none !important; transition: none !important }' })
  await page.waitForTimeout(300)
  const buf = await page.screenshot({ fullPage: true, path: `${process.argv[2]}-${name}.png` })
  console.log(name, createHash('sha1').update(buf).digest('hex').slice(0, 12))
  await page.close()
}
await browser.close()
