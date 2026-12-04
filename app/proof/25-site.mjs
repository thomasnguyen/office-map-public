// Brief 25: the queue page's surfaces on the real demo site, inside Jira. Read-only: it opens panels and takes
// pictures; it never clicks the map while placing, never confirms a delete, never sends a chat action that writes.
//   node proof/25-site.mjs <outDir> [--expect <mark>]
// Take the environment lock first. For the repeat-problem shots a sample office must be loaded
// (node e2e/drive.mjs --site demo queue sample:load; sample:remove after).
// --expect waits (reloading) until the site serves the build whose .app carries data-chrome=<mark> (App.tsx).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_AUTH, queuePageUrl } from '../e2e/lib.mjs'

const [outDir, ...rest] = process.argv.slice(2)
if (!outDir) {
  console.error('usage: 25-site.mjs <outDir> [--expect <mark>]')
  process.exit(2)
}
const expect = rest.includes('--expect') ? rest[rest.indexOf('--expect') + 1] : null
mkdirSync(outDir, { recursive: true })
const url = queuePageUrl({ site: 'demo' })

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ storageState: DEFAULT_AUTH, viewport: { width: 1440, height: 900 } })
await context.addInitScript(() => {
  window.__officeMapE2E = true
})
const page = await context.newPage()

async function appFrame(timeout = 90_000) {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    for (const f of page.frames()) if (await f.locator('[data-source="jira"]').count().catch(() => 0)) return f
    await page.waitForTimeout(500)
  }
  throw new Error('the Office Map frame did not load')
}
async function openPage() {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  if (page.url().includes('id.atlassian.com')) throw new Error('the saved login expired: node app/e2e/save-session.mjs --site demo')
  const app = await appFrame()
  await app.waitForFunction(() => typeof window.__officeMapFps === 'number', null, { timeout: 60_000 })
  await page.waitForTimeout(1500)
  return app
}

let app = await openPage()
const mark = () => app.locator('.app').getAttribute('data-chrome')
if (expect) {
  const until = Date.now() + 6 * 60_000
  while ((await mark()) !== expect) {
    if (Date.now() > until) throw new Error(`the site still serves another build (data-chrome=${await mark()})`)
    console.log('waiting for the new build…')
    await page.waitForTimeout(20_000)
    app = await openPage()
  }
}
console.log(`build: data-chrome=${(await mark()) ?? 'none (before this brief)'} · list: ${await app.locator('[data-testid="data-source"]').textContent()}`)

let n = 0
async function shot(name, { full = false } = {}) {
  await page.waitForTimeout(1800)
  const file = resolve(outDir, `${String(++n).padStart(2, '0')}-${name}.png`)
  if (full) await page.screenshot({ path: file })
  else await (await app.frameElement()).screenshot({ path: file })
  console.log(`shot ${file}`)
}
const step = async (name, fn) => {
  try {
    await fn()
  } catch (e) {
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`)
  }
}
const listOpen = async () => {
  const head = app.locator('.queue .queue-head[aria-expanded="false"]')
  if (await head.count()) await head.click()
}
async function clickRoom(roomId) {
  for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.7, 0.7]]) {
    const pt = await app.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), [roomId, fx, fz])
    if (!pt) throw new Error('no __officeMapScreenPoint')
    await app.locator('canvas').first().click({ position: pt })
    await page.waitForTimeout(1500)
    if (await app.locator(`[data-testid="room-panel"][data-room="${roomId}"]`).count()) return
  }
  throw new Error(`the ${roomId} panel did not open`)
}

await step('queue', async () => {
  await listOpen()
  await shot('queue-in-jira', { full: true })
  await shot('queue')
})
await step('room panel', async () => {
  await clickRoom('l1-harbour')
  const card = app.locator('[data-testid="room-panel"] .card:not(.is-done)').first()
  if (await card.count()) await card.click()
  await shot('room-panel')
  await app.locator('[data-testid="room-panel"] button.close').click()
})
await step('repeat problems', async () => {
  const pill = app.locator('[data-testid="repeat-problems"][data-state="pill"]')
  if (!(await pill.count())) throw new Error('no repeat problems on the map (no sample office loaded)')
  await pill.click()
  await page.waitForTimeout(2500)
  await shot('repeat-list')
  await app.locator('[data-testid="repeat-problems"] .insight').first().click()
  await page.waitForTimeout(4500)
  await shot('both-floors')
  await app.getByRole('tab', { name: 'Level 1', exact: true }).click()
  await page.waitForTimeout(1500)
})
await step('chat', async () => {
  await app.locator('[data-testid="agent-open"]').click()
  await shot('chat-empty')
  await app.getByRole('button', { name: 'What keeps breaking in the office?' }).click()
  await app.locator('[data-testid="agent-reply"]').first().waitFor({ timeout: 45_000 })
  await shot('chat-reply')
  await app.locator('[data-testid="agent-panel"] [aria-label="Close"]').click()
})
await step('show resolved', async () => {
  await listOpen()
  await app.getByLabel('Show resolved').check()
  await shot('show-resolved')
  await app.getByLabel('Show resolved').uncheck()
})
await step('place banner', async () => {
  await listOpen()
  const place = app.locator('.queue button.place').first()
  if (!(await place.count())) throw new Error('no request without a spot')
  await place.click()
  await shot('place-banner')
  await app.locator('.banner').getByRole('button', { name: 'Cancel' }).click()
})
await step('remove sample, asked', async () => {
  await listOpen()
  const remove = app.getByRole('button', { name: 'Remove sample requests', exact: true })
  if (!(await remove.count())) throw new Error('no sample office loaded')
  await remove.click()
  await shot('sample-confirm')
  await app.locator('.sample-confirm').getByRole('button', { name: 'Cancel' }).click()
})
await step('wide', async () => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  app = await openPage()
  await shot('wide-in-jira', { full: true })
})
await browser.close()
