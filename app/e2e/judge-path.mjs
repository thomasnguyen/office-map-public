// Walks the path a Codegeist judge takes after installing Office Map, with the owner's saved login:
// open the JSM queue page, wait for the 3D office inside the Forge iframe, switch floors, place an
// unplaced request on the map, then reload and check the pin is still there. Afterwards, pass or fail,
// it puts every listed request's officeMap.location back as it found it (old value, or no property).
// On Jira the pin is written to the request's officeMap.location issue property; outside Jira (the
// self-test) the app runs on sample data and keeps the spot in the browser.
// With --sample-office it then clicks "Load sample office", checks the sample requests arrive labelled
// as sample, clicks "Remove sample requests", confirms, and checks only those went: the project's other
// requests are the same before and after. This creates and deletes issues on the site.
// With --notes it walks room notes (e2e/notes-path.mjs): loads the sample office, resolves a sample
// request, saves and approves a room note, checks it on the room and on the help center form, then
// deletes that note and removes the sample office.
// With --rovo it walks the Office Map agent (e2e/agent-path.mjs): loads the sample office, asks the in-app
// chat panel the two judge questions, confirms "Add me" and raises one Sample: request (deleted by key after),
// asks the same two questions in Rovo chat (demo site only), then removes the sample office.
// With --portal it walks the help center instead (e2e/portal-path.mjs): raises a request through the
// map panel on the raise-request form, checks its spot is saved on the issue, and "Add me" on a
// duplicate it made for the purpose. Every request it raises says "Sample:" and is labelled
// office-map-sample; it deletes them (by key, from this run) and checks the project is as it was.
// With --space it checks the service space picker (brief 31) on the queue page: with nothing chosen, the prompt
// "Use this space for Office Map" and a click on it (the page's space, the prompt's request type); with one chosen,
// "Office Map uses <Space> · Change", Change and Cancel. Then the help center form: the map shows, as the chosen
// space. It writes only the app's own setting (KVS settings:space), never Jira data.
// With --tour it walks the first minute (brief 36, e2e/tour-path.mjs): from nothing chosen, one click on "Try it with
// sample data" chooses the space and loads the sample office, then the tour's five steps, each with a shot. It
// needs the page's space chosen and no sample office loaded, and leaves both as it found them.
// With --home it opens Apps › Office Map (brief 38) and checks what it lists. Reads only: it never creates a space.
// Writes numbered 1440x900 screenshots and summary.json to --out.
// Exits 1 on a console error from the app, a missing element or a login wall.
// Exits 0 with no shots if there's no saved login yet (run save-session.mjs first).
//
//   node app/e2e/judge-path.mjs --out <dir> [--site dev|demo] [--project FAC] [--url <page>]
//                               [--auth <file>] [--headed] [--strict] [--timeout <ms>] [--sample-office] [--portal] [--notes] [--rovo] [--space] [--tour] [--home] [--agent-places] [--agent-live] [--agent-beat]
//
// --strict also fails on console errors from Jira's own page, not only from the Office Map frame.
import { chromium, request } from 'playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs, queuePageUrl, appId, DEFAULT_AUTH, readLocation, restoreLocation, LOCATION_PROP } from './lib.mjs'
import { runPortal } from './portal-path.mjs'
import { runNotes } from './notes-path.mjs'
import { runAgent } from './agent-path.mjs'
import { runAgentPlaces } from './agent-places-path.mjs'
import { runTour } from './tour-path.mjs'

