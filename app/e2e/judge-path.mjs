// Walks the path a Codegeist judge takes after installing Office Map, with the owner's saved login:
// open the JSM queue page, wait for the 3D office inside the Forge iframe, switch floors, place an
// unplaced request on the map, then reload and check the pin is still there.
// On Jira the pin is written to the request's officeMap.location issue property; outside Jira (the
// self-test) the app runs on sample data and keeps the spot in the browser.
// Writes numbered 1440x900 screenshots and summary.json to --out.
// Exits 1 on a console error from the app, a missing element or a login wall.
// Exits 0 with no shots if there's no saved login yet (run save-session.mjs first).
//
//   node app/e2e/judge-path.mjs --out <dir> [--site dev|demo] [--project FAC] [--url <page>]
//                               [--auth <file>] [--headed] [--strict] [--timeout <ms>]
//
// --strict also fails on console errors from Jira's own page, not only from the Office Map frame.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs, queuePageUrl, DEFAULT_AUTH } from './lib.mjs'

const args = parseArgs(process.argv.slice(2), {
  out: 'str', site: 'str', project: 'str', url: 'str', auth: 'str', headed: 'bool', strict: 'bool', timeout: 'str',
})
if (!args.out) { console.error('usage: judge-path.mjs --out <dir> [--site dev|demo]'); process.exit(2) }
const outDir = resolve(args.out)
const authFile = args.auth ?? DEFAULT_AUTH
const timeout = Number(args.timeout ?? 90_000)
const target = queuePageUrl(args)

if (!existsSync(authFile)) {
  console.log(`No saved login at ${authFile}; skipping the judge path (no screenshots).`)
  console.log(`Log in once with: node app/e2e/save-session.mjs --site ${args.site ?? 'dev'}`)
  process.exit(0)
}

mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({
  headless: !args.headed,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'], // WebGL without a GPU in headless runs
}).catch((e) => {
  console.error(`Could not start Chromium: ${e.message.split('\n')[0]}`)
  console.error('Install it with: (cd app && npx playwright install chromium chromium-headless-shell)')
  process.exit(1)
})
const context = await browser.newContext({ storageState: authFile, viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

/** Every console error and uncaught exception, with the URL it came from, sorted out at the end. */
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push({ kind: 'console', text: m.text(), url: m.location().url || '' })
})
// weberror, not pageerror: it carries the throwing script's URL, so a throw of a non-Error (a string,
// a rejected promise) from the Office Map frame is still matched to the app origin.
context.on('weberror', (w) => {
  const e = w.error()
  errors.push({ kind: 'exception', text: String(e?.stack || e?.message || e), url: w.location()?.url || '' })
})
/** Failed requests and the frame that made them. Chromium logs "Failed to load resource" with the
 *  resource's URL as the location, which can be on another origin than the frame that asked for it. */
const failedBy = new Map()
const noteFailed = (req) => { try { failedBy.set(req.url(), req.frame()) } catch { /* service worker request */ } }
page.on('response', (r) => { if (r.status() >= 400) noteFailed(r.request()) })
page.on('requestfailed', noteFailed)

