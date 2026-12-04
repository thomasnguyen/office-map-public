// Drive Office Map on the real site with named actions, chained in one browser session, using the
// owner's saved login (factory/state/auth.json, written by save-session.mjs). For agents and humans who
// need to get to a screen fast. See docs/feature-map.md for what each action shows.
//
//   node app/e2e/drive.mjs [--site demo|dev] [--project FAC] [--headed] [--timeout ms] [--restore] [--force] <action> ...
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
//   room:<roomId>           portal: click that room on the panel's map
//   kind:<category>         portal: pick a category chip (plumbing, hvac, electrical, ...) and wait for the duplicate check
//   automation              open the space's Automation list, find "Office Map agent: note on new requests", print its state
//   shot:<file.png>         screenshot the page
//   wait:<ms>               wait
//
// Nothing is ever sent from the portal form. Exits 1 on the first failed action.
import { chromium, request } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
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
    else if (a === '--restore') flags.restore = true
    else if (a === '--force') flags.force = true
    else if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split('=', 2)
      if (!['site', 'project', 'timeout', 'auth', 'url'].includes(k)) throw new Error(`unknown flag ${a}`)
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
    case 'queue': case 'portal': case 'list': case 'automation': return { name }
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

  const browser = await chromium.launch({ headless: !flags.headed, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const context = await browser.newContext({ storageState: flags.auth, viewport: { width: 1440, height: 900 } })
  await context.addInitScript(() => { window.__officeMapE2E = true }) // the map's screen probe, for room clicks
  const page = await context.newPage()
  let api = null
  let where = null // 'queue' | 'portal'
  let app = null // the Office Map frame on the current screen
  const toRestore = [] // [key, saved officeMap.location], put back when the run ends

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
        await needQueue()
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
        await needQueue()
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
        await needQueue()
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
      case 'room': {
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
        if (dup) await app.locator('[data-testid="portal-dup"]').scrollIntoViewIfNeeded()
        await sleep(800)
        return `kind: ${CATEGORY_LABELS[a.kind]}; duplicate check: ${dup || 'none shown'}`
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
  await api?.dispose()
  await browser.close()
  process.exit(code)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
