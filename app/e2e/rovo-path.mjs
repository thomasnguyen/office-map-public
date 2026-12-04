// Asks the Office Map agent questions in Rovo chat on the demo site (Rovo exists only there), with the
// owner's saved login, and screenshots each answer. Read-only: it never clicks a confirm button, so the
// agent's CREATE/UPDATE actions are never run from here.
//
//   node app/e2e/rovo-path.mjs --out <dir> [--site demo] [--auth <file>] [--headed] [--q "question"]...
//
// Also used by judge-path.mjs --rovo. Writes <dir>/rovo-answers.json with each question and answer text.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { DEFAULT_AUTH, mainRepoRoot } from './lib.mjs'

export const QUESTIONS = ['What keeps breaking in the office?', 'The aircon in Harbour is freezing']
const AGENT = 'Office Map agent'

function demoHost() {
  return JSON.parse(readFileSync(resolve(mainRepoRoot(), 'factory', 'config.local.json'), 'utf8')).demoSite
}

/** The chat panel's text: everything right of the page body. */
const panelText = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('[data-testid*="chat"], [data-testid*="rovo"], aside, section')]
  const best = all.filter((e) => e.getBoundingClientRect().x > 700 && e.getBoundingClientRect().width > 250).sort((a, b) => b.innerText.length - a.innerText.length)[0]
  return best ? best.innerText : document.body.innerText
})

async function waitSettled(page, before, timeout = 120_000) {
  const t0 = Date.now()
  let last = ''
  let stableSince = Date.now()
  while (Date.now() - t0 < timeout) {
    await page.waitForTimeout(1500)
    const now = await panelText(page)
    if (now !== last) {
      last = now
      stableSince = Date.now()
    } else if (now !== before && Date.now() - stableSince > 6000 && !(await page.getByRole('button', { name: /stop/i }).count())) return now
  }
  return last
}

export { demoHost }

export async function runRovo(context, { outDir, host, shot }) {
  const page = await context.newPage()
  const answers = []
  for (const [n, q] of QUESTIONS.entries()) {
    await page.goto(`https://${host}/jira/your-work`, { waitUntil: 'domcontentloaded' })
    // the chat panel may still be open from the last question: clicking Ask Rovo again would close it
    await page.getByRole('button', { name: 'Ask Rovo' }).first().waitFor({ timeout: 45_000 })
    await page.waitForTimeout(3000)
    if (!(await page.getByRole('button', { name: /Change agent/ }).count())) await page.getByRole('button', { name: 'Ask Rovo' }).first().click()
    // a fresh chat each time, so the second answer isn't read as a follow-up to the first
    if (n > 0) await page.getByRole('button', { name: 'New chat' }).click({ timeout: 20_000 }).catch(() => {})
    await page.getByRole('button', { name: /Change agent/ }).click({ timeout: 30_000 })
    await page.getByPlaceholder('Search agents').fill('Office Map')
    await page.getByRole('button', { name: new RegExp(`^${AGENT}`) }).first().click({ timeout: 30_000 })
    await page.waitForTimeout(2500)
    if (n === 0) await shot(page, 'rovo-agent-picked', `Rovo chat with ${AGENT} selected`)
    const box = page.locator('[contenteditable=true]').last()
    await box.click()
    await box.fill(q)
    const before = await panelText(page)
    await page.keyboard.press('Enter')
    const text = await waitSettled(page, before)
    const file = await shot(page, `rovo-answer-${n + 1}`, `Rovo: "${q}"`)
    answers.push({ question: q, screenshot: file, panelText: text.slice(0, 4000) })
  }
  writeFileSync(resolve(outDir, 'rovo-answers.json'), JSON.stringify(answers, null, 2))
  await page.close()
  return answers
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2)
  const get = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined)
  const outDir = resolve(get('--out') ?? 'rovo-out')
  const auth = get('--auth') ?? DEFAULT_AUTH
  if (!existsSync(auth)) {
    console.log(`No saved login at ${auth}; skipping.`)
    process.exit(0)
  }
  mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ headless: !argv.includes('--headed') })
  const context = await browser.newContext({ storageState: auth, viewport: { width: 1440, height: 900 } })
  let k = 0
  const shot = async (page, name, note) => {
    const file = `${String(++k).padStart(2, '0')}-${name}.png`
    await page.screenshot({ path: resolve(outDir, file) })
    console.log(`${file}  ${note}`)
    return file
  }
  try {
    const answers = await runRovo(context, { outDir, host: demoHost(), shot })
    for (const a of answers) console.log(`\nQ: ${a.question}\n${a.panelText.slice(-1200)}`)
  } finally {
    await browser.close()
  }
}
