// Brief 25: before | after, side by side, one picture per surface.
//   node proof/25-pairs.mjs <beforeDir> <afterDir> <outDir> [--only name,name] [--match -wide] [--half 1040]
// Pairs files by name. Each half is drawn at --half CSS px wide (default 1040: the app's frame at 1:1).
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const [beforeDir, afterDir, outDir, ...rest] = process.argv.slice(2)
if (!outDir) {
  console.error('usage: 25-pairs.mjs <beforeDir> <afterDir> <outDir> [--only a,b] [--half px]')
  process.exit(2)
}
const flag = (name, fallback) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : fallback)
const only = flag('only', '').split(',').filter(Boolean)
const match = flag('match', '')
const half = Number(flag('half', '1040'))
mkdirSync(outDir, { recursive: true })

const names = readdirSync(afterDir)
  .filter((f) => /\.(png|jpg)$/.test(f) && !f.includes('FAILED') && existsSync(resolve(beforeDir, f)))
  .filter((f) => !only.length || only.some((o) => f.startsWith(o)))
  .filter((f) => f.includes(match))
  .sort()

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: half * 2 + 36, height: 800 }, deviceScaleFactor: 1 })
for (const f of names) {
  // inline: a blank page may not load file:// pictures
  const src = (dir) => `data:image/${f.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${readFileSync(resolve(dir, f)).toString('base64')}`
  await page.setContent(`<!doctype html><style>
    body { margin: 0; padding: 12px; background: #fff; font: 600 13px/1 -apple-system, 'Helvetica Neue', sans-serif; color: #172b4d; }
    .row { display: flex; gap: 12px; }
    figure { margin: 0; }
    figcaption { padding: 0 0 8px 2px; }
    img { display: block; width: ${half}px; height: auto; outline: 1px solid #dcdfe4; }
  </style><div class="row" id="pair">
    <figure><figcaption>Before</figcaption><img src="${src(beforeDir)}"></figure>
    <figure><figcaption>After</figcaption><img src="${src(afterDir)}"></figure>
  </div>`)
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))
  const out = resolve(outDir, f.replace(/\.(png|jpg)$/, '.jpg'))
  await page.locator('body').screenshot({ path: out, type: 'jpeg', quality: 88 })
  console.log(`pair ${out}`)
}
await browser.close()
