// Brief 38: re-shoot the install page (docs/img/judges-consent.png) now that the app asks for one more permission.
// Opens the install link from docs/judges.md with the owner's saved login and takes a picture. It clicks nothing.
//   node proof/38-consent-shot.mjs <out.png>
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_AUTH } from '../e2e/lib.mjs'

const out = resolve(process.argv[2] ?? 'proof/38-site-fresh/install-page.png')
const link = readFileSync(new URL('../../docs/judges.md', import.meta.url), 'utf8').match(/^\[install\]:\s*(\S+)/m)?.[1]
if (!link) throw new Error('no [install] link in docs/judges.md')
const browser = await chromium.launch()
const context = await browser.newContext({ storageState: DEFAULT_AUTH, viewport: { width: 800, height: 900 }, deviceScaleFactor: 2 })
const page = await context.newPage()
await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 90_000 })
const host = new URL(page.url()).hostname
if (/(^|\.)id\.atlassian\.com$/.test(host)) throw new Error('landed on a login page: the saved session does not cover the install page')
await page.getByText('Permissions', { exact: true }).first().waitFor({ timeout: 60_000 })
await page.waitForTimeout(2500)
const perms = await page.locator('text=/^(View|Create|App Storage|Share data|Manage|Take|Administer).{3,80}$/').allTextContents()
console.log(`install page on ${host}; permissions listed:\n${[...new Set(perms.map((p) => p.trim()))].map((p) => `  - ${p}`).join('\n')}`)
// from the app's name down: Atlassian's own header (with the signed-in person's avatar) stays out of the picture
const height = await page.evaluate(() => document.documentElement.scrollHeight)
const top = 75
await page.screenshot({ path: out, fullPage: true, clip: { x: 0, y: top, width: 800, height: height - top } })
console.log(`shot ${out}`)
await browser.close()
