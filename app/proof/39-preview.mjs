// Brief 39: the public preview, proved off a plain static server on the built folder (docs/legal, so the page is at
// /preview/ as on the Pages site). Both sizes: the bar, the tour already loaded, the five steps, the Jira-only
// actions, no console errors, no request that isn't the page's own file. Then the built files are read for
// anything that must not ship: an email address, a site name, a token.
//   npm run build:preview            (in app/)
//   node proof/39-preview.mjs [outDir] [--gpu]
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const site = resolve(here, '../../docs/legal')
const built = join(site, 'preview')
const args = process.argv.slice(2)
const outDir = resolve(args.find((a) => !a.startsWith('--')) ?? join(here, '39-shots'))
const gpu = args.includes('--gpu')
mkdirSync(outDir, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (path.endsWith('/')) path += 'index.html'
  const file = join(site, path)
  if (!file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end('not found')
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/preview/`

const lines = []
let failed = 0
const say = (s) => (console.log(s), lines.push(s))
const check = (ok, what) => {
  say(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const browser = await chromium.launch(
  gpu ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
)

const BAR = 'Preview with sample data. The real Office Map runs inside Jira Service Management, on your requests.'

async function walk(name, width, height) {
  say(`\n## ${name} (${width}x${height})`)
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 3 : 1, isMobile: width < 600, hasTouch: width < 600 })
  await context.addInitScript(() => {
    window.__officeMapE2E = true
  })
  const errors = []
  const requests = []
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`console error: ${m.text()}`))
    page.on('request', (r) => requests.push(r.url()))
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`))
  }
  context.on('page', watch)
  const page = await context.newPage()
  const shot = async (p, n) => {
    await p.screenshot({ path: join(outDir, `${name}-${n}.png`) })
    say(`shot ${name}-${n}.png`)
  }
  const bar = async (p, where) => {
    const b = p.locator('[data-testid="preview-bar"]')
    check((await b.count()) === 1 && (await b.isVisible()), `the preview bar is on ${where}`)
    return b
  }

  const t0 = Date.now()
  await page.goto(url)
  const tour = page.locator('[data-testid="tour"][data-phase="ready"]')
  await tour.waitFor({ timeout: 30_000 })
  say(`the tour was ready ${Date.now() - t0} ms after the page was asked for, with no click`)
  check((await page.locator('[data-testid="tour-start"]').count()) === 0, 'no "Try it with sample data" wait: the tour is the first thing there')
  check((await tour.getAttribute('data-done')) === '', 'a fresh visit: no step ticked')

  const b = await bar(page, 'the queue page')
  check((await b.locator('.pvbar-text').innerText()).replace(/\s+/g, ' ').trim() === BAR, 'the bar says the brief\'s sentence, word for word')
  const install = b.getByRole('link', { name: 'Install it on your site', exact: true })
  const guide = b.getByRole('link', { name: 'Setup guide', exact: true })
  check(/^https:\/\/developer\.atlassian\.com\/console\/install\/[0-9a-f-]+\?signature=.+&product=jira&product=confluence$/.test((await install.getAttribute('href')) ?? ''), '"Install it on your site" is the install link')
  check((await guide.getAttribute('href')) === 'https://officemap-1pt.pages.dev/judges/', '"Setup guide" is the judges\' guide')
  check((await install.evaluate((a) => getComputedStyle(a).backgroundColor)) === 'rgb(24, 104, 219)' && (await guide.evaluate((a) => getComputedStyle(a).backgroundColor)) === 'rgba(0, 0, 0, 0)', 'the install link is the filled one, the guide is quiet')

  const tag = page.locator('[data-testid="data-source"]')
  const tagText = await tag.innerText().catch(() => '')
  check((await tag.getAttribute('data-count')) === '25' && (await tag.getAttribute('data-sample')) === '25', 'the map has the 25 sample requests, every one labelled sample')
  check(!/from Jira/i.test(tagText), `the data tag never says "from Jira" (${JSON.stringify(tagText)})`)
  await page.locator('canvas').first().waitFor()
  await page.waitForTimeout(2500)
  await shot(page, '0-open')

  const step = async (n) => {
    await page.locator(`[data-tour-step="${n}"]`).click()
    await page.locator(`[data-tour-step="${n}"][data-done="yes"]`).waitFor({ timeout: 15_000 })
    return (await page.locator('[data-testid="tour-line"]').innerText()).replace(/\s+/g, ' ').trim()
  }

  let line = await step(1)
  check((await page.getByRole('tab', { name: 'Both floors', exact: true }).getAttribute('aria-selected')) === 'true', `step 1 opens Both floors: "${line}"`)
  await page.waitForTimeout(1500)
  await shot(page, '1-both-floors')

  line = await step(2)
  const repeat = page.locator('[data-testid="repeat-problems"]')
  check((await repeat.getAttribute('data-state')) === 'focused', `step 2 opens the repeat problem: "${line}"`)
  await page.waitForTimeout(1800)
  await shot(page, '2-repeat-problem')

  line = await step(3)
  await page.locator('[data-testid="room-panel"][data-room="l1-harbour"]').waitFor({ timeout: 10_000 })
  const note = page.locator('[data-testid="room-note"][data-approved="yes"]')
  check((await note.count()) === 1 && /^Sample note: |Sample/.test(await note.innerText()), `step 3 opens Harbour with its sample room note: "${line}"`)
  await page.waitForTimeout(1500)
  await shot(page, '3-room-note')

  const [help] = await Promise.all([context.waitForEvent('page'), page.locator('[data-tour-step="4"]').click()])
  await help.locator('[data-testid="portal-panel"][data-show="yes"]').waitFor({ timeout: 30_000 })
  line = (await page.locator('[data-testid="tour-line"]').innerText()).replace(/\s+/g, ' ').trim()
  check(new URL(help.url()).origin === origin && /In the real app/.test(line), `step 4 opens the report form's map in a new tab, and says what the real app does: "${line}"`)
  await bar(help, 'the help center tab')
  await help.locator('canvas').first().waitFor()
  await help.waitForTimeout(2500)
  // click the Kitchen, pick Plumbing: the made-up open request, and "Add me"
  for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4], [0.25, 0.3]]) {
    const pt = await help.evaluate(([a, c]) => window.__officeMapScreenPoint?.('l1-kitchen', a, c), [fx, fz])
    if (pt) await help.locator('canvas').first().click({ position: pt })
    await help.waitForTimeout(400)
    if ((await help.locator('[data-testid="portal-where"]').getAttribute('data-room')) === 'l1-kitchen') break
  }
  await help.getByRole('radio', { name: 'Plumbing' }).click()
  await help.locator('[data-testid="portal-dup"]').waitFor({ timeout: 10_000 })
  await help.getByRole('button', { name: /^Add me to / }).click()
  const joined = help.locator('[data-testid="portal-joined"]')
  await joined.waitFor({ timeout: 10_000 })
  const joinedText = (await joined.innerText()).replace(/\s+/g, ' ').trim()
  check(/^In the real app/.test(joinedText) && /nobody was added/.test(joinedText) && (await joined.getByRole('button').count()) === 0, `"Add me" says what the real app does, with no dead button: "${joinedText}"`)
  check(/In the real app this map sits inside your help center/.test(await help.locator('[data-testid="preview-form-head"]').innerText()), 'the help center tab says where this map lives in the real app')
  await help.waitForTimeout(900)
  await shot(help, '4b-add-me')
  await help.evaluate(() => window.scrollTo(0, 0))
  await shot(help, '4-help-center')
  await help.close()
  check((await page.locator('[data-tour-step="4"]').getAttribute('data-done')) === 'yes', 'step 4 ticked')

  line = await step(5)
  const chat = page.locator('[data-testid="agent-panel"]')
  await chat.waitFor()
  await page.locator('[data-testid="agent-panel"][data-busy="no"]').waitFor({ timeout: 20_000 })
  const answer = (await chat.locator('[data-testid="agent-reply"]').first().innerText()).replace(/\s+/g, ' ').trim()
  check(answer.length > 40 && !/couldn't answer/.test(answer), `step 5 asks the chat and gets an answer: "${answer.slice(0, 110)}…"`)
  check((await tour.getAttribute('data-done')) === '1,2,3,4,5', 'all five steps ticked')
  await page.waitForTimeout(1200)
  await shot(page, '5-ask')

  // Jira-only: the chat raising a request says what the real app does, never "Failed"
  await chat.locator('[data-testid="agent-input"]').fill('The aircon in Harbour is freezing')
  await chat.locator('[data-testid="agent-input"]').press('Enter')
  await page.locator('[data-testid="agent-panel"][data-busy="no"]').waitFor({ timeout: 20_000 })
  const confirm = chat.locator('[data-testid="agent-confirm"]').last()
  if (await confirm.count()) {
    await confirm.locator('button.primary').click()
    await page.waitForTimeout(600)
    const state = await confirm.locator('.ag-state').innerText()
    const said = (await chat.locator('[data-testid="agent-reply"]').last().innerText()).replace(/\s+/g, ' ').trim()
    check(state === 'Not in the preview' && /^In the real app this/.test(said), `the chat's write says: "${said}"`)
    await chat.locator('[data-testid="agent-reply"]').last().scrollIntoViewIfNeeded()
    await shot(page, '6-chat-write')
  } else check(false, 'the chat offered a confirm card for "The aircon in Harbour is freezing"')
  await chat.getByRole('button', { name: 'Close' }).click()

  // Jira-only: Resolve works on the sample in this tab, and its dialog says what the real app writes
  await page.locator('[data-tour-step="3"]').click()
  const panel = page.locator('[data-testid="room-panel"][data-room="l1-harbour"]')
  await panel.waitFor()
  const open = panel.locator('.card:not(.is-done)').first()
  const key = await open.getAttribute('data-key')
  await open.click()
  await open.locator('.resolve-btn').click()
  const dialog = page.locator('[data-testid="resolve-dialog"][data-step="resolve"]')
  await dialog.waitFor()
  check(/In the real app this goes on the Jira request as a comment/.test(await dialog.innerText()), `Resolve ${key}: the dialog says what the real app writes to Jira`)
  await dialog.locator('textarea').fill('Reset the air handler for this zone.')
  await page.waitForTimeout(900)
  await shot(page, '7-resolve')
  await dialog.getByRole('button', { name: 'Resolve', exact: true }).click()
  const noteStep = page.locator('[data-testid="resolve-dialog"][data-step="note"]')
  await noteStep.waitFor({ timeout: 10_000 })
  check(true, `Resolve ${key} worked on the sample in this tab and drafted a room note`)
  await noteStep.getByRole('button', { name: 'Skip', exact: true }).click()

  // the bar stays on the other views
  const setup = page.locator('[data-testid="setup-office"]')
  if ((await setup.count()) && (await setup.isVisible())) {
    await setup.click()
    await page.waitForTimeout(1500)
    await bar(page, 'the room builder')
    await shot(page, '8-builder')
  } else say('skip the room builder: its button is not shown at this width')
  const guidePage = await context.newPage()
  await guidePage.goto(`${url}?guide`)
  await guidePage.waitForTimeout(2500)
  await bar(guidePage, 'the office guide view')
  await guidePage.close()

  const foreign = [...new Set(requests.filter((r) => !r.startsWith(`${origin}/preview/`) && !/^(data|blob):/.test(r)))]
  check(foreign.length === 0, `${requests.length} requests, every one a file under /preview/${foreign.length ? `; others: ${foreign.join(', ')}` : ''}`)
  check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  await context.close()
}

