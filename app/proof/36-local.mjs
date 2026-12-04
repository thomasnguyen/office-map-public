// Briefs 36 and 37, off the site: the one-click start and the tour on the local stand-in (a fake Jira in the tab), at
// the size of the app's frame in Jira. For design work and for the states the demo site can't show on demand
// (someone who isn't an admin, the wide frame). Never proof of the real site.
//   npx vite --config static/office-map/vite.config.ts --port 5236 --strictPort   (in app/)
//   node proof/36-local.mjs <outDir> [--url http://localhost:5236] [--size 1040x684]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const flag = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d)
const outDir = resolve(args[0] ?? 'proof/36-local')
const base = flag('--url', 'http://localhost:5236')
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
  await context.addInitScript(() => {
    window.__officeMapE2E = true
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
  await page.goto(`${base}/?${query}`)
  await page.locator('canvas').first().waitFor({ timeout: 30_000 })
  await page.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(2500)
  return { context, page }
}
const shot = async (page, name) => {
  await page.screenshot({ path: resolve(outDir, `${name}.png`) })
  console.log(`shot ${name}.png`)
}

// 1. an admin, nothing chosen, an empty space: the one primary button
{
  const { context, page } = await open('standin=empty')
  const start = page.locator('[data-testid="tour-start"]')
  check((await start.count()) === 1, 'start row shows for an admin with nothing chosen')
  check((await page.locator('[data-testid="space-prompt"]').count()) === 0, 'the space prompt is not the first impression')
  check((await page.locator('.primary:visible').count()) === 1 || (await page.locator('.sample-office .primary').evaluate((b) => getComputedStyle(b).backgroundColor)) === 'rgba(0, 0, 0, 0)', 'one filled primary button on the page')
  await shot(page, '01-start')

  // the manual path stays, and comes back
  await start.getByRole('button', { name: 'Choose a request type instead' }).click()
  await page.locator('[data-testid="space-prompt"][data-state="choose"]').waitFor()
  await shot(page, '02-manual-prompt')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await start.waitFor()

  // the one click
  await start.getByRole('button', { name: 'Try it with sample data', exact: true }).click()
  await page.locator('[data-testid="tour"][data-phase="loading"]').waitFor({ timeout: 10_000 })
  await page.waitForTimeout(350)
  const meanwhile = (await page.locator('[data-testid="tour-line"]').textContent()).trim()
  check(/Meanwhile, try See both floors\.$/.test(meanwhile), `the wait says what to do meanwhile: "${meanwhile}"`)
  check((await page.locator('[data-tour-step="1"]').getAttribute('data-next')) === 'yes' && (await page.locator('[data-tour-step="2"]').isDisabled()), 'while it loads, "See both floors" is the raised step and the others wait')
  await shot(page, '03-loading')
  await page.locator('[data-tour-step="1"]').click()
  await page.getByRole('tab', { name: 'Both floors', exact: true, selected: true }).waitFor()
  // the stand-in loads in a few seconds, so read the line and the phase in one go
  const mid = await page.evaluate(() => ({ phase: document.querySelector('[data-testid="tour"]')?.getAttribute('data-phase'), done: document.querySelector('[data-testid="tour"]')?.getAttribute('data-done'), line: document.querySelector('[data-testid="tour-line"]')?.textContent.trim() }))
  check(mid.done === '1' && (mid.phase !== 'loading' || /The other steps open when the pins land\.$/.test(mid.line)), `clicked meanwhile: both floors, ticked (${mid.phase}): "${mid.line}"`)
  await shot(page, '03b-loading-both-floors')
  await page.locator('[data-testid="tour"][data-phase="ready"]').waitFor({ timeout: 90_000 })
  check((await page.locator('[data-testid="space-link"]').getAttribute('data-space')) === 'FAC', 'the space was chosen: "Office Map uses Facilities"')
  check(Number(await page.locator('[data-testid="data-source"]').getAttribute('data-sample')) > 0, 'the sample office is on the map')
  await page.waitForTimeout(3000)
  check((await page.locator('[data-testid="tour"]').getAttribute('data-done')) === '1', 'the tick from the wait is kept once the tour starts')
  await shot(page, '04-tour')

  const step = async (n, ready, name, settle = 3500) => {
    await page.locator(`[data-tour-step="${n}"]`).click()
    await ready()
    await page.waitForTimeout(settle)
    check((await page.locator(`[data-tour-step="${n}"]`).getAttribute('data-done')) === 'yes', `step ${n} ticked: ${(await page.locator('[data-testid="tour-line"]').textContent()).trim()}`)
    await shot(page, name)
  }
  await step(1, () => page.getByRole('tab', { name: 'Both floors', exact: true, selected: true }).waitFor(), '05-step-1-both-floors')
  await step(2, () => page.locator('[data-testid="repeat-problems"][data-state="focused"]').waitFor(), '06-step-2-repeat-problem', 5000)
  await step(3, () => page.locator('[data-testid="room-panel"][data-room="l1-harbour"]').waitFor(), '07-step-3-room-note')
  const card = page.locator('[data-testid="room-panel"] [data-testid="room-note"][data-approved="yes"]')
  check((await card.count()) === 1 && (await card.locator('.rnote-sample').count()) === 1, `one click shows Harbour's room note, tagged Sample: "${(await card.locator('.rnote-lead').textContent().catch(() => '')).trim()}"`)
  check(!/^Sample/.test((await card.locator('.rnote-lead').textContent().catch(() => 'Sample')).trim()), 'the card leads with the fix; the label is in its header')
  check((await page.locator('[data-testid="tour-resolve"]').count()) === 0, 'with a note there, no Resolve offer')
  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('[data-tour-step="4"]').click()])
  await tab.waitForLoadState('domcontentloaded')
  check(/[?&]portal/.test(tab.url()), `step 4 opened the report form in a new tab (${new URL(tab.url()).search})`)
  await tab.close()
  await page.waitForTimeout(600)
  const line4 = page.locator('[data-testid="tour-line"]')
  check((await line4.evaluate((el) => el.getBoundingClientRect().height)) <= 20, `step 4's line fits one row at ${width}px: "${(await line4.textContent()).trim()}"`)
  await shot(page, '08-step-4-help-center')
  await step(5, () => page.locator('[data-testid="agent-reply"]').first().waitFor({ timeout: 30_000 }), '09-step-5-ask')
  check((await page.locator('.ag-user').first().textContent()) === 'What keeps breaking in the office?', 'the question was sent for you')
  const top = await page.evaluate(() => {
    const list = document.querySelector('.ag-body')
    const q = list.querySelector('.ag-user')
    return { gap: Math.round(q.getBoundingClientRect().top - list.getBoundingClientRect().top), scrollable: list.scrollHeight > list.clientHeight + 4 }
  })
  check(top.gap >= 0 && top.gap <= 16, `the chat opens at the start of the answer: the question sits ${top.gap}px from the top of the list${top.scrollable ? ', the rest scrolls below' : ''}`)
  check((await page.locator('[data-testid="tour"]').getAttribute('data-done')) === '1,2,3,4,5', 'all five ticked')

  // hide, remembered across a reload, back from the bar
  await page.getByRole('button', { name: 'Hide tour', exact: true }).click()
  check((await page.locator('[data-testid="tour"]').count()) === 0, 'Hide tour hides it')
  await page.reload()
  await page.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(2500)
  check((await page.locator('[data-testid="tour"]').count()) === 0 && (await page.locator('[data-testid="tour-open"]').count()) === 1, 'still hidden after a reload; "Take the tour" is in the bar')
  await shot(page, '10-hidden-bar-link')
  await page.locator('[data-testid="tour-open"]').click()
  check((await page.locator('[data-testid="tour"]').getAttribute('data-done')) === '1,2,3,4,5', 'reopened from the bar, ticks kept')

  // Remove sample requests takes the sample note with them
  await page.locator('[data-testid="agent-panel"] .ag-close').click().catch(() => {})
  if (await page.locator('.queue.collapsed').count()) await page.locator('.queue .queue-head').click()
  await page.getByRole('button', { name: 'Remove sample requests', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click()
  await page.locator('[data-testid="sample-office"][data-busy="idle"][data-sample-count="0"]').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(1500)
  const receipt = (await page.locator('.sample-msg span').textContent().catch(() => '')).trim()
  check(/The sample room note went with them\./.test(receipt), `Remove sample requests deletes the note too: "${receipt}"`)
  await shot(page, '10b-removed')
  await context.close()
}

// 2. someone who isn't an admin sees nothing new
{
  const { context, page } = await open('standin=empty&viewer')
  check((await page.locator('[data-testid="tour-start"], [data-testid="tour"], [data-testid="space-prompt"]').count()) === 0, 'not an admin: no start, no tour, no prompt')
  await shot(page, '11-not-admin')
  await context.close()
}

await browser.close()
console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exit(failed ? 1 : 0)
