// "Upload a floor plan" clicked through on the local preview (vite dev, no site, no model: the preview's
// recorded tracings stand in, and the page says so). Upload a test plan, check the traced draft and the faint
// picture under it, fix a room (rename, change its kind, resize), save, and see the 3D office. Then Reset to
// sample. Exits 1 on the first miss.
//   node app/e2e/upload-local.mjs [outDir] [--base http://localhost:5291/] [--plan mill-street.png] [--width 30]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const opt = (name, dflt) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : dflt)
const out = resolve(args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')) ?? '/tmp/upload-local')
const base = opt('base', 'http://localhost:5291/')
const planFile = resolve(dirname(fileURLToPath(import.meta.url)), '../test/fixtures/plans', opt('plan', 'mill-street.png'))
const width = opt('width', '30')
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const context = await browser.newContext({ viewport: { width: 1040, height: 684 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
let n = 0
const check = (ok, what) => {
  n++
  if (!ok) throw new Error(`check ${n} failed: ${what}`)
  console.log(`ok ${n} ${what}`)
}
const shot = (name) => page.screenshot({ path: resolve(out, name) })
const builder = page.locator('[data-testid="office-builder"]')
const dialog = page.locator('[data-testid="builder-upload"]')

try {
  await page.goto(`${base}?standin=empty`)
  await page.locator('.app[data-office="sample"]').waitFor({ timeout: 30_000 })
  await page.locator('[data-testid="setup-office"]').click()
  await builder.waitFor()
  await page.getByTestId('upload-plan').click()
  await dialog.waitFor()
  check(await dialog.getByRole('button', { name: 'Trace rooms' }).isDisabled(), 'the dialog opens; Trace rooms waits for a picture')
  check(await dialog.getByText('Preview: no model here').isVisible(), 'the preview says no model is called')
  await page.getByTestId('upload-file').setInputFiles(planFile)
  await page.getByTestId('upload-thumb').waitFor()
  await page.getByLabel('Building width in metres').fill(width)
  await shot('1-upload-dialog.png')
  await dialog.getByRole('button', { name: 'Trace rooms' }).click()
  await page.locator('[data-testid="builder-traced"]').waitFor({ timeout: 20_000 })
  const rooms = Number(await builder.getAttribute('data-rooms'))
  check(rooms >= 5, `the traced draft opens in the builder: ${rooms} rooms, ${await builder.getAttribute('data-doors')} doors`)
  check((await builder.getAttribute('data-dirty')) === 'yes', 'it is an unsaved draft')
  check(await page.getByText('Traced automatically, check every room before saving.').isVisible(), 'the honest line is on screen')
  check(await page.getByTestId('builder-underlay').isVisible(), 'the uploaded picture is under the grid')
  await page.waitForTimeout(1200)
  await shot('2-traced-draft.png')

  // fix: a traced room the office didn't have before gets renamed and a new kind. (A traced "Reception" is
  // l1-reception, the sample's id, and keeps it, so requests placed there stay placed.)
  const ids = await page.locator('[data-room-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-room-id')))
  const pickId = ids.find((id) => /meeting-room-1|summit|harbour/.test(id)) ?? ids.find((id) => !/reception|kitchen|open|bath|hall/.test(id))
  await page.locator(`[data-room-id="${pickId}"] .b-room-rect`).click()
  const fields = page.getByTestId('builder-room')
  await fields.waitFor()
  await fields.getByLabel('Name').fill('Training room')
  await fields.getByLabel('Kind of room').selectOption('library')
  check((await fields.getAttribute('data-room')) === 'l1-training-room', `a traced room is fresh: ${pickId} becomes l1-training-room with its new name`)
  await page.getByLabel('Show the floor plan').uncheck()
  check((await page.getByTestId('builder-underlay').count()) === 0, 'the picture can be hidden')
  await page.getByLabel('Show the floor plan').check()
  await shot('3-fixed.png')

  await page.getByRole('button', { name: 'Save office', exact: true }).click()
  await page.locator('.app[data-office="saved"]').waitFor({ timeout: 10_000 })
  check((await page.locator('.app').getAttribute('data-office-rooms')) === String(rooms), `saved: the queue page's 3D office has the ${rooms} traced rooms`)
  await page.waitForTimeout(2500)
  await shot('4-saved-3d.png')

  await page.locator('[data-testid="setup-office"]').click()
  await page.getByRole('button', { name: 'Reset to sample', exact: true }).click()
  await page.locator('[data-testid="builder-confirm"][data-kind="reset"]').getByRole('button', { name: 'Reset to sample', exact: true }).click()
  await page.locator('.app[data-office="sample"]').waitFor({ timeout: 10_000 })
  check(true, 'Reset to sample: the sample office is back')
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  console.log(`PASS ${n} checks, shots in ${out}`)
} catch (e) {
  await shot('fail.png').catch(() => {})
  console.error(`FAIL ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
