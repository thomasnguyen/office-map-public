// Brief 22: film what moves (stills can't show it) on the local preview, and tile the frames into strips.
//   node app/proof/22-film.mjs <outDir>
// Films: the first load (the model standing up, pins dropping), a floor switch, the both-floors lift and the pipe.
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
const dir = resolve(process.argv[2] ?? '/tmp/22-film')
mkdirSync(dir, { recursive: true })
const { createServer } = await import('vite')
const server = await createServer({ configFile: resolve(import.meta.dirname, '../static/office-map/vite.config.ts'), server: { port: 5223, strictPort: false }, logLevel: 'error' })
await server.listen()
const port = server.httpServer.address().port
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
// warm the dev server's module graph first, so the filmed load is the scene's own timing and not vite's
{
  const ctx = await browser.newContext({ viewport: { width: 1040, height: 684 } })
  const p = await ctx.newPage()
  await p.goto(`http://localhost:${port}/`)
  await p.locator('canvas').first().waitFor()
  await p.waitForTimeout(2500)
  await ctx.close()
}
async function film(name, run) {
  const ctx = await browser.newContext({ viewport: { width: 1040, height: 684 }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: 1040, height: 684 } } })
  await ctx.addInitScript(() => { window.__officeMapE2E = true; window.__officeMapQuality = 'high' })
  const page = await ctx.newPage()
  await run(page)
  await ctx.close()
  const raw = readdirSync(dir).find((f) => f.endsWith('.webm') && !f.startsWith('take-'))
  renameSync(resolve(dir, raw), resolve(dir, `take-${name}.webm`))
}
const strip = (name, ss, fps, tile) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(ss), '-i', resolve(dir, `take-${name}.webm`), '-vf', `crop=720:640:320:44,fps=${fps},scale=480:-1,tile=${tile}`, '-frames:v', '1', '-q:v', '4', resolve(dir, `strip-${name}.jpg`)])
await film('load', async (page) => {
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' })
  await page.locator('canvas').first().waitFor()
  await page.waitForTimeout(3200)
})
await film('switch', async (page) => {
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' })
  await page.locator('canvas').first().waitFor()
  await page.waitForTimeout(3000)
  await page.getByRole('tab', { name: 'Level 2', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('tab', { name: 'Both floors', exact: true }).click()
  await page.waitForTimeout(1800)
})
// the first 1.5 s of the load (the model standing up room by room, the pins dropping), and the floor switch
strip('load', 0.25, 8, '4x3')
strip('switch', 2.9, 6, '4x3')
console.log('films in', dir)
await browser.close()
await server.close()
