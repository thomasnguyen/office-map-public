// Brief 15: turn the textures OpenAI generated (through the Codex CLI's built-in image tool, see 15-REPORT.md)
// into small tileable WebP files for the scene.
//   node app/proof/15-textures.mjs <folder with the generated PNGs>
// Per texture: scale to 512, blend the left/right and top/bottom edges so it repeats without a seam,
// bring the average colour to the palette value the material expects, write WebP.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = resolve(process.argv[2] ?? '/tmp/15-tex')
const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../static/office-map/src/scene/textures')
mkdirSync(outDir, { recursive: true })

/** mean: the average colour after processing (0..1). grey: drop the hue so the material's own colour tints it. */
const JOBS = [
  { name: 'carpet', mean: [0.95, 0.95, 0.95], grey: true, contrast: 0.9 },
  { name: 'oak-floor', mean: [0.96, 0.945, 0.915], contrast: 1.15 },
  { name: 'floor-tile', mean: [0.93, 0.95, 0.958], contrast: 0.85 },
  { name: 'birch-top', mean: [0.905, 0.85, 0.755], contrast: 1.1 },
  { name: 'fabric', mean: [0.93, 0.93, 0.93], grey: true, contrast: 1 },
  { name: 'wall-paint', mean: [0.985, 0.985, 0.985], grey: true, contrast: 1.6 },
  { name: 'terrazzo', mean: [0.95, 0.945, 0.935], contrast: 0.7 },
]

const browser = await chromium.launch()
const page = await browser.newPage()
let total = 0
for (const job of JOBS) {
  const file = join(src, `${job.name}.png`)
  if (!existsSync(file)) { console.log(`skip ${job.name}: no ${file}`); continue }
  const b64 = readFileSync(file).toString('base64')
  const png = await page.evaluate(async ({ b64, job }) => {
    const S = 512
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    // trim 2% off each side: generated images often have a soft edge
    const m = img.width * 0.02
    g.drawImage(img, m, m, img.width - 2 * m, img.height - 2 * m, 0, 0, S, S)
    const id = g.getImageData(0, 0, S, S)
    const d = new Float32Array(id.data)
    const band = S * 0.2
    const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
    // one axis at a time: the middle of the picture, which has no seam, is what ends up at the edges
    for (const axis of [0, 1]) {
      const from = d.slice()
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const p = axis === 0 ? x : y
        const w = smooth(Math.min(p, S - 1 - p) / band)
        const sx = axis === 0 ? (x + S / 2) % S : x
        const sy = axis === 1 ? (y + S / 2) % S : y
        const i = (y * S + x) * 4
        const j = (sy * S + sx) * 4
        for (let k = 0; k < 3; k++) d[i + k] = from[i + k] * w + from[j + k] * (1 - w)
      }
    }
    const n = S * S
    if (job.grey) for (let i = 0; i < n * 4; i += 4) d[i] = d[i + 1] = d[i + 2] = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    for (let k = 0; k < 3; k++) {
      let sum = 0
      for (let i = k; i < n * 4; i += 4) sum += d[i]
      const mean = sum / n
      const target = job.mean[k] * 255
      for (let i = k; i < n * 4; i += 4) d[i] = target + (d[i] - mean) * (target / mean) * job.contrast
    }
    for (let i = 0; i < n * 4; i++) id.data[i] = i % 4 === 3 ? 255 : Math.max(0, Math.min(255, Math.round(d[i])))
    g.putImageData(id, 0, 0)
    return c.toDataURL('image/png').split(',')[1]
  }, { b64, job })
  const tmp = join(outDir, `${job.name}.tmp.png`)
  const out = join(outDir, `${job.name}.webp`)
  writeFileSync(tmp, Buffer.from(png, 'base64'))
  execFileSync('cwebp', ['-quiet', '-q', '84', tmp, '-o', out])
  rmSync(tmp)
  const kb = statSync(out).size / 1024
  total += kb
  console.log(`${job.name}.webp  512x512  ${kb.toFixed(0)} KB`)
}
console.log(`total ${total.toFixed(0)} KB`)
await browser.close()
