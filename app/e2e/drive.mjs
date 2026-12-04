// Drive Office Map on the real site with named actions, chained in one browser session, using the
// owner's saved login (factory/state/auth.json, written by save-session.mjs). For agents and humans who
// need to get to a screen fast. See docs/feature-map.md for what each action shows.
//
//   node app/e2e/drive.mjs [--site demo|dev] [--project FAC] [--headed] [--gpu] [--timeout ms] [--width px] [--url page] [--restore] [--force] <action> ...
// --url with the local preview (http://localhost:5191/?standin) dry-runs a chain on the stand-in, off the site;
// --width 1040 makes that page as narrow as the app's frame in Jira.
//
// Actions (run left to right):
//   queue                   open the JSM queue page and wait for the 3D office
//   list                    print the queue's rows: key, pin, where, sample or not, and whether it has a place button
//   floor:<1|2|both>        click the floor tab (queue page or portal panel, whichever is open)
//   place:<KEY>@<roomId>    WRITES: "Place on map" on KEY, click the middle of roomId, wait for the save.
//                           On a request that isn't sample it refuses unless you pass --restore (puts
//                           officeMap.location back as found when the run ends, pass or fail) or --force
//                           (leaves the new spot there, with a warning)
//   sample:load             WRITES: "Load sample office" (labelled Sample: / office-map-sample)
//   sample:remove           WRITES: "Remove sample requests", confirm (deletes only the app's sample requests)
//   portal                  open the help center's "Report a maintenance issue" form, wait for the map panel
//   room:<roomId>           click that room on the map: the room panel on the queue page, the pin on the portal panel
//   note:make               WRITES: resolve the open sample request in Harbour (or the first placed one), approve the drafted
//                           room note. Sample requests only. The note is deleted again by note:remove, or on a failure.
//   note:remove             WRITES: delete the note this session's note:make saved (by id, from the room panel)
//   guide                   open the Confluence office guide page (app/proof/10-page-url.txt) and wait for the macro
//   repeat[:<n>]            queue page: open "Repeat problems"; with n, pick the nth one (a stacked pair opens Both floors)
//   kind:<category>         portal: pick a category chip (plumbing, hvac, electrical, ...) and wait for the duplicate check
//   addme                   WRITES: portal, after kind: click "Add me to <KEY>" on the duplicate (sample requests only),
//                           wait for "You're now a request participant", check with the REST API. sample:remove
//                           deletes the request, and the participant with it.
//   automation              open the space's Automation list, find "Office Map agent: note on new requests", print its state
//   shot:<file.png>         screenshot the page
//   wait:<ms>               wait
//   nav                     press "[": fold (or unfold) Jira's own sidebar, so the app gets the width
//   top                     scroll the page so the Office Map frame sits near the top
//
// Nothing is ever sent from the portal form. Exits 1 on the first failed action.
import { chromium, request } from 'playwright'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { queuePageUrl, DEFAULT_AUTH, readLocation, restoreLocation, LOCATION_PROP } from './lib.mjs'

const CATEGORY_LABELS = { hvac: 'Heating & cooling', plumbing: 'Plumbing', electrical: 'Electrical', cleaning: 'Cleaning', av: 'AV & screens', furniture: 'Furniture', other: 'Other' }
export const AUTOMATION_RULE = 'Office Map agent: note on new requests'
const FLOOR_TABS = { 1: 'Level 1', 2: 'Level 2', both: 'Both floors' }

/** Split argv into flags and actions. Exported for the unit check. */
export function parseCli(argv) {
  const flags = { site: 'demo', project: 'FAC', headed: false, restore: false, force: false, timeout: 90_000, auth: DEFAULT_AUTH }
  const actions = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--headed') flags.headed = true
    else if (a === '--gpu') flags.gpu = true
    else if (a === '--restore') flags.restore = true
    else if (a === '--force') flags.force = true
    else if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split('=', 2)
      if (!['site', 'project', 'timeout', 'auth', 'url', 'width'].includes(k)) throw new Error(`unknown flag ${a}`)
      flags[k] = inline ?? argv[++i]
    } else actions.push(parseAction(a))
  }
  flags.timeout = Number(flags.timeout)
  return { flags, actions }
}

