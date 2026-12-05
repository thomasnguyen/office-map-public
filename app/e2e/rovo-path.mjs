// Asks the Office Map agent questions in Rovo chat on the demo site (Rovo exists only there), with the
// owner's saved login, and screenshots each answer. Read-only: it never clicks a confirm button, so the
// agent's CREATE/UPDATE actions are never run from here.
//
//   node app/e2e/rovo-path.mjs --out <dir> [--site demo] [--auth <file>] [--headed] [--dpr 2] [--width px] [--height px] [--path /a/page/of/the/site]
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

export async function runRovo(context, { outDir, host, shot, path = '/jira/your-work', questions = QUESTIONS }) {
  const page = await context.newPage()
  const answers = []
  for (const [n, q] of questions.entries()) {
    await page.goto(`https://${host}${path}`, { waitUntil: 'domcontentloaded' })
    if (path !== '/jira/your-work') {
      // the chat docked beside a queue page (brief 41): Jira's sidebar folded, so the queue and the chat share the width
      await page.getByRole('button', { name: 'Ask Rovo' }).first().waitFor({ timeout: 45_000 })
      for (let i = 0; i < 3 && (await page.getByRole('button', { name: 'Collapse sidebar' }).count()); i++) {
        await page.getByRole('button', { name: 'Collapse sidebar' }).first().click({ timeout: 5000 }).catch(() => {})
        await page.mouse.move(700, 500)
        await page.waitForTimeout(1500)
      }
      await page.waitForTimeout(6000) // the map draws
    }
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
  // --dpr 2 --width 1100 --height 760: the Devpost still (brief 41), sharp enough to crop to the chat panel
  const context = await browser.newContext({ storageState: auth, viewport: { width: Number(get('--width') ?? 1440), height: Number(get('--height') ?? 900) }, ...(get('--dpr') ? { deviceScaleFactor: Number(get('--dpr')) } : {}) })
  let k = 0
  const shot = async (page, name, note) => {
    const file = `${String(++k).padStart(2, '0')}-${name}.png`
    // Rovo's "Referencing" chip prints the page's address, site name and all: blank it before the picture (brief 41)
    await page.evaluate(() => {
      const re = /(https?:\/\/)?[a-z0-9-]+\.(atlassian\.net|jira\.com)\S*/gi
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let t; (t = walk.nextNode()); ) if ((re.lastIndex = 0, re.test(t.nodeValue))) t.nodeValue = t.nodeValue.replace(re, 'this page')
    }).catch(() => {})
    await page.screenshot({ path: resolve(outDir, file) })
    console.log(`${file}  ${note}`)
    return file
  }
  try {
    // --path /jira/servicedesk/projects/FAC/queues/...: ask from that page instead of Your work
    // --ask "What keeps breaking?": one question of your own instead of the two judge questions (brief 43)
    const answers = await runRovo(context, { outDir, host: demoHost(), shot, ...(get('--path') ? { path: get('--path') } : {}), ...(get('--ask') ? { questions: [get('--ask')] } : {}) })
    for (const a of answers) console.log(`\nQ: ${a.question}\n${a.panelText.slice(-1200)}`)
  } finally {
    await browser.close()
  }
}
