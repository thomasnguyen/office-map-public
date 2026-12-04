// Brief 22: the fixed set of six real-site views, shot the same way every round, on the demo site (FAC).
//   node app/proof/22-shots.mjs <round-name> [--expect maquette-1] [--keep-sample] [--skip-portal]
// --expect waits (reloading, up to 5 minutes) until the page serves the build whose scene carries that data-model
// mark: a deploy takes a couple of minutes to reach the site.
// Writes app/proof/22-<round-name>/: full-page shots (full-*.png), the same shots cropped to the Office Map
// frame (map-*.png, what the critic scores), and run.log with the fps readings.
// Views: Level 1, Level 2, both floors, the stacked pair (pipe), a selected request, the help-center map.
// Loads the sample office only if none is loaded, and removes it at the end only if this run loaded it.
// Headless Chromium on the Mac's GPU (Metal) at 1x, 1440x900: what a person's browser draws.
import { chromium, request } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_AUTH, queuePageUrl } from '../e2e/lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const round = process.argv[2]
if (!round || round.startsWith('--')) throw new Error('usage: 22-shots.mjs <round-name> [--keep-sample] [--skip-portal]')
const dir = resolve(here, `22-${round}`)
mkdirSync(dir, { recursive: true })
const timeout = 90_000

const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ storageState: DEFAULT_AUTH, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }) // at 2x, headless Chromium paints the cross-origin Forge frame at half size
await context.addInitScript(() => { window.__officeMapE2E = true })
const page = await context.newPage()
const sleep = (ms) => page.waitForTimeout(ms)
const queueUrl = queuePageUrl({ site: 'demo' })
const origin = new URL(queueUrl).origin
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
// "loaded" is read off the sample panel's own count, not the list: Jira's search can lag minutes behind a create,
// and round 7's first try timed out waiting for the list while 25 requests it had made sat on the site
const settle = (want) => app.waitForFunction((w) => {
  const p = document.querySelector('[data-testid="sample-office"]')
  if (!p || p.getAttribute('data-busy') !== 'idle') return false
  if (p.querySelector('.sample-msg.is-error')) return true
  const n = Number(p.getAttribute('data-sample-count'))
  return w === 'some' ? n > 0 : n === 0
}, want, { timeout: 240_000 })
async function floor(name) {
  await app.getByRole('tab', { name, exact: true }).click({ timeout: 10_000 })
  await sleep(2400)
}
const fps = async () => {
  await sleep(2300) // one full 2 s window of the in-app counter
  return app.evaluate(() => window.__officeMapFps)
}
/** the full page, and the same picture cropped to the Office Map frame (the app's own box inside its iframe, without the blank strip Jira leaves under it) */
async function shoot(name) {
  await page.screenshot({ path: resolve(dir, `full-${name}.png`) })
  const inner = await app.locator('.app, [data-testid="portal-panel"]').first().boundingBox().catch(() => null)
  const box = inner ?? (await (await app.frameElement()).boundingBox())
  const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.min(box.width, 1440 - Math.max(0, box.x)), height: Math.min(box.height, 900 - Math.max(0, box.y)) }
  await page.screenshot({ path: resolve(dir, `map-${name}.png`), clip })
}
async function openQueue() {
  await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
  if (/id\.atlassian\.com|\/login/.test(page.url())) throw new Error('the saved session expired')
  app = await frameWith('[data-source="jira"], [data-source="sample"]')
  await app.locator('canvas').first().waitFor({ timeout })
  await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout })
}

