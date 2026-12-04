// One-off login saver for when Google refuses sign-in in a Playwright-launched browser.
// Opens your real Google Chrome as a normal app (fresh profile, nothing automated during login),
// you log in, press Enter here, and only then does this attach and save the session to
// factory/state/auth.json (mode 600, gitignored). Never prints cookie values.
//
//   node factory/save-session-chrome.mjs [--site demo|dev]
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { writeFileSync, chmodSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '..')
const { chromium } = createRequire(resolve(repo, 'app', 'package.json'))('playwright')
const { queuePageUrl, DEFAULT_AUTH } = await import(resolve(repo, 'app', 'e2e', 'lib.mjs'))

const site = process.argv.includes('--site') ? process.argv[process.argv.indexOf('--site') + 1] : 'demo'
const url = queuePageUrl({ site })
const port = 9333
const profile = resolve(here, 'state', 'chrome-login-profile')
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const proc = spawn(chrome, [
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  url,
], { stdio: 'ignore', detached: true })
proc.unref()

console.log(`Chrome is opening ${url}`)
console.log('Log in there (Continue with Google works). Click "Allow access" if the app asks.')
console.log('When you can see the 3D office, come back here and press Enter.')
const rl = createInterface({ input: process.stdin, output: process.stdout })
await rl.question('')
rl.close()

const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
const context = browser.contexts()[0]
const state = await context.storageState()
// Playwright's own Chromium rejects partitioned cookies that real Chrome keeps; drop them.
state.cookies = state.cookies.filter((c) => !('partitionKey' in c)).map(({ _crHasCrossSiteAncestor, ...c }) => c)
mkdirSync(dirname(DEFAULT_AUTH), { recursive: true })
writeFileSync(DEFAULT_AUTH, JSON.stringify(state), { mode: 0o600 })
chmodSync(DEFAULT_AUTH, 0o600)
const atlassian = state.cookies.filter((c) => c.domain.includes('atlassian')).length
console.log(`Saved session (${state.cookies.length} cookies, ${atlassian} from Atlassian) to ${DEFAULT_AUTH}`)
await browser.close().catch(() => {})
process.exit(0)
