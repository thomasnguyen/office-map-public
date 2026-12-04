// The room builder's edits, clicked through on the local preview (vite dev, `npm run dev` in app/), no site:
// draw, refuse an overlap, resize by an edge, move, delete with the key, add and remove a door, two floors,
// start from the sample office, cancel, save, then the help center panel and the Confluence guide on the
// saved plan, and Reset to sample. Everything lives in this browser's localStorage. Exits 1 on the first miss.
//
//   node app/e2e/builder-local.mjs [outDir] [--base http://localhost:5191/]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const out = resolve(args.find((a) => !a.startsWith('--')) ?? '/tmp/builder-local')
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://localhost:5191/'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const context = await browser.newContext({ viewport: { width: 1040, height: 684 } })
await context.addInitScript(() => {
  window.__officeMapE2E = true
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const sleep = (ms) => page.waitForTimeout(ms)
let n = 0
const check = (ok, what) => {
  n++
  if (!ok) throw new Error(`check ${n} failed: ${what}`)
  console.log(`ok ${n} ${what}`)
}
const shot = (name) => page.screenshot({ path: resolve(out, name) })

const builder = page.locator('[data-testid="office-builder"]')
const grid = page.locator('[data-testid="builder-grid"]')
const attr = async (name) => builder.getAttribute(name)
async function at(x, z) {
  const box = await grid.boundingBox()
  const s = Number(await grid.getAttribute('data-px-per-m'))
  return { x: box.x + Number(await grid.getAttribute('data-origin-x')) + x * s, y: box.y + Number(await grid.getAttribute('data-origin-y')) + z * s }
}
async function drag(a, b) {
  const p0 = await at(...a)
  const p1 = await at(...b)
  await page.mouse.move(p0.x, p0.y)
  await page.mouse.down()
  await page.mouse.move(p1.x, p1.y, { steps: 8 })
  await page.mouse.up()
  await sleep(150)
}
const roomRect = (id) => page.locator(`[data-room-id="${id}"] .b-room-rect`)
const sizeOf = async (id) => {
  const s = Number(await grid.getAttribute('data-px-per-m'))
  const r = roomRect(id)
  const [x, y, w, h] = await Promise.all(['x', 'y', 'width', 'height'].map((k) => r.getAttribute(k).then(Number)))
  const ox = Number(await grid.getAttribute('data-origin-x'))
  const oy = Number(await grid.getAttribute('data-origin-y'))
  const q = (v) => Math.round(v * 2) / 2
  return [q((x - ox) / s), q((y - oy) / s), q((x + w - ox) / s), q((y + h - oy) / s)]
}

try {
  await page.goto(`${base}?standin=empty`)
  await page.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 30_000 })
  check((await page.locator('.app').getAttribute('data-office')) === 'sample', 'a new site shows the sample office')
  await page.locator('[data-testid="setup-office"]').click()
  await builder.waitFor()
  check((await attr('data-rooms')) === '0', 'with nothing saved, the builder opens on an empty footprint')

  // draw, name
  await drag([1, 1], [6, 5])
  check((await attr('data-rooms')) === '1', 'a drag draws a room')
  const name = page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true })
  check(await name.evaluate((el) => el === document.activeElement), "the new room's name field has the focus")
  await name.fill('Board room')
  check((await page.locator('[data-testid="builder-room"]').getAttribute('data-room')) === 'l1-board-room', 'a new room takes its id from its name')
  await name.press('Enter')
  await page.keyboard.press('Escape')
  check(JSON.stringify(await sizeOf('l1-board-room')) === '[1,1,6,5]', 'it snapped to the half-metre grid: 1,1 to 6,5')

  // overlap refused
  await drag([8, 8], [4, 3])
  check((await attr('data-rooms')) === '1', 'a room drawn over another is refused')
  check(/overlap Board room/.test(await page.locator('.b-hint').textContent()), 'and the hint says which room it would overlap')

  // resize by the right edge
  await page.locator('[data-room-id="l1-board-room"]').click()
  const right = page.locator('[data-edge="x1"] .b-handle')
  const hb = await right.boundingBox()
  const to = await at(8, 3)
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  await sleep(150)
  check(JSON.stringify(await sizeOf('l1-board-room')) === '[1,1,8,5]', 'dragging the right edge resizes it to 8 m')

  // move
  await drag([4, 3], [5, 4])
  check(JSON.stringify(await sizeOf('l1-board-room')) === '[2,2,9,6]', 'dragging the room moves it by whole grid steps')

  // a second room, then a door between them, then take it out
  await page.keyboard.press('Escape')
  await drag([14, 6], [9, 2])
  await page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true }).fill('Kitchen')
  await page.locator('[data-testid="builder-room"]').getByLabel('Kind of room', { exact: true }).selectOption('kitchen')
  await page.keyboard.press('Tab')
  await page.getByRole('radio', { name: 'Doors', exact: true }).click()
  let p = await at(9, 4)
  await page.mouse.click(p.x, p.y)
  check((await attr('data-doors')) === '1', 'a click on the shared wall adds a door')
  await page.mouse.click(p.x, p.y)
  check((await attr('data-doors')) === '0', 'a click on the door takes it out')
  await page.mouse.click(p.x, p.y)
  p = await at(5, 9)
  await page.mouse.click(p.x, p.y)
  check((await attr('data-doors')) === '1', 'a click on empty floor adds no door')
  await page.getByRole('radio', { name: 'Rooms', exact: true }).click()

  // delete with the key
  await drag([0.2, 8], [3, 11])
  check((await attr('data-rooms')) === '3', 'a third room')
  await page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true }).press('Enter')
  await page.keyboard.press('Delete')
  check((await attr('data-rooms')) === '2', 'Delete removes the picked room')

  // two floors
  await page.getByRole('radio', { name: 'Two floors', exact: true }).click()
  await page.getByRole('tab', { name: 'First floor', exact: true }).click()
  check((await grid.getAttribute('data-floor')) === '2', 'two floors: a tab per floor, the upper one picked')
  check((await page.locator('.b-other').count()) === 2, 'the floor below shows faintly under the grid')
  await drag([2, 2], [9, 6])
  check((await attr('data-rooms')) === '3', 'a room on the upper floor')
  check((await page.locator('[data-testid="builder-room"]').getAttribute('data-room')).startsWith('l2-'), 'upper-floor ids start l2-')
  await page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true }).press('Enter')
  await page.keyboard.press('Escape')
  await page.getByRole('radio', { name: 'One floor', exact: true }).click()
  check(/Delete the rooms on First floor first/.test(await page.locator('.b-hint').textContent()), "one floor is refused while the upper floor has rooms")
  await sleep(600)
  await shot('local-1-drawing.png')

  // cancel puts the sample office back
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await builder.waitFor({ state: 'detached' })
  check((await page.locator('.app').getAttribute('data-office-rooms')) === '17', 'Cancel: nothing saved, the sample office (17 rooms) is back')

  // start from the sample, change it, save
  await page.locator('[data-testid="setup-office"]').click()
  await page.getByRole('button', { name: 'Start from the sample office', exact: true }).click()
  await page.locator('[data-testid="builder-confirm"]').getByRole('button', { name: 'Use the sample office', exact: true }).click()
  check((await attr('data-rooms')) === '17', '"Start from the sample office" copies its 17 rooms in')
  await page.locator('[data-room-id="l1-harbour"]').click()
  check((await page.locator('[data-testid="builder-room"]').getAttribute('data-room')) === 'l1-harbour', 'sample rooms keep their ids')
  await page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true }).fill('Lighthouse')
  check((await page.locator('[data-testid="builder-room"]').getAttribute('data-room')) === 'l1-harbour', 'renaming a saved room keeps its id, so its requests stay')
  await page.locator('[data-testid="builder-room"]').getByLabel('Name', { exact: true }).press('Enter')
  await page.getByLabel('Name', { exact: true }).first().fill('Harbourside HQ (ours)')
  await page.getByRole('button', { name: 'Save office', exact: true }).click()
  await page.locator('.app[data-office="saved"]').waitFor({ timeout: 10_000 })
  check(true, 'saved')
  await sleep(2500)
  await shot('local-2-saved-queue.png')
  check((await page.locator('.room-label[data-room="l1-harbour"]').textContent()).includes('Lighthouse'), 'the queue map shows the renamed room')

  // the help center panel and the Confluence guide read the same saved plan
  await page.goto(`${base}?portal`)
  await page.locator('[data-testid="portal-panel"]').waitFor({ timeout: 30_000 })
  await sleep(2500)
  check((await page.locator('.room-label[data-room="l1-harbour"]').textContent()).includes('Lighthouse'), 'the help center panel shows the saved plan')
  await shot('local-3-portal.png')
  await page.goto(`${base}?guide`)
  await page.locator('[data-testid="office-guide"]').waitFor({ timeout: 30_000 })
  await sleep(2500)
  check((await page.locator('[data-testid="office-guide"]').textContent()).includes('Harbourside HQ (ours)'), 'the Confluence guide names the saved building')
  await shot('local-4-guide.png')

  // reset to sample
  await page.goto(`${base}?standin=empty`)
  await page.locator('.app[data-office="saved"]').waitFor({ timeout: 30_000 })
  await page.locator('[data-testid="setup-office"]').click()
  await page.getByRole('button', { name: 'Reset to sample', exact: true }).click()
  await page.locator('[data-testid="builder-confirm"][data-kind="reset"]').getByRole('button', { name: 'Reset to sample', exact: true }).click()
  await page.locator('.app[data-office="sample"]').waitFor({ timeout: 10_000 })
  await sleep(1500)
  check((await page.locator('.room-label[data-room="l1-harbour"]').textContent()).includes('Harbour'), 'Reset to sample: Harbour is back')
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  console.log(`PASS ${n} checks; shots in ${out}`)
} catch (e) {
  await shot('local-fail.png').catch(() => {})
  console.error(`FAIL ${e.message.split('\n')[0]}${errors.length ? `\npage errors: ${errors.join(' | ')}` : ''}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
