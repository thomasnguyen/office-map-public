// Brief 15: the same four views of the queue page on the demo site, before and after the scene polish.
//   node app/proof/15-shots.mjs <before|after> [--gpu] [--keep-sample]
// Loads the sample office if none is loaded, shoots Level 1, Both floors, Level 2 and a selected request,
// reads the in-app fps counter, then removes the sample office only if this run loaded it.
// --gpu runs Chromium on the Mac's GPU (Metal) instead of the software renderer, for a fair fps reading.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_AUTH, queuePageUrl } from '../e2e/lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const label = process.argv[2]
if (label !== 'before' && label !== 'after') throw new Error('usage: 15-shots.mjs <before|after> [--gpu]')
const gpu = process.argv.includes('--gpu')
const out = (name) => resolve(here, `15-${label}-${name}.png`)
const timeout = 90_000

const browser = await chromium.launch(
  gpu
    ? { headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
    : { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
)
const context = await browser.newContext({ storageState: DEFAULT_AUTH, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }) // at 2x, headless Chromium paints the cross-origin Forge frame at half size
await context.addInitScript(() => { window.__officeMapE2E = true })
const page = await context.newPage()
const sleep = (ms) => page.waitForTimeout(ms)
let app = null
let loaded = false
let code = 0
const log = []
const say = (s) => { console.log(s); log.push(s) }

async function frameWith(selector) {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    for (const f of page.frames()) if (await f.locator(selector).count().catch(() => 0)) return f
    await sleep(500)
  }
  throw new Error(`nothing matching ${selector}`)
}
const settle = (want) => app.waitForFunction((w) => {
  const p = document.querySelector('[data-testid="sample-office"]')
  const t = document.querySelector('[data-testid="data-source"]')
  if (!p || p.getAttribute('data-busy') !== 'idle') return false
  if (p.querySelector('.sample-msg.is-error')) return true
  return w === 'some' ? Number(t?.getAttribute('data-sample')) > 0 : Number(t?.getAttribute('data-sample')) === 0
}, want, { timeout: 240_000 })
async function floor(name) {
  await app.getByRole('tab', { name, exact: true }).click({ timeout: 10_000 })
  await sleep(2200)
}
const fps = async () => {
  await sleep(2300) // one full 2 s window of the in-app counter
  return app.evaluate(() => window.__officeMapFps)
}

try {
  await page.goto(queuePageUrl({ site: 'demo' }), { waitUntil: 'domcontentloaded', timeout })
  if (/id\.atlassian\.com|\/login/.test(page.url())) throw new Error('the saved session expired')
  app = await frameWith('[data-source="jira"], [data-source="sample"]')
  await app.locator('canvas').first().waitFor({ timeout })
  await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout })
  const panel = app.locator('[data-testid="sample-office"]')
  await panel.waitFor({ timeout: 20_000 })
  if (Number(await panel.getAttribute('data-sample-count')) > 0) say('a sample office was already loaded; using it and leaving it alone')
  else {
    await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
    loaded = true
    await settle('some')
    const err = panel.locator('.sample-msg.is-error span')
    if (await err.count()) throw new Error(`sample load: ${(await err.textContent()).trim()}`)
    say(`WROTE sample:load (${(await app.locator('[data-testid="data-source"]').textContent()).trim()})`)
  }
  await sleep(2500)
  const gl = await app.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl2')
    const e = c?.getExtension('WEBGL_debug_renderer_info')
    return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'
  })
  say(`renderer: ${gl}; viewport 1440x900 @1x`)

  await floor('Level 1')
  await page.screenshot({ path: out('level1') })
  say(`fps level 1: ${await fps()}`)
  await floor('Both floors')
  await page.screenshot({ path: out('both') })
  say(`fps both floors: ${await fps()}`)
  await floor('Level 2')
  await page.screenshot({ path: out('level2') })
  await floor('Level 1')
  const row = app.locator('.queue li[data-pin="placed"]').filter({ hasText: 'Level 1' }).first()
  const key = await row.getAttribute('data-key')
  await row.click()
  await sleep(2600)
  await page.screenshot({ path: out('selected') })
  say(`selected ${key}; fps close-up: ${await fps()}`)
} catch (e) {
  code = 1
  say(`FAIL ${e.message.split('\n')[0]}`)
  await page.screenshot({ path: out('fail') }).catch(() => {})
}

// remove only what this run loaded (from a fresh page: with a request selected, the list and its remove button are folded away)
if (loaded && !process.argv.includes('--keep-sample')) {
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout })
    app = await frameWith('[data-source="jira"], [data-source="sample"]')
    await app.locator('[data-testid="sample-office"][data-busy="idle"]').waitFor({ timeout: 60_000 })
    await sleep(1500)
    await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
    await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
    await settle('none')
    say(`WROTE sample:remove (${(await app.locator('[data-testid="data-source"]').textContent()).trim()})`)
  } catch (e) {
    code = 1
    say(`FAIL sample:remove ${e.message.split('\n')[0]} — run: node app/e2e/drive.mjs --site demo sample:remove`)
  }
}
writeFileSync(resolve(here, `15-${label}-run${gpu ? '-gpu' : ''}.log`), log.join('\n') + '\n')
await browser.close()
process.exit(code)
