// Brief 24: compare the before and after shots of the same views, and lay each pair side by side.
//   node proof/24-diff.mjs proof/24-shots/before proof/24-shots/after proof/24-shots ["left caption" "right caption"]
// For every file name in both folders: how many pixels differ by more than 8/255 on any channel, the mean
// difference, and a side-by-side picture (before left, after right) at half size. Writes 24-diff.json there too.
import { chromium } from 'playwright'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [a, b, out] = process.argv.slice(2, 5).map((p) => resolve(p))
const [labelA = 'Before (draws every frame)', labelB = 'After (draws on demand)'] = process.argv.slice(5)
const names = readdirSync(a).filter((f) => f.endsWith('.png') && readdirSync(b).includes(f)).sort()
const browser = await chromium.launch()
const page = await browser.newPage()
const rows = []
for (const name of names) {
  const urls = [a, b].map((d) => 'data:image/png;base64,' + readFileSync(join(d, name)).toString('base64'))
  const r = await page.evaluate(async ([ua, ub, label, la, lb]) => {
    const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u })
    const [ia, ib] = await Promise.all([load(ua), load(ub)])
    const w = ia.width
    const h = ia.height
    const px = (img) => { const c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h).data }
    const da = px(ia)
    const db = px(ib)
    let over = 0
    let sum = 0
    let max = 0
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]))
      sum += d
      if (d > max) max = d
      if (d > 8) over++
    }
    // side by side at half size, with a caption strip
    const sw = Math.round(w / 2)
    const sh = Math.round(h / 2)
    const c = document.createElement('canvas')
    c.width = sw * 2 + 12
    c.height = sh + 44
    const g = c.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    g.imageSmoothingQuality = 'high'
    g.drawImage(ia, 0, 44, sw, sh)
    g.drawImage(ib, sw + 12, 44, sw, sh)
    g.fillStyle = '#172b4d'
    g.font = '600 20px system-ui, sans-serif'
    g.fillText(`${la}  ·  ${label}`, 12, 29)
    g.fillText(lb, sw + 24, 29)
    return { w, h, differPct: Math.round((over / (w * h)) * 10000) / 100, meanDiff: Math.round((sum / (w * h)) * 100) / 100, maxDiff: max, side: c.toDataURL('image/jpeg', 0.9) }
  }, [...urls, name.replace('.png', ''), labelA, labelB])
  writeFileSync(join(out, `side-${name.replace('.png', '.jpg')}`), Buffer.from(r.side.split(',')[1], 'base64'))
  delete r.side
  rows.push({ name, ...r })
  console.log(`${name}: ${r.differPct}% of pixels differ by more than 8/255, mean difference ${r.meanDiff}/255, max ${r.maxDiff}`)
}
writeFileSync(join(out, '24-diff.json'), JSON.stringify(rows, null, 2))
await browser.close()