await walk('desktop', 1440, 900)
await walk('phone', 390, 844)
await browser.close()
server.close()

// ---- what must not ship ----
say('\n## The built files')
const files = []
const list = (d) => readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? list(join(d, f)) : files.push(join(d, f))))
list(built)
const text = files.filter((f) => /\.(html|js|mjs|css|json|map|txt)$/.test(f))
const bytes = files.reduce((n, f) => n + statSync(f).size, 0)
say(`${files.length} files, ${(bytes / 1e6).toFixed(1)} MB; ${text.length} of them text, read whole`)
// the owner's own details, read from the factory's private config and never printed
const mine = []
for (const p of [resolve(here, '../../../../../config.local.json'), resolve(here, '../../factory/config.local.json')]) {
  if (!existsSync(p)) continue
  const walkJson = (v) => (typeof v === 'string' ? v.length > 5 && mine.push(v) : v && typeof v === 'object' ? Object.values(v).forEach(walkJson) : null)
  walkJson(JSON.parse(readFileSync(p, 'utf8')))
}
check(mine.length > 0, `read ${mine.length} private values (the owner's email and site names) from the factory's local config to look for`)
const PATTERNS = {
  'an email address': /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.(?:com|net|org|io|dev|au|co)\b/g,
  'an Atlassian site name': /[a-z0-9-]+\.atlassian\.net/gi,
  'an API token or key': /ATATT[A-Za-z0-9_-]{10,}|AI_PROXY_TOKEN|sk-[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY/g,
  'the proxy Worker': /workers\.dev|ai-proxy/gi,
  'a path on the owner\'s Mac': /\/Users\/[a-z]+/g,
}
const hits = {}
for (const f of text) {
  const s = readFileSync(f, 'utf8')
  for (const [what, re] of Object.entries(PATTERNS)) for (const m of s.match(re) ?? []) (hits[what] ??= new Set()).add(`${m} (${f.slice(built.length + 1)})`)
  for (const v of mine) if (s.toLowerCase().includes(v.toLowerCase())) (hits['one of the private values'] ??= new Set()).add(f.slice(built.length + 1))
}
for (const what of [...Object.keys(PATTERNS), 'one of the private values']) {
  // a private value is never printed, only the file it was in
  const found = [...(hits[what] ?? [])]
  check(found.length === 0, `no ${what.replace(/^(an?|the|one of the) /, '')} in the built files${found.length ? `: ${found.slice(0, 6).join('; ')}` : ''}`)
}
check(!files.some((f) => /bridge/i.test(f) && statSync(f).size > 1000), 'no @forge/bridge in the build (its stub is under 1 KB)')

say(`\n${failed ? `${failed} FAILED` : 'ALL PASSED'}`)
writeFileSync(join(outDir, 'run.txt'), lines.join('\n') + '\n')
process.exit(failed ? 1 : 0)
