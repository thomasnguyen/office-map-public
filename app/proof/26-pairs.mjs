// Brief 26: tiles each before shot beside its after shot, for the side-by-side review.
//   node app/proof/26-pairs.mjs      → app/proof/26-pairs/<local|site>-<name>.png
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '26-pairs')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 2000, height: 800 }, deviceScaleFactor: 1 })

for (const where of ['local', 'site']) {
  const before = resolve(here, `26-before-${where}`)
  const after = resolve(here, `26-after-${where}`)
  if (!existsSync(before) || !existsSync(after)) continue
  for (const name of readdirSync(before).filter((f) => f.endsWith('.png'))) {
    if (!existsSync(resolve(after, name))) continue
    // inlined: a page made with setContent can't load file: pictures
    const img = (dir) => `data:image/png;base64,${readFileSync(resolve(dir, name)).toString('base64')}`
    await page.setContent(`<body style="margin:0;padding:16px;background:#fff;font:600 15px system-ui;color:#172b4d">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start">
        <div>Before<br><img src="${img(before)}" style="width:100%;margin-top:8px;border:1px solid #dcdfe4"></div>
        <div>After<br><img src="${img(after)}" style="width:100%;margin-top:8px;border:1px solid #dcdfe4"></div>
      </div></body>`)
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))
    await page.screenshot({ path: resolve(out, `${where}-${name}`), fullPage: true })
    console.log(`pair ${where}-${name}`)
  }
}
await browser.close()
