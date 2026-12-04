// Brief 26: the same shots of the help center panel, the Confluence guide and the room builder on the local
// stand-in, before and after the clean-up. The stand-in runs on the invented sample office, so these are for
// judging the look only, never proof of the real site.
//   npx vite --config static/office-map/vite.config.ts --port 5194 --strictPort   (in app/)
//   node app/proof/26-local.mjs <outDir> [--base http://localhost:5194/] [--only portal,guide,builder]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const opt = (name, dflt) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : dflt)
const out = resolve(args[0] ?? '/tmp/26-local')
const base = opt('base', 'http://localhost:5194/')
const only = opt('only', 'portal,guide,builder').split(',')
const here = dirname(fileURLToPath(import.meta.url))
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const errors = []

async function open(query, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  await context.addInitScript(() => {
    window.__officeMapE2E = true
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`))
  await page.goto(`${base}?${query}`)
  await page.locator('canvas').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(3500)
  const shot = async (name, o = {}) => {
    await page.screenshot({ path: resolve(out, `${name}.png`), ...o })
    console.log(`shot ${name}`)
  }
  return { page, shot, close: () => context.close() }
}

async function clickRoom(page, room) {
  for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.5, 0.3]]) {
    const pt = await page.evaluate(([r, a, b]) => window.__officeMapScreenPoint?.(r, a, b), [room, fx, fz])
    if (!pt) break
    await page.locator('canvas').first().click({ position: pt })
    await page.waitForTimeout(1600)
    if (await page.locator(`[data-testid="portal-where"][data-room="${room}"]`).count()) return true
  }
  return false
}

// ------------------------------------------------------------ help center panel (the form column is about 720px)
if (only.includes('portal')) {
  const { page, shot, close } = await open('standin&portal', 760, 900)
  await shot('portal-1-empty', { fullPage: true })
  await clickRoom(page, 'l1-harbour')
  await page.getByRole('radio', { name: 'Heating & cooling' }).click()
  await page.waitForTimeout(900)
  await shot('portal-2-room-and-kind', { fullPage: true })
  await clickRoom(page, 'l1-bath')
  await page.getByRole('radio', { name: 'Plumbing' }).click()
  await page.waitForTimeout(900)
  await shot('portal-3-nearby', { fullPage: true })
  await close()

  // wide enough for the room note to sit beside the map
  const wide = await open('standin&portal', 1000, 900)
  await clickRoom(wide.page, 'l1-kitchen')
  await wide.page.getByRole('radio', { name: 'Plumbing' }).click()
  await wide.page.locator('[data-testid="portal-dup"]').waitFor()
  await wide.page.waitForTimeout(900)
  await wide.shot('portal-4-duplicate-and-note', { fullPage: true })
  await wide.page.getByRole('button', { name: /^Add me to / }).click()
  await wide.page.locator('[data-testid="portal-joined"]').waitFor()
  await wide.page.waitForTimeout(600)
  await wide.shot('portal-5-added', { fullPage: true })
  await wide.close()
}

// ------------------------------------------------------------ Confluence guide
if (only.includes('guide')) {
  const g = await open('standin&guide', 1100, 900)
  await g.shot('guide-1', { fullPage: true })
  await g.page.getByRole('button', { name: 'Kitchen', exact: true }).first().click()
  await g.page.waitForTimeout(2200)
  await g.shot('guide-2-room-picked', { fullPage: true })
  await g.close()
  // a fixed-width Confluence page
  const n = await open('standin&guide', 760, 900)
  await n.shot('guide-3-narrow', { fullPage: true })
  await n.close()
}

// ------------------------------------------------------------ room builder (the app's frame in Jira is 1040x684)
if (only.includes('builder')) {
  const { page, shot, close } = await open('standin=empty', 1040, 684)
  await page.evaluate(() => localStorage.clear())
  const builder = page.locator('[data-testid="office-builder"]')
  const grid = page.locator('[data-testid="builder-grid"]')
  await page.locator('[data-testid="setup-office"]').click()
  await builder.waitFor()
  await page.waitForTimeout(1500)
  await shot('builder-1-empty')

  await page.getByRole('button', { name: 'Start from the sample office', exact: true }).click()
  await page.locator('[data-testid="builder-confirm"]').waitFor()
  await page.waitForTimeout(500)
  await shot('builder-2-confirm')
  await page.locator('[data-testid="builder-confirm"]').getByRole('button', { name: 'Use the sample office' }).click()
  await page.waitForTimeout(2500)
  await shot('builder-3-sample')

  await page.locator('[data-room-id="l1-harbour"] .b-room-rect').click()
  await page.locator('[data-testid="builder-room"]').waitFor()
  await page.waitForTimeout(1800)
  await shot('builder-4-room-picked')

  await page.getByRole('radio', { name: 'Doors', exact: true }).click()
  const box = await grid.boundingBox()
  const s = Number(await grid.getAttribute('data-px-per-m'))
  const ox = Number(await grid.getAttribute('data-origin-x'))
  const oy = Number(await grid.getAttribute('data-origin-y'))
  await page.mouse.move(box.x + ox + 10 * s, box.y + oy + 0 * s)
  await page.waitForTimeout(500)
  await shot('builder-5-doors')
  await page.getByRole('radio', { name: 'Rooms', exact: true }).click()

  await page.getByTestId('upload-plan').click()
  await page.locator('[data-testid="builder-upload"]').waitFor()
  await page.getByTestId('upload-file').setInputFiles(resolve(here, '../test/fixtures/plans/mill-street.png'))
  await page.getByTestId('upload-thumb').waitFor()
  await page.getByLabel('Building width in metres').fill('30')
  await page.waitForTimeout(500)
  await shot('builder-6-upload')
  await page.locator('[data-testid="builder-upload"]').getByRole('button', { name: 'Trace rooms' }).click()
  await page.locator('[data-testid="builder-traced"]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(2500)
  await shot('builder-7-traced')
  const first = await page.locator('[data-room-id]').first().getAttribute('data-room-id')
  await page.locator(`[data-room-id="${first}"] .b-room-rect`).click()
  await page.waitForTimeout(1800)
  await shot('builder-8-traced-room-picked')
  // nothing saved: leave by Cancel
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await close()
}

await browser.close()
if (errors.length) console.log(`page errors:\n${errors.join('\n')}`)
console.log(`done: ${out}`)
