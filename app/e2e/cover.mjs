// The Devpost cover and the gallery's first image (brief 41), from one command: npm run cover
//   docs/img/devpost/cover.jpg   1500x1000, 3:2, a still. The card in the project gallery: the same design as the
//                                thumb, cut to Devpost's 3:2
//   docs/img/devpost/thumb.jpg   1600x900. The first gallery image, which Devpost shows until the video is in: the
//                                repeat-problem view (the office as glass, the pipe, the count) and one question
// Both are the public preview's own pixels: drive.mjs shoots the map alone (bare) at 2x, and a page sets the type
// over it in the app's typeface.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serveDocsLegal } from './shots.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
const out = join(root, 'docs/img/devpost')
const font = join(root, 'app/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')

/** the pictures: [file, drive.mjs steps before `bare`] */
const TAKES = {
  office: ['queue', 'tour:hide', 'fold', 'floor:both', 'wait:3000'],
  pipe: ['queue', 'tour:hide', 'fold', 'repeat', 'repeat:1', 'wait:1500'],
}

/** one page per picture: the take behind (its left and top in px, its scale; the take is 1500 px wide at 1), the words over it */
export const PAGES = {
  // the cover is the thumb's design at 3:2 (round 2 of the review): the question over the pipe. Devpost prints the
  // name under the card anyway
  cover: {
    w: 1500, h: 1000, take: 'pipe', place: { left: 255, top: 20, scale: 1 },
    html: `<div class="words" style="left:84px;top:92px">
      <p class="tag">Office Map · for Jira Service Management</p>
      <h1 style="font-size:116px;max-width:760px">Which room keeps breaking?</h1>
      <p class="line" style="font-size:48px;max-width:680px">Every facilities request, on a 3D map of your office</p></div>`,
  },
  thumb: {
    w: 1600, h: 900, take: 'pipe', place: { left: 372, top: -20, scale: 1 },
    html: `<div class="words" style="left:90px;top:96px">
      <p class="tag">Office Map · for Jira Service Management</p>
      <h1 style="font-size:124px;max-width:820px">Which room keeps breaking?</h1>
      <p class="line" style="font-size:46px;max-width:700px">Every facilities request, on a 3D map of your office</p></div>`,
  },
}

const CSS = `@font-face{font-family:Inter;src:url("file://${font}") format("woff2");font-weight:100 900}
  html,body{margin:0;background:#c3d2e6;overflow:hidden}
  #f{position:relative;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#172b4d}
  #f img{position:absolute;-webkit-mask-image:linear-gradient(to right,transparent,#000 13%),linear-gradient(to bottom,transparent,#000 12%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent,#000 13%),linear-gradient(to bottom,transparent,#000 12%);mask-composite:intersect}
  .words{position:absolute}
  .tag{display:inline-block;margin:0 0 26px;padding:11px 24px;border-radius:999px;background:#172b4d;color:#fff;font-size:36px;font-weight:650;letter-spacing:.01em}
  h1{margin:0;font-weight:800;letter-spacing:-.035em;line-height:.98}
  .line{margin:26px 0 0;font-weight:650;letter-spacing:-.015em;line-height:1.12;color:#253858}`

async function main() {
  if (!existsSync(join(root, 'docs/legal/preview/index.html'))) throw new Error('no preview build: npm run build:preview first')
  mkdirSync(out, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'cover-'))
  const server = await serveDocsLegal()
  const browser = await chromium.launch()
  try {
    const url = `http://127.0.0.1:${server.address().port}/preview/`
    for (const [name, steps] of Object.entries(TAKES)) {
      // (not spawnSync: this process is also the file server the page loads from)
      const r = await new Promise((done) => {
        const p = spawn(process.execPath, [join(here, 'drive.mjs'), '--url', url, '--gpu', '--dpr', '2', '--width', '1500', '--height', '1000', ...steps, 'bare', `snap:${join(tmp, `${name}.png`)}#om-queue-stage`], { stdio: ['ignore', 'pipe', 'pipe'] })
        let text = ''
        p.stdout.on('data', (d) => (text += d))
        p.stderr.on('data', (d) => (text += d))
        p.on('close', (code) => done({ code, text }))
      })
      if (r.code !== 0) throw new Error(`${name}: ${(r.text.match(/FAIL .*/g) ?? ['drive.mjs failed']).join(' | ')}`)
    }
    for (const [name, p] of Object.entries(PAGES)) {
      const page = await browser.newPage({ viewport: { width: p.w, height: p.h } })
      // a file of its own: a page made with setContent may not load file:// pictures or fonts
      const file = join(tmp, `${name}.html`)
      writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><div id="f" style="width:${p.w}px;height:${p.h}px">
        <img src="${p.take}.png" style="left:${p.place.left}px;top:${p.place.top}px;width:${Math.round(1500 * p.place.scale)}px">${p.html}</div>`)
      await page.goto(`file://${file}`)
      await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]))
      await page.locator('#f').screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 92 })
      await page.close()
      console.log(`ok   docs/img/devpost/${name}.jpg  ${p.w}x${p.h}`)
    }
  } finally {
    await browser.close()
    server.close()
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1) })