const expect = process.argv.includes('--expect') ? process.argv[process.argv.indexOf('--expect') + 1] : null
try {
  await openQueue()
  if (expect) {
    const until = Date.now() + 5 * 60_000
    for (;;) {
      const got = await app.locator('.scene-wrap').first().getAttribute('data-model').catch(() => null)
      if (got === expect) break
      if (Date.now() > until) throw new Error(`the site still serves model "${got}", not "${expect}"`)
      await sleep(12_000)
      await openQueue()
    }
    say(`build on the site: ${expect}`)
  }
  const panel = app.locator('[data-testid="sample-office"]')
  await panel.waitFor({ timeout: 20_000 })
  if (Number(await panel.getAttribute('data-sample-count')) > 0) say('a sample office was already loaded; using it and leaving it alone')
  else {
    await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
    await settle('some')
    const err = panel.locator('.sample-msg.is-error span')
    if (await err.count()) throw new Error(`sample load: ${(await err.textContent()).trim()}`)
    loaded = true
    // give the list up to two minutes to show them (the pins come from the list), reloading to ask again
    for (let i = 0; i < 8 && !(Number(await app.locator('[data-testid="data-source"]').getAttribute('data-sample')) > 0); i++) {
      await sleep(15_000)
      await openQueue()
    }
    say(`WROTE sample:load (${(await app.locator('[data-testid="data-source"]').textContent()).trim()})`)
  }
  await sleep(2500)
  const gl = await app.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl2')
    const e = c?.getExtension('WEBGL_debug_renderer_info')
    return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'
  })
  say(`renderer: ${gl}; viewport 1440x900 @1x; canvas ${await app.evaluate(() => { const c = document.querySelector('canvas'); return `${c.width}x${c.height} for ${c.clientWidth}x${c.clientHeight} css px` })}`)

  await floor('Level 1')
  await shoot('1-level1')
  say(`fps level 1: ${await fps()}`)
  await floor('Level 2')
  await shoot('2-level2')
  say(`fps level 2: ${await fps()}`)
  await floor('Both floors')
  await shoot('3-both-floors')
  say(`fps both floors: ${await fps()}`)

  // the stacked pair: Repeat problems, the first one (Level 2 Bathrooms over Level 1 Bathrooms)
  const rp = app.locator('[data-testid="repeat-problems"]')
  if ((await rp.getAttribute('data-state')) === 'pill') await rp.click()
  await app.locator('[data-testid="repeat-problems"]:not([data-state="pill"])').waitFor({ timeout: 10_000 })
  await sleep(1200)
  const first = app.locator('[data-testid="repeat-problems"] .insight').first()
  say(`pipe view: ${(await first.locator('.ins-h').textContent()).trim()}`)
  await first.click()
  await sleep(5200)
  await shoot('4-stacked-pair')
  say(`fps stacked pair: ${await fps()}`)

  // a selected request on Level 1, from the list
  await page.reload({ waitUntil: 'domcontentloaded', timeout })
  await openQueue()
  await sleep(2500)
  const row = app.locator('.queue li[data-pin="placed"]').filter({ hasText: 'Level 1' }).first()
  const key = await row.getAttribute('data-key')
  await row.click()
  await sleep(3200)
  await shoot('5-selected-request')
  say(`selected ${key}; fps close-up: ${await fps()}`)
} catch (e) {
  code = 1
  say(`FAIL ${e.message.split('\n')[0]}`)
  await page.screenshot({ path: resolve(dir, 'fail.png') }).catch(() => {})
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

// the help-center map: the "Report a maintenance issue" form, a room picked on the map. The form is never sent.
if (!process.argv.includes('--skip-portal')) {
  try {
    const api = await request.newContext({ baseURL: origin, storageState: DEFAULT_AUTH, extraHTTPHeaders: { Accept: 'application/json' } })
    const sds = await (await api.get('/rest/servicedeskapi/servicedesk?limit=100')).json()
    const sd = sds.values.find((v) => v.projectKey === 'FAC')
    const types = await (await api.get(`/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)).json()
    const rt = types.values.find((t) => t.name === 'Report a maintenance issue') ?? types.values[0]
    await page.goto(`${origin}/servicedesk/customer/portal/${sd.id}`, { waitUntil: 'domcontentloaded', timeout })
    await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 8_000 }).catch(() => {})
    const tile = page.getByRole('link', { name: rt.name, exact: true }).filter({ visible: true }).first()
    await tile.waitFor({ timeout })
    await sleep(1500)
    await tile.click()
    await page.waitForURL(/\/create\/\d+/, { timeout })
    await sleep(2000)
    await page.mouse.wheel(0, 1500)
    app = await frameWith('[data-testid="portal-panel"][data-show="yes"]')
    await app.locator('canvas').first().waitFor({ timeout })
    const el = await app.frameElement()
    await el.scrollIntoViewIfNeeded()
    await sleep(2500)
    const canvas = app.locator('canvas').first()
    const whereEl = app.locator('[data-testid="portal-where"]')
    for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.25, 0.3]]) {
      const pt = await app.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), ['l1-harbour', fx, fz])
      if (!pt) break
      await canvas.click({ position: pt })
      await sleep(700)
      if ((await whereEl.getAttribute('data-room')) === 'l1-harbour') break
    }
    await el.evaluate((f) => { const y = f.getBoundingClientRect().top; let n = f.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n ?? document.scrollingElement).scrollBy(0, y - 48) })
    await sleep(2200)
    await shoot('6-help-center')
    say(`help center: ${(await whereEl.textContent().catch(() => '')).trim().slice(0, 60)}; fps ${await fps()}`)
    await api.dispose()
  } catch (e) {
    code = 1
    say(`FAIL help center ${e.message.split('\n')[0]}`)
    await page.screenshot({ path: resolve(dir, 'fail-portal.png') }).catch(() => {})
  }
}
writeFileSync(resolve(dir, 'run.log'), log.join('\n') + '\n')
await browser.close()
process.exit(code)