const shots = []
const failures = []
let n = 0
async function shot(name, note) {
  const file = `${String(++n).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: resolve(outDir, file) })
  shots.push({ file, note })
  console.log(`  ${file}  ${note}`)
}
async function step(name, fn) {
  try { await fn() } catch (e) {
    failures.push({ step: name, error: e.message.split('\n')[0] })
    console.error(`FAIL ${name}: ${e.message.split('\n')[0]}`)
    await page.screenshot({ path: resolve(outDir, `fail-${name}.png`) }).catch(() => {})
    return false
  }
  return true
}

/** The frame that holds Office Map's WebGL canvas: the Forge Custom UI iframe on Jira, the page itself locally. */
async function findAppFrame() {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    for (const f of page.frames()) {
      if (await f.locator('canvas').first().isVisible().catch(() => false)) return f
    }
    await page.waitForTimeout(500)
  }
  throw new Error(`no visible 3D canvas in any frame after ${timeout} ms`)
}

let app = null
let fps = null
let source = null
let sourceText = null
let placed = null
console.log(`Judge path: ${target}`)
await step('open-queue-page', async () => {
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout })
  const host = new URL(page.url()).hostname
  if (/(^|\.)id\.atlassian\.com$/.test(host) || /\/login/.test(new URL(page.url()).pathname)) {
    throw new Error(`landed on a login page (${host}); the saved session has expired, run save-session.mjs again`)
  }
}) &&
await step('office-map-renders', async () => {
  app = await findAppFrame()
  const tabs = app.getByRole('tab')
  await tabs.first().waitFor({ timeout })
  // the tag says where the pins come from: Jira's requests, or sample data (never mixed up)
  await app.locator('[data-source="jira"], [data-source="sample"]').first().waitFor({ timeout })
  source = await app.locator('[data-testid="data-source"]').getAttribute('data-source')
  sourceText = (await app.locator('[data-testid="data-source"]').textContent()).trim()
  console.log(`  data: ${sourceText}`)
  // the fps counter fills in after its first 2 s window: proof the render loop is running
  await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout })
  fps = await app.evaluate(() => window.__officeMapFps)
  await shot('queue-page-office-map', `Office Map on the queue page, Level 1, ${fps} fps`)
}) &&
await (async () => {
  for (const [label, name] of [['Level 2', 'level-2'], ['Both floors', 'both-floors'], ['Level 1', 'back-to-level-1']]) {
    const ok = await step(name, async () => {
      const tab = app.getByRole('tab', { name: label, exact: true })
      await tab.click({ timeout: 10_000 })
      await app.waitForFunction((l) => [...document.querySelectorAll('[role=tab]')]
        .some((t) => t.textContent.trim() === l && t.getAttribute('aria-selected') === 'true'), label, { timeout: 10_000 })
      await page.waitForTimeout(1500) // let the floor animation settle
      await shot(name, `clicked "${label}"`)
    })
    if (!ok) return false
  }
  return true
})() &&
await placeAndReload()

/** "Place on map" on the first request without a spot, click the floor, wait for the save, reload, check. */
async function placeAndReload() {
  const row = app.locator('.queue li[data-pin="none"]').filter({ has: app.getByRole('button', { name: 'Place on map' }) }).first()
  if (!(await row.count())) {
    console.log('  place-a-pin: skipped, every open request already has a spot')
    placed = { skipped: 'every open request already has a spot' }
    return true
  }
  const key = await row.getAttribute('data-key')
  const placedRow = app.locator(`.queue li[data-key="${key}"]`)
  const ok = await step('place-a-pin', async () => {
    await row.getByRole('button', { name: 'Place on map' }).click({ timeout: 10_000 })
    await app.getByRole('status').filter({ hasText: `Click where ${key} is` }).waitFor({ timeout: 10_000 })
    await page.waitForTimeout(800) // the banner fades in
    await shot('placing', `"Place on map" on ${key}: the map asks where it is`)
    // the middle of the free part of the map is Level 1's open office; try a few nearby points in
    // case a pin or label sits on the first one
    const canvas = app.locator('canvas').first()
    const box = await canvas.boundingBox()
    for (const [dx, dy] of [[0, 0], [-50, 40], [60, -30], [-90, -50], [40, 70]]) {
      await canvas.click({ position: { x: box.width / 2 + dx, y: box.height / 2 + dy } })
      if (await placedRow.getAttribute('data-pin') !== 'none') break
    }
    // "saving" while the issue property is written; "placed" once Jira said yes
    await app.waitForFunction((k) => document.querySelector(`.queue li[data-key="${k}"]`)?.getAttribute('data-pin') === 'placed', key, { timeout: 20_000 })
    const where = (await placedRow.locator('.where').textContent()).trim()
    placed = { key, where }
    await page.waitForTimeout(1200) // let the pin drop
    await shot('pin-placed', `${key} placed in ${where}`)
  })
  if (!ok) return false
  return step('pin-survives-reload', async () => {
    await page.reload({ waitUntil: 'domcontentloaded', timeout })
    app = await findAppFrame()
    await app.locator('[data-source="jira"], [data-source="sample"]').first().waitFor({ timeout })
    const row2 = app.locator(`.queue li[data-key="${key}"]`)
    await row2.waitFor({ timeout })
    const pin = await row2.getAttribute('data-pin')
    const where = (await row2.locator('.where').textContent()).trim()
    if (pin !== 'placed' || where !== placed.where) throw new Error(`after reload ${key} shows "${where}" (${pin}), expected "${placed.where}"`)
    placed.afterReload = where
    await page.waitForTimeout(1500)
    await shot('after-reload', `reloaded: ${key} is still in ${where}`)
  })
}

// Sort errors: the app's own frame (or everything with --strict) fails the run; Jira's own noise is listed.
const appOrigin = app ? new URL(app.url()).origin : null
const fromApp = (e) => appOrigin && (e.url.startsWith(appOrigin) || (e.kind === 'exception' && e.text.includes(appOrigin)) ||
  (failedBy.has(e.url) && failedBy.get(e.url) === app))
const blocking = errors.filter((e) => args.strict || fromApp(e) || (app && app === page.mainFrame()))
const hostNoise = errors.filter((e) => !blocking.includes(e))

const summary = {
  target, finishedAt: new Date().toISOString(), appFrame: app ? app.url() : null, fps, source, sourceText, placed,
  shots, failures, appConsoleErrors: blocking, hostPageConsoleErrors: hostNoise.length,
}
writeFileSync(resolve(outDir, 'summary.json'), JSON.stringify(summary, null, 2))
await browser.close()

for (const e of blocking) console.error(`console ${e.kind}: ${e.text.split('\n')[0]}  (${e.url || 'no url'})`)
if (hostNoise.length) console.log(`(${hostNoise.length} console errors from the host page outside Office Map, not counted. --strict fails on them.)`)
const ok = failures.length === 0 && blocking.length === 0
console.log(`${ok ? 'PASS' : 'FAIL'}: ${shots.length} screenshots in ${outDir}, ${failures.length} failed steps, ${blocking.length} failing console errors`)
process.exit(ok ? 0 : 1)
