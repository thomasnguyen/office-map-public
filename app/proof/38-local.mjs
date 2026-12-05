// Brief 38, off the site: Apps › Office Map on the local preview (`?home`), at the size of the app's frame in Jira.
// The preview answers from this tab (forge.ts localHome), so this is for design work and the states the demo site
// can't show (no service space, the create, someone who isn't an admin). Never proof of a real site.
//   npx vite --config static/office-map/vite.config.ts --port 5238 --strictPort   (in app/)
//   node proof/38-local.mjs <outDir> [--url http://localhost:5238] [--size 1040x684]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const flag = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d)
const outDir = resolve(args[0] ?? 'proof/38-local')
const base = flag('--url', 'http://localhost:5238')
const [width, height] = flag('--size', '1040x684').split('x').map(Number)
mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
let failed = 0
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
async function open(query) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
  await page.goto(`${base}/?${query}`)
  await page.locator('[data-testid="office-map-home"]:not([data-state="loading"])').waitFor({ timeout: 30_000 })
  await page.locator('canvas').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(3500)
  return { context, page, home: page.locator('[data-testid="office-map-home"]') }
}
const shot = async (page, name) => {
  await page.screenshot({ path: resolve(outDir, `${name}.png`) })
  console.log(`shot ${name}.png`)
}

// 1. no service space: one filled button, then the create, then the new space's queue page with Try it ready
{
  const { context, page, home } = await open('home=empty')
  check((await home.getAttribute('data-state')) === 'none', 'no service space: the page says so')
  check((await page.locator('.primary:visible').count()) === 1 && (await page.getByRole('button', { name: 'Create a Facilities space for me', exact: true }).count()) === 1, 'one filled button: Create a Facilities space for me')
  check(/called Facilities, from Atlassian's Facilities template\. You can rename or delete it later\./.test(await page.locator('.home-what').textContent()), 'one line on what it makes')
  await shot(page, '01-no-space')
  await page.getByRole('button', { name: 'Create a Facilities space for me', exact: true }).click()
  await page.locator('[data-testid="office-map-home"][data-create="busy"]').waitFor()
  await page.waitForTimeout(400)
  await shot(page, '02-creating')
  await page.locator('[data-testid="office-map-home"][data-create="made"]').waitFor({ timeout: 10_000 })
  check(/Facilities \(FAC\) is ready\./.test(await page.locator('[data-testid="home-status"]').textContent()), 'made: "Facilities (FAC) is ready", and it goes to its Office Map')
  await page.waitForTimeout(300)
  await shot(page, '03-created')
  await page.locator('[data-testid="tour-start"]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(2500)
  check((await page.getByRole('button', { name: 'Try it with sample data', exact: true }).count()) === 1, 'lands on the new space\'s queue page with "Try it with sample data" ready')
  await shot(page, '04-landed-try-it')
  await context.close()
}

// 2. service spaces exist: the list, the chosen one marked, the create as a quiet second
{
  const { context, page, home } = await open('home')
  check((await home.getAttribute('data-state')) === 'list' && (await home.getAttribute('data-spaces')) === '2', 'two service spaces listed')
  check((await page.locator('.home-spaces li[data-chosen="yes"]').getAttribute('data-space')) === 'FAC', 'the chosen one is marked: Office Map uses this space')
  check((await page.locator('.primary:visible').count()) === 1 && (await page.locator('.home-spaces li[data-space="FAC"] .primary').count()) === 1, 'one filled button: Open Office Map on the chosen space')
  check((await page.locator('.home-create.is-quiet [data-testid="home-create"]').count()) === 1, 'the create is a quiet second')
  await shot(page, '05-list')
  await context.close()
}

// 3. the create fails: Jira's words and the way to do it by hand
{
  const { context, page } = await open('home=empty&fail')
  await page.getByRole('button', { name: 'Create a Facilities space for me', exact: true }).click()
  const err = page.locator('[data-testid="home-error"]')
  // a refusal shows at once (the create call itself takes 1.6 s here), not after the minute a dropped call gets
  await err.waitFor({ timeout: 5_000 })
  check(/^Jira didn't create the space .*Spaces › \+, then the Facilities template\.$/.test((await err.textContent()).trim()), `a failed create says why and what to do: "${(await err.textContent()).trim()}"`)
  check(await page.getByRole('button', { name: 'Create a Facilities space for me', exact: true }).isEnabled(), 'and the button works again')
  await shot(page, '06-create-failed')
  await context.close()
}

// 3b. the call ends before Jira does (the fresh site: "Failed to fetch" 8 s in, the space made 18 s in): the page waits for the space
{
  const { context, page } = await open('home=empty&slow')
  await page.getByRole('button', { name: 'Create a Facilities space for me', exact: true }).click()
  await page.waitForTimeout(2500)
  check((await page.locator('[data-testid="office-map-home"]').getAttribute('data-create')) === 'busy' && (await page.locator('[data-testid="home-error"]').count()) === 0, 'the call ended early: still "Jira is building the space", no error')
  await page.locator('[data-testid="office-map-home"][data-create="made"]').waitFor({ timeout: 20_000 })
  check(/Facilities \(FAC\) is ready\./.test(await page.locator('[data-testid="home-status"]').textContent()), 'the space turned up: "Facilities (FAC) is ready"')
  await page.locator('[data-testid="tour-start"]').waitFor({ timeout: 30_000 })
  check(true, 'and it still lands on the queue page with Try it ready')
  await context.close()
}

// 4. someone who isn't a Jira admin: one plain line
{
  const { context, page, home } = await open('home&viewer')
  check((await home.getAttribute('data-state')) === 'viewer' && (await page.locator('button:visible').count()) === 0, 'not an admin: a plain line, no buttons')
  check(/A Jira admin sets Office Map up\./.test(await page.locator('[data-testid="home-viewer"]').textContent()), 'it says a Jira admin sets Office Map up')
  await shot(page, '07-not-admin')
  await context.close()
}

// 5. the new space's queue page while Office Map is set to another space: the start shows on the empty one only
for (const [query, want] of [['standin=empty', true], ['standin', false]]) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  await context.addInitScript(() => localStorage.setItem('office-map.space.v1', JSON.stringify({ projectKey: 'WOR', projectName: 'Workplace', serviceDeskId: '9', requestTypeId: '3', requestTypeName: 'Report a maintenance issue', setAt: '', setBy: 'local' })))
  const page = await context.newPage()
  await page.goto(`${base}/?${query}`)
  await page.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(3000)
  const start = page.locator('[data-testid="tour-start"]')
  if (want) {
    check((await start.count()) === 1 && /Moves Office Map from Workplace to Facilities and adds 25 made-up requests/.test(await start.textContent()), 'a new, empty space while Office Map uses Workplace: the start shows and says it moves Office Map here')
    check((await page.locator('[data-testid="space-link"]').getAttribute('data-space')) === 'WOR', 'the bar still says Office Map uses Workplace')
    await shot(page, '08-new-space-start')
    await start.getByRole('button', { name: 'Choose a request type instead' }).click()
    check(/Office Map uses Workplace\. Switch it to Facilities\?/.test(await page.locator('[data-testid="space-prompt"]').textContent()), 'the manual path asks before switching, with Cancel')
  } else {
    check((await start.count()) === 0 && (await page.locator('[data-testid="space-link"]').count()) === 1, 'a space with requests of its own keeps the quiet "Change": no start')
  }
  await context.close()
}

await browser.close()
console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exit(failed ? 1 : 0)
