import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { runTour } from './tour-path.mjs'
const out = process.argv[2]; mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const context = await browser.newContext({ viewport: { width: 1040, height: 684 } })
await context.addInitScript(() => {
  window.__officeMapE2E = true
  if (!sessionStorage.getItem('seeded')) {
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('office-map.space.v1', JSON.stringify({ projectKey: 'FAC', projectName: 'Facilities', serviceDeskId: '5', requestTypeId: '45', requestTypeName: 'Request a new desk or chair', setAt: '', setBy: 'dry' }))
  }
})
const page = await context.newPage()
let n = 0; const failures = []
const shot = async (name, note, target = page) => { await target.screenshot({ path: resolve(out, `${String(++n).padStart(2, '0')}-${name}.png`) }); console.log(`  shot ${name}: ${note}`) }
const step = async (name, fn) => { try { await fn(); return true } catch (e) { failures.push(name); console.error(`FAIL ${name}: ${e.message.split('\n')[0]}`); return false } }
const findFrame = async (sel) => { await page.locator(sel).first().waitFor({ timeout: 30000 }); return page.mainFrame() }
const r = await runTour({ page, context, step, shot, timeout: 60000, findFrame, queueUrl: 'http://localhost:5236/?standin=empty', projectKey: 'FAC', log: console.log })
console.log(JSON.stringify({ before: r.before, chose: r.chose, after: r.after, done: r.done, removed: r.removed, failures }))
await browser.close()