export function parseAction(s) {
  const i = s.indexOf(':')
  const name = i === -1 ? s : s.slice(0, i)
  const arg = i === -1 ? '' : s.slice(i + 1)
  switch (name) {
    case 'queue': case 'portal': case 'list': case 'automation': case 'nav': case 'top': case 'addme': return { name }
    case 'floor':
      if (!(arg in FLOOR_TABS)) throw new Error(`floor:<1|2|both>, got ${s}`)
      return { name, floor: arg }
    case 'place': {
      const m = arg.match(/^([A-Z][A-Z0-9]*-\d+)@([a-z0-9-]+)$/)
      if (!m) throw new Error(`place:<KEY>@<roomId>, got ${s}`)
      return { name, key: m[1], room: m[2] }
    }
    case 'sample':
      if (arg !== 'load' && arg !== 'remove') throw new Error(`sample:load or sample:remove, got ${s}`)
      return { name, op: arg }
    case 'room':
      if (!/^l[12]-[a-z-]+$/.test(arg)) throw new Error(`room:<roomId> like l1-kitchen, got ${s}`)
      return { name, room: arg }
    case 'note':
      if (arg !== 'make' && arg !== 'remove') throw new Error(`note:make or note:remove, got ${s}`)
      return { name, op: arg }
    case 'guide': return { name }
    case 'repeat':
      if (arg && !/^[1-9]$/.test(arg)) throw new Error(`repeat or repeat:<1-9>, got ${s}`)
      return { name, n: arg ? Number(arg) : 0 }
    case 'kind':
      if (!(arg in CATEGORY_LABELS)) throw new Error(`kind:<${Object.keys(CATEGORY_LABELS).join('|')}>, got ${s}`)
      return { name, kind: arg }
    case 'shot':
      if (!arg) throw new Error('shot:<file.png>')
      return { name, file: resolve(arg) }
    case 'wait':
      if (!/^\d+$/.test(arg)) throw new Error(`wait:<ms>, got ${s}`)
      return { name, ms: Number(arg) }
    default: throw new Error(`unknown action ${s}`)
  }
}

