// Opens a real Chromium window at Office Map's queue page so the owner can log in to Atlassian.
// The login is saved to <repo>/factory/state/auth.json (gitignored) when the owner closes the
// window or presses Enter here. Never prints the saved cookies.
//
//   node app/e2e/save-session.mjs [--site dev|demo] [--project FAC] [--url <page>] [--auth <file>]
import { chromium } from 'playwright'
import { writeFileSync, mkdirSync, chmodSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs, queuePageUrl, DEFAULT_AUTH } from './lib.mjs'

const args = parseArgs(process.argv.slice(2), { site: 'str', project: 'str', url: 'str', auth: 'str' })
const target = queuePageUrl(args)
const authFile = args.auth ?? DEFAULT_AUTH

const browser = await chromium.launch({ headless: false })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

// A window close tears the context down before we could ask it for cookies, so keep a fresh copy.
let last = null
let saved = false
const snapshot = async () => {
  try { last = await context.storageState() } catch { /* context already closing */ }
}
const timer = setInterval(snapshot, 1500)

const save = async (why) => {
  if (saved) return
  saved = true
  clearInterval(timer)
  await snapshot()
  if (!last) { console.error('No session captured; nothing saved.'); process.exit(1) }
  mkdirSync(dirname(authFile), { recursive: true })
  writeFileSync(authFile, JSON.stringify(last), { mode: 0o600 })
  chmodSync(authFile, 0o600)
  console.log(`Saved session (${last.cookies.length} cookies) to ${authFile} [${why}]`)
  await browser.close().catch(() => {})
  process.exit(0)
}

page.on('close', () => save('window closed'))
browser.on('disconnected', () => save('browser closed'))
process.stdin.on('data', () => save('Enter pressed'))

console.log(`Opening ${target}`)
console.log('Log in to Atlassian in the window. When the Office Map page shows, close the window (or press Enter here).')
await page.goto(target).catch((e) => console.log(`Page load: ${e.message.split('\n')[0]}`))
