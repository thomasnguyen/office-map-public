// Screenshots of the local preview (npm run dev, port 5191), for design work without a deploy.
// Outside Forge the app runs on the invented sample office, so these are never proof of the real site.
//   node e2e/local-shot.mjs <outDir> [name=query[@room][+repeat][+insight][#WxH]] ...
// +sample (with the standin query) loads the sample office into the local stand-in project.
// +chat opens the agent's chat panel (before the room click's panel is shot, after it is opened).
// +kind:<category> (help center panel) picks a problem type after the room click, e.g. portal@l1-kitchen+kind:plumbing
// shows the "already reported" card; +addme then clicks "Add me" (the joined card).
// +repeat opens the Repeat problems list; +insight then picks the first one (the both-floors view).
// e.g. node e2e/local-shot.mjs /tmp/shots queue= room=@l1-harbour portal=portal@l1-kitchen guide=guide#1200x1100
// SHOT_BASE=http://localhost:<port>/ for a dev server on another port (parallel lanes: npm run dev -- --port <port>).
// +ask:<text> (after +chat) types a question into the chat and waits for the answer and its arrival motion, e.g.
// "chat=+chat+ask:What's going on upstairs?". +ask:1 clicks the first starter instead. SHOT_FILM=<dir> records the
// page as <dir>/<name>.webm; SHOT_ASK_WAIT=<ms> is how long after the answer to shoot (default 2600, 0 = mid-arrival).
// SHOT_ASK_DELAY=<ms> holds the local answer back so the thinking state can be filmed.
// +el:<testid> shoots only that element (e.g. +el:agent-panel). SHOT_REDUCED=1 emulates prefers-reduced-motion.
// SHOT_CSS=<file.css> injects a stylesheet after load (design variants without touching source).
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'

const [outDir, ...specs] = process.argv.slice(2)
if (!outDir || !specs.length) {
  console.error('usage: local-shot.mjs <outDir> name=query[@room][#WxH] ...')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
for (const spec of specs) {
  const [, name, query = '', room, steps = '', size] = spec.match(/^([\w-]+)=([^@#+]*)(?:@([\w-]+))?((?:\+[^+#]+)*)(?:#(\d+x\d+))?$/) ?? []
  if (!name) throw new Error(`bad spec ${spec}`)
  const [width, height] = (size ?? '1440x900').split('x').map(Number)
  const film = process.env.SHOT_FILM
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(process.env.SHOT_REDUCED ? { reducedMotion: 'reduce' } : {}), ...(film ? { recordVideo: { dir: film, size: { width, height } } } : {}) })
  await context.addInitScript((hold) => {
    window.__officeMapE2E = true
    window.__officeMapAskDelay = hold
  }, Number(process.env.SHOT_ASK_DELAY ?? 0))
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log(`[${name}] page error: ${e.message}`))
  await page.goto(`${process.env.SHOT_BASE ?? 'http://localhost:5191/'}${query ? `?${query}` : ''}`)
  if (process.env.SHOT_CSS) await page.addStyleTag({ content: readFileSync(process.env.SHOT_CSS, 'utf8') })
  await page.locator('canvas').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(3500)
  if (room) {
    for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4]]) {
      const pt = await page.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), [room, fx, fz])
      if (!pt) break
      await page.locator('canvas').first().click({ position: pt })
      await page.waitForTimeout(1800)
      if (await page.locator('[data-testid="room-panel"], [data-testid="portal-where"][data-room]:not([data-room=""])').count()) break
    }
  }
  const kind = steps.match(/\+kind:(\w+)/)?.[1]
  if (kind) {
    // the chips are in CATEGORIES order (data/tickets.ts); the page tells us which index the category is
    const chips = page.locator('[data-testid="om-portal-kinds"] [role="radio"]')
    const i = await page.evaluate(async (k) => Object.keys((await import('/src/data/tickets.ts')).CATEGORIES).indexOf(k), kind)
    if (i < 0) throw new Error(`no category ${kind}`)
    await chips.nth(i).click()
    await page.locator('[data-testid="portal-panel"]:not([data-check="checking"])').waitFor({ timeout: 10_000 })
    await page.waitForTimeout(800)
  }
  if (steps.includes('+addme')) {
    // after +kind: join the open request (the local preview adds nobody and says so)
    await page.locator('[data-testid="om-portal-addme"]').click()
    await page.locator('[data-testid="portal-joined"]').waitFor({ timeout: 10_000 })
    await page.waitForTimeout(600)
  }
  if (steps.includes('+sample')) {
    // with ?standin: load the sample office into the stand-in project
    await page.getByRole('button', { name: 'Load sample office', exact: true }).click()
    await page.locator('[data-testid="sample-office"][data-busy="idle"]:not([data-sample-count="0"])').waitFor({ timeout: 60_000 })
    await page.waitForTimeout(2500)
  }
  if (steps.includes('+chat')) {
    await page.locator('[data-testid="agent-open"]').click()
    await page.waitForTimeout(3500)
  }
  const ask = steps.match(/\+ask:([^+#]+)/)?.[1]
  if (ask) {
    const replies = page.locator('[data-testid="agent-reply"]')
    if (/^\d+$/.test(ask)) await page.locator('.ag-empty button').nth(Number(ask) - 1).click()
    else {
      await page.locator('[data-testid="agent-input"]').fill(ask)
      await page.keyboard.press('Enter')
    }
    await replies.first().waitFor({ timeout: 30_000 })
    await page.waitForTimeout(Number(process.env.SHOT_ASK_WAIT ?? 2600))
  }
  if (steps.includes('+repeat')) {
    // on a wide page the list is already open
    const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
    if (await pill.count()) await pill.click()
    await page.waitForTimeout(4500) // the camera pulls back to clear the list
  }
  if (steps.includes('+insight')) {
    await page.locator('[data-testid="repeat-problems"] .insight').first().click()
    await page.waitForTimeout(5000)
  }
  const file = resolve(outDir, `${name}.png`)
  const el = steps.match(/\+el:([\w-]+)/)?.[1]
  if (el) await page.locator(`[data-testid="${el}"]`).first().screenshot({ path: file })
  else await page.screenshot({ path: file, fullPage: query.includes('guide') || query.includes('portal') })
  console.log(`shot ${file}`)
  const video = film ? page.video() : null
  await context.close()
  if (video) {
    renameSync(await video.path(), resolve(film, `${name}.webm`))
    console.log(`film ${resolve(film, `${name}.webm`)}`)
  }
}
await browser.close()