async function main() {
  const { flags, actions } = parseCli(process.argv.slice(2))
  if (!actions.length) { console.error('usage: drive.mjs [--site demo|dev] <action> ... (see the top of the file)'); process.exit(2) }
  if (!existsSync(flags.auth)) { console.error(`No saved login at ${flags.auth}. Run: node app/e2e/save-session.mjs --site ${flags.site}`); process.exit(2) }
  const queueUrl = queuePageUrl(flags)
  const origin = new URL(queueUrl).origin
  const timeout = flags.timeout

  // --gpu: headless Chromium on the Mac's GPU (Metal), for shots and fps as a person's browser draws them
  const browser = await chromium.launch(flags.gpu
    ? { headless: !flags.headed, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
    : { headless: !flags.headed, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const context = await browser.newContext({ storageState: flags.auth, viewport: { width: Number(flags.width ?? 1440), height: 900 } })
  await context.addInitScript(() => { window.__officeMapE2E = true }) // the map's screen probe, for room clicks
  const page = await context.newPage()
  let api = null
  let where = null // 'queue' | 'portal'
  let app = null // the Office Map frame on the current screen
  const toRestore = [] // [key, saved officeMap.location], put back when the run ends
  let note = null // { id, room, key }: the room note this session saved with note:make, until note:remove

  const sleep = (ms) => page.waitForTimeout(ms)
  async function frameWith(selector) {
    const until = Date.now() + timeout
    while (Date.now() < until) {
      for (const f of page.frames()) if (await f.locator(selector).count().catch(() => 0)) return f
      await sleep(500)
    }
    throw new Error(`nothing matching ${selector} in any frame after ${timeout} ms`)
  }
  function checkLogin() {
    const u = new URL(page.url())
    if (/(^|\.)id\.atlassian\.com$/.test(u.hostname) || /\/login/.test(u.pathname)) throw new Error('landed on a login page: the saved session expired, run save-session.mjs again')
  }
  async function apiContext() {
    api ??= await request.newContext({ baseURL: origin, storageState: flags.auth, extraHTTPHeaders: { Accept: 'application/json' } })
    return api
  }
  async function getJson(path) {
    await apiContext()
    const res = await api.get(path)
    if (!res.ok()) throw new Error(`GET ${path} -> HTTP ${res.status()}`)
    return res.json()
  }
  async function needQueue() { if (where !== 'queue') await run({ name: 'queue' }) }
  /** inside Jira's frame the request list steps aside while "Repeat problems" is open: bring it back */
  async function showList() {
    await needQueue()
    if (await app.locator('.queue.collapsed').count()) {
      await app.locator('.queue .queue-head').click()
      await app.locator('.queue:not(.collapsed)').waitFor({ timeout: 10_000 })
      await sleep(800)
    }
  }
  async function clickRoom(room, banner) {
    const canvas = app.locator('canvas').first()
    for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.25, 0.3]]) {
      const pt = await app.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), [room, fx, fz])
      if (!pt) throw new Error(`no screen point for ${room} (unknown room, or the map has no probe)`)
      await canvas.click({ position: pt })
      await sleep(500)
      if (await banner()) return
    }
    throw new Error(`clicked ${room} four times and it didn't take`)
  }

  async function run(a) {
    switch (a.name) {
      case 'queue': {
        await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        app = await frameWith('[data-source="jira"], [data-source="sample"]')
        await app.locator('canvas').first().waitFor({ timeout })
        await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout })
        const tag = app.locator('[data-testid="data-source"]')
        where = 'queue'
        return `queue page: ${(await tag.textContent()).trim()}`
      }
      case 'list': {
        await showList()
        const rows = await app.locator('.queue li').evaluateAll((lis) => lis.map((li) => [
          li.getAttribute('data-key'), li.getAttribute('data-pin'), li.querySelector('.where')?.textContent.trim(),
          li.querySelector('.sample-tag') ? 'sample' : 'real', li.querySelector('button.place')?.textContent.trim() ?? '',
        ].join('\t')))
        return `list: ${rows.length} rows\n${rows.join('\n')}`
      }
      case 'floor': {
        if (!app) await needQueue()
        const label = FLOOR_TABS[a.floor]
        await app.getByRole('tab', { name: label, exact: true }).click({ timeout: 10_000 })
        await app.waitForFunction((l) => [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === l && t.getAttribute('aria-selected') === 'true'), label, { timeout: 10_000 })
        await sleep(1500) // the floor animation
        return `floor: ${label}`
      }
      case 'place': {
        await showList()
        const row = app.locator(`.queue li[data-key="${a.key}"]`)
        await row.waitFor({ timeout: 20_000 })
        const before = (await row.locator('.where').textContent()).trim()
        const btn = row.locator('button.place')
        if (!(await btn.count())) throw new Error(`${a.key} has no "Place on map" button (already pinned, or resolved)`)
        const isSample = (await row.locator('.sample-tag').count()) > 0 && /^Sample: /.test((await row.locator('.summary').textContent().catch(() => '')).trim())
        if (!isSample && !flags.restore && !flags.force) {
          throw new Error(`${a.key} is a real request, not a sample one; pass --restore to put its ${LOCATION_PROP} back when the run ends, or --force to leave the new spot there`)
        }
        if (flags.restore) {
          const saved = await readLocation(await apiContext(), a.key)
          if (!toRestore.some(([k]) => k === a.key)) toRestore.push([a.key, saved])
          if (!isSample) console.log(`warn ${a.key} is a real request; its ${LOCATION_PROP} (${saved.present ? JSON.stringify(saved.value) : 'none'}) goes back when the run ends`)
        } else if (!isSample) {
          console.log(`warn ${a.key} is a real request; --force leaves the new spot on it`)
        }
        await run({ name: 'floor', floor: a.room.startsWith('l2-') ? '2' : '1' })
        await btn.click()
        await app.getByRole('status').filter({ hasText: `Click where ${a.key} is` }).waitFor({ timeout: 10_000 })
        await sleep(800)
        await clickRoom(a.room, async () => (await row.getAttribute('data-pin')) !== 'none' || !(await app.getByRole('status').filter({ hasText: 'Click where' }).count()))
        await app.waitForFunction((k) => document.querySelector(`.queue li[data-key="${k}"]`)?.getAttribute('data-pin') === 'placed', a.key, { timeout: 20_000 })
        const after = (await row.locator('.where').textContent()).trim()
        return `WROTE ${a.key} officeMap.location: "${before}" -> "${after}" (undo: DELETE /rest/api/3/issue/${a.key}/properties/officeMap.location)`
      }
      case 'sample': {
        await showList()
        const panel = app.locator('[data-testid="sample-office"]')
        await panel.waitFor({ timeout: 20_000 })
        const settle = (want) => app.waitForFunction((w) => {
          const p = document.querySelector('[data-testid="sample-office"]')
          const t = document.querySelector('[data-testid="data-source"]')
          if (!p || p.getAttribute('data-busy') !== 'idle') return false
          if (p.querySelector('.sample-msg.is-error')) return true
          return w === 'some' ? Number(t?.getAttribute('data-sample')) > 0 : Number(t?.getAttribute('data-sample')) === 0
        }, want, { timeout: Math.max(timeout, 180_000) })
        if (a.op === 'load') {
          if (Number(await panel.getAttribute('data-sample-count')) > 0) throw new Error('a sample office is already loaded; sample:remove first')
          await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
          await settle('some')
        } else {
          const n = Number(await panel.getAttribute('data-sample-count'))
          if (!n) return 'sample:remove: nothing to remove'
          await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
          await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
          await settle('none')
        }
        const err = panel.locator('.sample-msg.is-error span')
        if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
        const msg = (await panel.locator('.sample-msg span').textContent().catch(() => '')).trim()
        // the message is in the line this prints; put it away so later shots show the list, not the receipt
        await panel.getByRole('button', { name: 'Dismiss', exact: true }).click({ timeout: 3000 }).catch(() => {})
        return `WROTE sample:${a.op}: ${msg} (${(await app.locator('[data-testid="data-source"]').textContent()).trim()})`
      }
      case 'portal': {
        const sds = await getJson('/rest/servicedeskapi/servicedesk?limit=100')
        const sd = sds.values.find((v) => v.projectKey === flags.project)
        if (!sd) throw new Error(`no help center for ${flags.project}`)
        const types = await getJson(`/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)
        const rt = types.values.find((t) => t.name === 'Report a maintenance issue') ?? types.values[0]
        // the help center, then the tile (as judge-path --portal does): the form's Forge panel loads that way
        await page.goto(`${origin}/servicedesk/customer/portal/${sd.id}`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 15_000 }).catch(() => {}) // cookie banner
        const tile = page.getByRole('link', { name: rt.name, exact: true }).filter({ visible: true }).first()
        await tile.waitFor({ timeout })
        await sleep(1500)
        await tile.click()
        await page.waitForURL(/\/create\/\d+/, { timeout })
        await sleep(2000)
        await page.mouse.wheel(0, 1500) // the panel sits below the fold; Forge may load it only once it's near view
        app =await frameWith('[data-testid="portal-panel"][data-show="yes"]')
        await app.locator('canvas').first().waitFor({ timeout })
        await (await app.frameElement()).scrollIntoViewIfNeeded()
        await sleep(2500)
        where = 'portal'
        return `portal: "${rt.name}" form on help center ${sd.id}, map panel showing`
      }
      case 'note': {
        if (a.op === 'remove') {
          if (!note) return 'note:remove: this session saved no note'
          // from the room panel, without a reload when the queue page is already up
          if (where !== 'queue') await run({ name: 'queue' })
          const shown = () => app.locator(`[data-testid="room-note"][data-note="${note.id}"]`).count()
          if (!(await shown())) await run({ name: 'room', room: note.room })
          for (let i = 0; i < 20 && !(await shown()); i++) await sleep(500) // notes load after the requests
          const card = app.locator(`[data-testid="room-note"][data-note="${note.id}"]`)
          await card.getByRole('button', { name: 'Delete', exact: true }).click({ timeout: 10_000 })
          await card.waitFor({ state: 'detached', timeout: 30_000 })
          const gone = note
          note = null
          return `WROTE note:remove: deleted room note ${gone.id} from ${gone.room} (${gone.key} stays resolved until sample:remove)`
        }
        await showList()
        // only ever a request "Load sample office" made, open and on the map; Harbour's first, so the note matches the prototype
        const rows = app.locator('.queue li[data-pin="placed"]:has(.sample-tag):not(.is-done)')
        const harbour = rows.filter({ has: app.locator('.where', { hasText: 'Harbour' }) }).first()
        const row = (await harbour.count()) ? harbour : rows.first()
        if (!(await row.count())) throw new Error('no open sample request on the map; sample:load first')
        const key = await row.getAttribute('data-key')
        await row.scrollIntoViewIfNeeded()
        await row.click()
        const panel = app.locator('[data-testid="room-panel"]')
        await panel.waitFor({ timeout: 10_000 })
        const room = await panel.getAttribute('data-room')
        await sleep(1500)
        await panel.locator(`.card[data-key="${key}"] .resolve-btn`).click({ timeout: 10_000 })
        const dialog = app.locator('[data-testid="resolve-dialog"]')
        await dialog.locator('textarea').first().fill('Sample: Ask building management to check the shared air zone. Harbour and Summit are on one zone, so Harbour runs cold on busy mornings; resetting the thermostat does not stick.')
        await dialog.getByRole('button', { name: 'Resolve', exact: true }).click()
        await app.locator('[data-testid="resolve-dialog"][data-step="note"], [data-testid="resolve-dialog"] [role="alert"]').first().waitFor({ timeout: 60_000 })
        const err = dialog.locator('[role="alert"]')
        if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
        await sleep(600)
        await dialog.getByRole('button', { name: 'Approve and save', exact: true }).click()
        const card = app.locator('[data-testid="room-panel"] [data-testid="room-note"][data-approved="yes"]').first()
        await card.waitFor({ timeout: 30_000 })
        note = { id: await card.getAttribute('data-note'), room, key }
        await sleep(1500)
        return `WROTE note:make: resolved ${key} and approved room note ${note.id} on ${room}`
      }
      case 'guide': {
        const file = resolve(dirname(new URL(import.meta.url).pathname), '..', 'proof', '10-page-url.txt')
        if (!existsSync(file)) throw new Error(`no ${file}; run node e2e/confluence-guide.mjs once to make the page`)
        const url = readFileSync(file, 'utf8').trim()
        if (new URL(url).origin !== origin) throw new Error(`the guide page in ${file} is on another site`)
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        app = await frameWith('[data-testid="office-guide"]')
        await app.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 60_000 })
        await app.locator('canvas').first().waitFor({ timeout })
        await (await app.frameElement()).scrollIntoViewIfNeeded()
        await sleep(6000) // the scene settles, the notes load
        where = 'guide'
        return `guide: ${(await app.locator('[data-testid="data-source"]').textContent()).trim()}; known issues: ${(await app.locator('[data-testid="known-issues"] .rnote').count())} room notes`
      }
      case 'repeat': {
        await needQueue()
        const box = app.locator('[data-testid="repeat-problems"]')
        if (!(await box.count())) throw new Error('no repeat problems on the map (needs 3+ requests of one kind in one room within 90 days; sample:load has some)')
        // with a room panel open the list stays a pill (one supporting panel at a time): close the panel first
        const close = app.locator('[data-testid="room-panel"] button.close')
        if (await close.count()) { await close.click(); await sleep(600) }
        if ((await box.getAttribute('data-state')) === 'pill') await box.click()
        await app.locator('[data-testid="repeat-problems"]:not([data-state="pill"])').waitFor({ timeout: 10_000 })
        const titles = await app.locator('[data-testid="repeat-problems"] .insight .ins-h').allTextContents()
        if (!a.n) {
          await sleep(3500) // the camera pulls back to clear the list
          return `repeat: ${titles.length} listed: ${titles.join('; ')}`
        }
        const item = app.locator('[data-testid="repeat-problems"] .insight').nth(a.n - 1)
        if (!(await item.count())) throw new Error(`repeat:${a.n}: only ${titles.length} listed`)
        await item.click()
        await sleep(5000) // the floors lift, the pins land and the count ticks up
        const state = await app.locator('[data-testid="repeat-problems"]').getAttribute('data-state').catch(() => null)
        return `repeat:${a.n}: ${titles[a.n - 1]} (${state === 'focused' ? 'both floors, the stacked pair' : 'its room panel'})`
      }
      case 'room': {
        if (where === 'queue') {
          await run({ name: 'floor', floor: a.room.startsWith('l2-') ? '2' : '1' })
          const panel = app.locator(`[data-testid="room-panel"][data-room="${a.room}"]`)
          await clickRoom(a.room, async () => (await panel.count()) > 0)
          await sleep(1800) // the camera move
          return `room: ${(await panel.locator('h2').textContent()).trim()} panel open`
        }
        if (where !== 'portal') await run({ name: 'portal' })
        const whereEl = app.locator('[data-testid="portal-where"]')
        await clickRoom(a.room, async () => (await whereEl.getAttribute('data-room')) === a.room)
        return `room: ${(await whereEl.locator('b').textContent().catch(() => a.room)).trim()}`
      }
      case 'kind': {
        if (where !== 'portal') throw new Error('kind: needs portal first')
        await app.getByRole('radio', { name: CATEGORY_LABELS[a.kind] }).click({ timeout: 10_000 })
        const panel = app.locator('[data-testid="portal-panel"]')
        if (await app.locator('[data-testid="portal-where"]').getAttribute('data-room')) {
          await app.locator('[data-testid="portal-panel"][data-check="done"]').waitFor({ timeout: 30_000 }).catch(() => {})
        }
        const dup = await panel.getAttribute('data-dup')
        // a room note or an open request shows under the chips and the frame grows: bring the panel's end into view
        await sleep(1500)
        // "Where is it?" near the top of the picture, so the map, the kinds and the note are in one frame
        await (await app.frameElement()).evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await page.mouse.wheel(0, -90)
        if (dup) await app.locator('[data-testid="portal-dup"]').scrollIntoViewIfNeeded()
        await sleep(800)
        return `kind: ${CATEGORY_LABELS[a.kind]}; duplicate check: ${dup || 'none shown'}`
      }
      case 'addme': {
        if (where !== 'portal') throw new Error('addme: needs portal, room: and kind: first')
        const panel = app.locator('[data-testid="portal-panel"]')
        const key = await panel.getAttribute('data-dup')
        if (!key) throw new Error('addme: the panel shows no open request to join')
        // only ever join a sample request: read it back first
        const issue = await getJson(`/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,labels`)
        if (!issue.fields.summary?.startsWith('Sample: ') || !issue.fields.labels?.includes('office-map-sample')) throw new Error(`addme: ${key} isn't a sample request; not joining it`)
        const btn = app.getByRole('button', { name: `Add me to ${key}`, exact: true })
        if (!(await btn.count())) throw new Error(`addme: no "Add me to ${key}" button (the panel says: ${(await app.locator('[data-testid="portal-dup"] .dup-why').textContent().catch(() => '?')).trim()})`)
        await btn.click({ timeout: 10_000 })
        await app.locator('[data-testid="portal-joined"], [data-testid="portal-panel"] .dup-err').first().waitFor({ timeout: 30_000 })
        const err = app.locator('[data-testid="portal-panel"] .dup-err')
        if (await err.count()) throw new Error(`addme: the panel says: ${(await err.textContent()).trim()}`)
        const me = (await getJson('/rest/api/3/myself')).accountId
        const parts = await getJson(`/rest/servicedeskapi/request/${encodeURIComponent(key)}/participant?limit=50`)
        if (!(parts.values ?? []).some((u) => u.accountId === me)) throw new Error(`addme: Jira doesn't list you as a request participant on ${key}`)
        await app.locator('[data-testid="portal-joined"]').scrollIntoViewIfNeeded()
        await sleep(800)
        return `WROTE addme: ${(await app.locator('[data-testid="portal-joined"] .dup-h').textContent()).trim()} (checked: Jira lists you among ${parts.values.length} participant(s))`
      }
      case 'automation': {
        await page.goto(`${origin}/jira/servicedesk/projects/${flags.project}/settings/automate#/rule-list?systemLabelId=project&sortKey=name&sortOrder=ASC`, { waitUntil: 'domcontentloaded', timeout })
        checkLogin()
        const row = page.getByText(AUTOMATION_RULE, { exact: true }).first()
        await row.waitFor({ timeout })
        await row.scrollIntoViewIfNeeded()
        // the state sits in the same table row: Draft, or the Enabled toggle
        const rowText = await row.locator('xpath=ancestor::tr[1]').innerText().catch(() => '')
        const state = /Draft/.test(rowText) ? 'draft' : /DISABLED/.test(rowText) ? 'disabled' : 'enabled'
        where = 'automation'
        return `automation: "${AUTOMATION_RULE}" in ${flags.project}, ${state}`
      }
      case 'shot':
        mkdirSync(dirname(a.file), { recursive: true })
        await page.screenshot({ path: a.file })
        return `shot: ${a.file}`
      case 'nav':
        await page.locator('body').click({ position: { x: 700, y: 95 } }).catch(() => {}) // focus the page, not the frame
        await page.keyboard.press('[')
        await sleep(2500)
        return 'nav: pressed [ (Jira sidebar toggled)'
      case 'top': {
        const el = await app.frameElement()
        await el.evaluate((f) => { const y = f.getBoundingClientRect().top; let n = f.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n ?? document.scrollingElement).scrollBy(0, y - 48) })
        await sleep(800)
        return 'top: Office Map frame near the top of the page'
      }
      case 'wait':
        await sleep(a.ms)
        return `waited ${a.ms} ms`
    }
  }

  let code = 0
  for (const a of actions) {
    try {
      console.log(`ok   ${await run(a)}`)
    } catch (e) {
      console.error(`FAIL ${a.name}: ${e.message.split('\n')[0]}`)
      const failShot = resolve(process.env.TMPDIR ?? '/tmp', `drive-fail-${a.name}.png`)
      if (await page.screenshot({ path: failShot }).then(() => true, () => false)) console.error(`     page at the failure: ${failShot}`)
      code = 1
      break
    }
  }
  // put back what place: changed under --restore, last first, even after a failed action
  for (const [key, saved] of toRestore.reverse()) {
    try { console.log(`ok   ${await restoreLocation(await apiContext(), key, saved)}`) } catch (e) {
      console.error(`FAIL restore ${key}: ${e.message}`)
      code = 1
    }
  }
  // never leave this session's room note behind, whatever stopped the chain
  if (note) {
    try {
      console.log(`ok   ${await run({ name: 'note', op: 'remove' })}`)
    } catch (e) {
      console.error(`FAIL note:remove: ${e.message.split('\n')[0]}. STILL THERE: room note ${note.id} on ${note.room}; delete it from the room panel`)
      code = 1
    }
  }
  await api?.dispose()
  await browser.close()
  process.exit(code)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
