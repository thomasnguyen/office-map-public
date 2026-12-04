// Brief 10 proof: puts the Office Map guide macro on a Confluence page on the demo site and screenshots it.
// Uses the owner's saved login (factory/state/auth.json). Creates the page once ("Sample: Office guide
// (Office Map test)"), reuses it on later runs, and never touches any other page.
//   node e2e/confluence-guide.mjs [--space KEY] [--headed] [--prefix 10]
// --prefix names the proof files (<prefix>-confluence-macro.png ...), so a later brief doesn't overwrite brief 10's.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, mainRepoRoot, DEFAULT_AUTH } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const proof = resolve(here, '..', 'proof')
const args = parseArgs(process.argv.slice(2), { space: 'str', headed: 'bool', prefix: 'str' })
const PREFIX = /^[\w-]+$/.test(args.prefix ?? '') ? args.prefix : '10'
const host = JSON.parse(readFileSync(resolve(mainRepoRoot(), 'factory', 'config.local.json'), 'utf8')).demoSite
const base = `https://${host}`
const APP = readFileSync(resolve(here, '..', 'manifest.yml'), 'utf8').match(/ari:cloud:ecosystem::app\/([0-9a-f-]+)/)[1]
const ENV = 'a17abc89-b8b4-40ce-854f-047c3e4d5449' // development
const MACRO = 'office-map-guide'
const TITLE = 'Sample: Office guide (Office Map test)'
const log = (...a) => console.log('[guide]', ...a)

const browser = await chromium.launch({ headless: !args.headed, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ storageState: DEFAULT_AUTH, viewport: { width: 1440, height: 1000 } })
const api = context.request
const H = { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' }
const json = async (r, what) => {
  if (!r.ok()) throw new Error(`${what}: HTTP ${r.status()} ${(await r.text()).slice(0, 300)}`)
  return r.json()
}

// a space the owner can write to: --space, else their personal space, else the first global one
const spaces = (await json(await api.get(`${base}/wiki/api/v2/spaces?limit=50`, { headers: H }), 'list spaces')).results
log('spaces:', spaces.map((s) => `${s.key} (${s.type})`).join(', '))
const space = (args.space && spaces.find((s) => s.key === args.space)) || spaces.find((s) => s.type === 'global') || spaces[0]
if (!space) throw new Error('no Confluence space visible to this login')

// only ever our own page, found by exact title
const found = await json(await api.get(`${base}/wiki/api/v2/pages?title=${encodeURIComponent(TITLE)}&space-id=${space.id}&limit=5`, { headers: H }), 'find page')
let page = found.results.find((p) => p.title === TITLE)
if (!page) {
  const localId = crypto.randomUUID()
  const adf = {
    type: 'doc',
    version: 1,
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Test page for the Office Map Confluence macro. The requests come live from Jira; any marked sample are invented.' }] },
      {
        type: 'extension',
        attrs: {
          extensionType: 'com.atlassian.ecosystem',
          extensionKey: `${APP}/${ENV}/static/${MACRO}`,
          parameters: { localId, extensionId: `ari:cloud:ecosystem::extension/${APP}/${ENV}/static/${MACRO}`, extensionTitle: 'Office Map guide' },
          layout: 'full-width',
          localId,
        },
      },
    ],
  }
  page = await json(
    await api.post(`${base}/wiki/api/v2/pages`, { headers: H, data: { spaceId: space.id, status: 'current', title: TITLE, body: { representation: 'atlas_doc_format', value: JSON.stringify(adf) } } }),
    'create page',
  )
  log('created page', page.id, 'in', space.key)
} else log('reusing page', page.id, 'in', space.key)

const url = `${base}/wiki/spaces/${space.key}/pages/${page.id}`
writeFileSync(resolve(proof, `${PREFIX}-page-url.txt`), url + '\n')
const tab = await context.newPage()
const consoleLines = []
tab.on('console', (m) => consoleLines.push(`${m.type()}: ${m.text()}`))
await tab.goto(url, { waitUntil: 'domcontentloaded' })
const frame = tab.frameLocator('iframe[src*="cdn.prod.atlassian-dev.net"], iframe[data-testid*="hosted-resources-iframe"]').first()
await frame.locator('[data-testid="office-guide"]').waitFor({ timeout: 90_000 })
await frame.locator('[data-testid="data-source"][data-source="jira"]').waitFor({ timeout: 60_000 }).catch(() => log('requests did not finish loading'))
await tab.waitForTimeout(6000) // let the scene settle
const source = await frame.locator('[data-testid="data-source"]').innerText()
const issues = await frame.locator('[data-testid="known-issues"]').innerText()
log('source:', source)
log('known issues:', issues.replace(/\s+/g, ' ').slice(0, 300))
await frame.locator('[data-testid="office-guide"]').scrollIntoViewIfNeeded()
await tab.screenshot({ path: resolve(proof, `${PREFIX}-confluence-macro.png`) })
await frame.locator('[data-testid="office-guide"]').screenshot({ path: resolve(proof, `${PREFIX}-confluence-macro-only.png`) })
writeFileSync(resolve(proof, `${PREFIX}-confluence-run.log`), [`url: ${url}`, `source: ${source}`, `known issues: ${issues}`, '--- console (office-map) ---', ...consoleLines.filter((l) => l.includes('office-map'))].join('\n') + '\n')
log('url:', url)
await browser.close()