const args = parseArgs(process.argv.slice(2), {
  out: 'str', site: 'str', project: 'str', url: 'str', auth: 'str', headed: 'bool', strict: 'bool', timeout: 'str', 'sample-office': 'bool', portal: 'bool', notes: 'bool', rovo: 'bool', space: 'bool', tour: 'bool', home: 'bool', 'agent-places': 'bool', 'agent-live': 'bool', 'agent-beat': 'bool',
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
async function shot(name, note, target = page) {
  const file = `${String(++n).padStart(2, '0')}-${name}.png`
  await target.screenshot({ path: resolve(outDir, file) })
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
let sampleOffice = null
let portal = null
let portalOrigin = null
let notes = null
let agent = null
let agentPlaces = null
let agentLive = null
let space = null
let tour = null
let home = null

/** The first frame with `selector` in it (the Forge iframes load late). */
async function findFrameWith(selector) {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    for (const f of page.frames()) {
      if (await f.locator(selector).count().catch(() => 0)) {
        portalOrigin ??= new URL(f.url()).origin
        return f
      }
    }
    await page.waitForTimeout(500)
  }
  throw new Error(`nothing matching ${selector} in any frame after ${timeout} ms`)
}

if (args['agent-beat']) {
  // lane 46: the whole agent beat (drive.mjs agent:beat): the land on the open page, the note, "What's going on
  // upstairs?" and its tour, all with the request still there, so the chat's count and the pipe's must be one number;
  // then the request is deleted by key. Shots in <out>/46-beat/. e2e/agent-beat.mjs adds the lock and the census.
  console.log(`Judge path, the agent beat: ${new URL(target).origin}`)
  await step('agent-beat', async () => {
    const { execFileSync } = await import('node:child_process')
    const drive = new URL('./drive.mjs', import.meta.url).pathname
    const dir = resolve(outDir, '46-beat')
    const out = execFileSync(process.execPath, [drive, '--site', args.site ?? 'demo', '--project', args.project ?? 'FAC', '--auth', authFile, '--gpu', 'queue', 'wait:4000', `agent:beat:${dir}`], { encoding: 'utf8', timeout: 300_000 })
    console.log(out.trim())
    agentLive = JSON.parse(readFileSync(resolve(dir, 'live.json'), 'utf8'))
    if (agentLive.landedAfter == null || !agentLive.deleted) throw new Error('the request did not land on the open page, or was not deleted')
    if (agentLive.chatCount !== agentLive.pipeCount) throw new Error(`the chat says ${agentLive.chatCount}, the map ${agentLive.pipeCount}`)
  })
} else if (args['agent-live']) {
  // lane 45: the queue page already open, a plain-text Sample request lands on it with no reload, its card shows the
  // agent's note, and "What's going on upstairs?" tours the rooms. drive.mjs does the steps (agent:live, ask:), one
  // browser; the request is deleted by key. Load the sample office first for the repeat-problem note.
  console.log(`Judge path, new agent pins land live: ${new URL(target).origin}`)
  await step('agent-live', async () => {
    const { execFileSync } = await import('node:child_process')
    const drive = new URL('./drive.mjs', import.meta.url).pathname
    const live = resolve(outDir, '45-live')
    const shots = [600, 1500, 1500, 1500].flatMap((ms, i) => [`wait:${ms}`, `shot:${resolve(outDir, `45-tour-${i + 1}.png`)}`])
    const out = execFileSync(process.execPath, [drive, '--site', args.site ?? 'demo', '--project', args.project ?? 'FAC', '--auth', authFile, '--gpu', 'queue', 'wait:4000', `agent:live:${live}`, "ask:What's_going_on_upstairs?", ...shots], { encoding: 'utf8', timeout: 300_000 })
    console.log(out.trim())
    agentLive = JSON.parse(readFileSync(resolve(live, 'live.json'), 'utf8'))
    if (agentLive.landedAfter == null || !agentLive.deleted) throw new Error('the request did not land on the open page, or was not deleted')
  })
} else if (args['agent-places']) {
  // brief 43: a plain-text Sample request, no map spot; the create trigger's agent pins it (e2e/agent-places-path.mjs).
  // Load the sample office first (drive.mjs sample:load) for the repeat-problem note.
  console.log(`Judge path, the agent places a request: ${new URL(target).origin}`)
  await step('agent-places', async () => {
    agentPlaces = await runAgentPlaces({ origin: new URL(target).origin, authFile, project: args.project ?? 'FAC' })
    if (agentPlaces.location?.placedBy !== 'agent') throw new Error(`not placed by the agent (${agentPlaces.seconds ?? 'no'} spot)`)
  })
} else if (args.rovo) {
  console.log(`Judge path, Office Map agent (chat panel and Rovo): ${new URL(target).origin}`)
  agent = await runAgent({
    page, context, step, shot, timeout, authFile, queueUrl: target, findFrame: findFrameWith, log: (m) => console.log(m),
    origin: new URL(target).origin, outDir,
  })
} else if (args.space) {
  console.log(`Judge path, service space picker: ${new URL(target).origin}`)
  space = {}
  await step('space-queue-page', async () => {
    await page.goto(target, { waitUntil: 'domcontentloaded', timeout })
    app = await findFrameWith('[data-testid="space-prompt"], [data-testid="space-link"]')
    await app.locator('canvas').first().waitFor({ timeout })
    await page.waitForTimeout(2500)
  }) &&
  await step('space-choose', async () => {
    const prompt = app.locator('[data-testid="space-prompt"]')
    const link = app.locator('[data-testid="space-link"]')
    if (await prompt.count()) {
      space.before = 'nothing chosen'
      await shot('space-prompt', `nothing chosen yet: "${(await prompt.textContent()).replace(/\s+/g, ' ').trim()}"`)
      space.requestType = await prompt.getByLabel('Request type for new requests').evaluate((el) => el.selectedOptions[0]?.textContent ?? '')
      await prompt.getByRole('button', { name: 'Use this space for Office Map', exact: true }).click()
      await link.waitFor({ timeout: 30_000 })
      await page.waitForTimeout(800)
    } else space.before = 'already chosen'
    space.link = (await link.textContent()).replace(/\s+/g, ' ').trim()
    space.projectKey = await link.getAttribute('data-space')
    await shot('space-chosen', `"${space.link}"`)
    await link.getByRole('button', { name: 'Change', exact: true }).click()
    await prompt.waitFor({ timeout: 10_000 })
    await page.waitForTimeout(500)
    await shot('space-change', `Change: "${(await prompt.textContent()).replace(/\s+/g, ' ').trim()}"`)
    await prompt.getByRole('button', { name: 'Cancel', exact: true }).click()
    await link.waitFor({ timeout: 10_000 })
  }) &&
  await step('space-help-center', async () => {
    const api = await request.newContext({ baseURL: new URL(target).origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json' } })
    const sd = (await (await api.get('/rest/servicedeskapi/servicedesk?limit=100')).json()).values.find((v) => v.projectKey === space.projectKey)
    const types = (await (await api.get(`/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)).json()).values
    await api.dispose()
    const rt = types.find((t) => t.name === space.requestType) ?? types.find((t) => /maintenance/i.test(t.name)) ?? types[0]
    await page.goto(`${new URL(target).origin}/servicedesk/customer/portal/${sd.id}`, { waitUntil: 'domcontentloaded', timeout })
    await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 15_000 }).catch(() => {})
    const tile = page.getByRole('link', { name: rt.name, exact: true }).filter({ visible: true }).first()
    await tile.waitFor({ timeout })
    await page.waitForTimeout(1500)
    await tile.click()
    await page.waitForURL(/\/create\/\d+/, { timeout })
    await page.waitForTimeout(2000)
    await page.mouse.wheel(0, 1500)
    const panel = await findFrameWith('[data-testid="portal-panel"][data-show="yes"]')
    await panel.locator('canvas').first().waitFor({ timeout })
    await (await panel.frameElement()).scrollIntoViewIfNeeded()
    await page.waitForTimeout(2500)
    space.helpCenter = await panel.evaluate(() => document.documentElement.dataset.officeMapSpace ?? '?')
    if (space.helpCenter !== 'chosen') throw new Error(`the help center panel shows, but not as the chosen space (${space.helpCenter})`)
    await shot('space-help-center', `help center ${sd.id}, "${rt.name}": the map panel shows as the space Office Map uses`)
  })
} else if (args.home) {
  // brief 38: Apps › Office Map. Reads only: it never clicks "Create a Facilities space for me".
  const q = new URL(target).pathname.match(/\/queues\/apps\/([0-9a-f-]{36})\/([0-9a-f-]{36})/)
  const homePage = q ? `${new URL(target).origin}/jira/apps/${q[1]}/${q[2]}` : `${new URL(target).origin}${new URL(target).pathname}?home`
  console.log(`Judge path, Apps › Office Map: ${new URL(target).origin}`)
  await step('home-page', async () => {
    await page.goto(homePage, { waitUntil: 'domcontentloaded', timeout })
    app = await findFrameWith('[data-testid="office-map-home"]:not([data-state="loading"])')
    await app.locator('canvas').first().waitFor({ timeout })
    await page.waitForTimeout(3500)
    const root = app.locator('[data-testid="office-map-home"]')
    home = {
      state: await root.getAttribute('data-state'),
      chosen: await root.getAttribute('data-chosen'),
      spaces: await app.locator('.home-spaces li').evaluateAll((lis) => lis.map((li) => ({ key: li.getAttribute('data-space'), name: li.querySelector('.home-space b')?.textContent.trim(), chosen: li.getAttribute('data-chosen') === 'yes' }))),
      createOffered: (await app.locator('[data-testid="home-create"]').count()) > 0,
    }
    if (home.state === 'error') throw new Error(`the page says: ${(await app.locator('[data-testid="home-error"]').textContent()).trim()}`)
    if (home.state === 'list' && !home.spaces.length) throw new Error('the list is empty')
    if (home.state !== 'viewer' && !home.createOffered) throw new Error('an admin isn\'t offered "Create a Facilities space for me"')
    console.log(`  Apps › Office Map: ${home.state}; ${home.spaces.map((s) => `${s.name} (${s.key})${s.chosen ? ' [chosen]' : ''}`).join(', ') || 'no service spaces'}`)
    await shot('home', `Apps › Office Map: ${home.state}, ${home.spaces.length} service space(s)${home.chosen ? `, Office Map uses ${home.chosen}` : ''}`)
  })
} else if (args.tour) {
  console.log(`Judge path, the one-click start and the tour: ${new URL(target).origin}`)
  await context.addInitScript(() => { window.__officeMapE2E = true })
  tour = await runTour({
    page, context, step, shot, timeout, queueUrl: target, findFrame: findFrameWith, log: (m) => console.log(m), projectKey: args.project ?? 'FAC',
  })
} else if (args.notes) {
  console.log(`Judge path, room notes: ${new URL(target).origin}`)
  await context.addInitScript(() => { window.__officeMapE2E = true })
  notes = await runNotes({
    page, context, step, shot, timeout, authFile, queueUrl: target, findFrame: findFrameWith, log: (m) => console.log(m),
    origin: new URL(target).origin, projectKey: args.project ?? 'FAC',
  })
} else if (args.portal) {
  console.log(`Judge path, help center: ${new URL(target).origin}`)
  // turns on the map's screen probe (window.__officeMapScreenPoint) in every frame, for this run only
  await context.addInitScript(() => { window.__officeMapE2E = true })
  portal = await runPortal({
    page, context, step, shot, timeout, authFile, appId: appId(), queueUrl: target, findFrame: findFrameWith, log: (m) => console.log(m),
    origin: new URL(target).origin, projectKey: args.project ?? 'FAC',
  })
} else {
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
await placeAndRestore() &&
(!args['sample-office'] || await loadAndUndoSample())
}

/** The data tag's numbers and the keys of the real (not sample) requests in the queue right now. */
async function snapshot() {
  const tag = app.locator('[data-testid="data-source"]')
  const panel = app.locator('[data-testid="sample-office"]')
  const realKeys = await app.locator('.queue li').evaluateAll((lis) =>
    lis.filter((li) => !li.querySelector('.sample-tag')).map((li) => li.getAttribute('data-key')).sort())
  const sampleRows = await app.locator('.queue li:has(.sample-tag)').count()
  const total = Number(await tag.getAttribute('data-count'))
  const sample = Number(await tag.getAttribute('data-sample'))
  return { total, sample, real: total - sample, recorded: Number(await panel.getAttribute('data-sample-count')), realKeys, sampleRows, text: (await tag.textContent()).trim() }
}

/** Wait for the sample panel to finish whatever it's doing, then for the tag to show `sample` sample requests. */
async function settle(sample) {
  await app.waitForFunction((want) => {
    const p = document.querySelector('[data-testid="sample-office"]')
    const t = document.querySelector('[data-testid="data-source"]')
    if (!p || p.getAttribute('data-busy') !== 'idle') return false
    if (p.querySelector('.sample-msg.is-error')) return true // shown below as the failure
    return t && t.getAttribute('data-source') === 'jira' &&
      (want === null ? Number(t.getAttribute('data-sample')) > 0 : Number(t.getAttribute('data-sample')) === want)
  }, sample, { timeout: Math.max(timeout, 180_000) })
  const err = app.locator('[data-testid="sample-office"] .sample-msg.is-error span')
  if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
}

/** "Load sample office", look, "Remove sample requests", confirm, check only the sample went. */
async function loadAndUndoSample() {
  sampleOffice = {}
  const panel = app.locator('[data-testid="sample-office"]')
  const ok = await step('load-sample-office', async () => {
    await panel.waitFor({ timeout: 20_000 })
    if (Number(await panel.getAttribute('data-sample-count')) > 0) {
      throw new Error(`the project already has ${await panel.getAttribute('data-sample-count')} sample requests from Office Map; remove them in the app first`)
    }
    // the history toggle isn't on: the queue lists open requests, so compare open real requests by key
    sampleOffice.before = await snapshot()
    await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
    await settle(null)
    sampleOffice.loaded = await snapshot()
    sampleOffice.loadMessage = (await panel.locator('.sample-msg span').textContent().catch(() => '')).trim()
    const { before, loaded } = sampleOffice
    if (loaded.real !== before.real) throw new Error(`real requests went from ${before.real} to ${loaded.real} while loading`)
    if (loaded.sample !== loaded.recorded) throw new Error(`${loaded.sample} sample requests on the map but ${loaded.recorded} recorded`)
    if (JSON.stringify(loaded.realKeys) !== JSON.stringify(before.realKeys)) throw new Error('the open real requests changed while loading')
    // every sample row says so, in its tag and its summary
    const unlabelled = await app.locator('.queue li:has(.sample-tag) .summary').evaluateAll((els) => els.filter((e) => !e.textContent.startsWith('Sample: ')).length)
    if (unlabelled) throw new Error(`${unlabelled} sample rows without "Sample:" in the summary`)
    console.log(`  loaded: ${loaded.sample} sample requests next to ${loaded.real} others. ${sampleOffice.loadMessage}`)
    await page.waitForTimeout(2500) // let the pins drop
    await shot('sample-loaded', `"Load sample office": ${loaded.text}`)
    await app.getByRole('tab', { name: 'Both floors', exact: true }).click({ timeout: 10_000 })
    await page.waitForTimeout(2000)
    await shot('sample-both-floors', 'the sample office, both floors')
    await app.getByRole('tab', { name: 'Level 1', exact: true }).click({ timeout: 10_000 })
  })
  if (!ok) return false
  return step('undo-sample-office', async () => {
    await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
    const dialog = app.getByRole('alertdialog')
    await dialog.waitFor({ timeout: 10_000 })
    await shot('confirm-remove', `asks first: "${(await dialog.locator('#sample-confirm-q').textContent()).trim()}"`)
    await dialog.getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
    await settle(0)
    sampleOffice.after = await snapshot()
    sampleOffice.undoMessage = (await panel.locator('.sample-msg span').textContent().catch(() => '')).trim()
    const { before, after } = sampleOffice
    if (after.recorded !== 0) throw new Error(`${after.recorded} sample requests still recorded after undo`)
    if (after.real !== before.real) throw new Error(`real requests went from ${before.real} to ${after.real} after undo`)
    if (JSON.stringify(after.realKeys) !== JSON.stringify(before.realKeys)) throw new Error(`open real requests changed: ${before.realKeys} -> ${after.realKeys}`)
    console.log(`  removed: ${sampleOffice.undoMessage} ${after.real} other requests, same as before.`)
    await page.waitForTimeout(1500)
    await shot('sample-removed', `after undo: ${after.text}`)
  })
}

/**
 * placeAndReload, leaving the site as it found it: read every listed request's officeMap.location first
 * (any element with data-key, so it doesn't depend on the queue's markup), and afterwards, pass or fail,
 * put back any that changed: the old value, or no property if there wasn't one. Jira only.
 */
async function placeAndRestore() {
  const onJira = (await app.locator('[data-source]').first().getAttribute('data-source')) === 'jira'
  if (!onJira) return placeAndReload()
  const api = await request.newContext({ baseURL: new URL(target).origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json' } })
  const saved = new Map()
  try {
    const keys = [...new Set(await app.locator('[data-key]').evaluateAll((els) => els.map((e) => e.getAttribute('data-key'))))]
    for (const k of keys) saved.set(k, await readLocation(api, k))
  } catch (e) {
    failures.push({ step: 'read-locations', error: e.message })
    console.error(`FAIL read-locations: ${e.message}; not placing, since it couldn't be put back`)
    await api.dispose()
    return false
  }
  console.log(`  read ${LOCATION_PROP} on ${saved.size} listed requests, to put back after`)
  try {
    return await placeAndReload()
  } finally {
    const restored = []
    for (const [k, was] of saved) {
      try {
        const now = await readLocation(api, k)
        if (now.present === was.present && JSON.stringify(now.value) === JSON.stringify(was.value)) continue
        const msg = await restoreLocation(api, k, was)
        restored.push({ key: k, before: was.present ? was.value : null, after: now.present ? now.value : null })
        console.log(`  ${msg}`)
      } catch (e) {
        failures.push({ step: 'restore-location', error: `${k}: ${e.message}` })
        console.error(`FAIL restore-location ${k}: ${e.message}`)
      }
    }
    if (placed && typeof placed === 'object') placed.restored = restored
    else placed = { restored }
    await api.dispose()
  }
}

/**
 * Inside Jira's narrow frame the request list steps aside while a room panel is open, and placing a pin
 * opens its room. The list's own button brings it back, so the row can be read again.
 */
async function showList() {
  const back = app.getByRole('button', { name: 'Show open requests', exact: true })
  if (!(await back.count())) return
  await back.click()
  await app.locator('.queue li').first().waitFor({ timeout: 10_000 })
}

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
      await page.waitForTimeout(500) // the room panel opens and the list steps aside
      await showList()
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
const appOrigin = app ? new URL(app.url()).origin : portalOrigin
const fromApp = (e) => appOrigin && (e.url.startsWith(appOrigin) || (e.kind === 'exception' && e.text.includes(appOrigin)) ||
  (failedBy.has(e.url) && failedBy.get(e.url) === app))
const blocking = errors.filter((e) => args.strict || fromApp(e) || (app && app === page.mainFrame()))
const hostNoise = errors.filter((e) => !blocking.includes(e))

const summary = {
  target, finishedAt: new Date().toISOString(), appFrame: app ? app.url() : null, fps, source, sourceText, placed, sampleOffice, portal, notes, agent, agentPlaces, agentLive, space, tour, home,
  shots, failures, appConsoleErrors: blocking, hostPageConsoleErrors: hostNoise.length,
}
writeFileSync(resolve(outDir, 'summary.json'), JSON.stringify(summary, null, 2))
await browser.close()

for (const e of blocking) console.error(`console ${e.kind}: ${e.text.split('\n')[0]}  (${e.url || 'no url'})`)
if (hostNoise.length) console.log(`(${hostNoise.length} console errors from the host page outside Office Map, not counted. --strict fails on them.)`)
const ok = failures.length === 0 && blocking.length === 0
console.log(`${ok ? 'PASS' : 'FAIL'}: ${shots.length} screenshots in ${outDir}, ${failures.length} failed steps, ${blocking.length} failing console errors`)
process.exit(ok ? 0 : 1)
