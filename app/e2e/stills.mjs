// The story's two designed stills (brief 41, round 2), so not every picture is a UI loop over a bar:
//   docs/legal/media/still-request-path.png   one request from the help center to Rovo, in five steps
//   docs/legal/media/still-factory.png        the factory's counts
//   npm run stills [-- --briefs 42 --merged 38 --commits 305]
// 1740 px wide: the 870 px story column at 2x. The five pictures in the path are the last frames of the loops
// (docs/img/devpost/loops/<name>.gif starts on its last frame), so run npm run loops first. The counts are given on the
// command line, read off the repository by whoever runs it (the defaults are the count on 2026-12-04); the number of
// tests is counted here from app/test.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
const media = join(root, 'docs/legal/media')
const loops = join(root, 'docs/img/devpost/loops')
const font = join(root, 'app/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')

/** one request's path: [loop whose last frame is the picture, kicker, line, the crop of that frame as x,y,w,h fractions] */
export const PATH = [
  ['help-center', 'Help center', 'Click the room, pick the problem', [0, 0.28, 0.62, 0.52]],
  ['jql', 'Jira issue', 'The room is an issue property', [0.1, 0.1, 0.8, 0.52]],
  ['queue-in-jira', 'The queue', 'A pin on the map, in Jira', [0.2, 0.1, 0.8, 0.6]],
  ['room-note', 'Room note', 'The fix, approved by a person', [0.42, 0.04, 0.58, 0.62]],
  ['rovo', 'Rovo', 'The agent answers by room', [0.69, 0.06, 0.31, 0.56]],
]

/** how many tests `npm test` runs: the test( calls in app/test */
export function countTests() {
  const dir = join(root, 'app/test')
  return readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).reduce((n, f) => n + (readFileSync(join(dir, f), 'utf8').match(/^\s*test\(/gm) ?? []).length, 0)
}

const CSS = `@font-face{font-family:Inter;src:url("file://${font}") format("woff2");font-weight:100 900}
  html,body{margin:0;background:#fff}
  #f{width:1740px;box-sizing:border-box;padding:56px 60px 60px;font-family:Inter,system-ui,sans-serif;color:#172b4d;background:#f4f6fa}
  h1{margin:0 0 8px;font-size:58px;font-weight:800;letter-spacing:-.03em}
  .sub{margin:0 0 40px;font-size:30px;font-weight:500;color:#44546f}
  .row{display:flex;align-items:stretch;gap:0}
  .card{flex:1;background:#fff;border:2px solid #dcdfe4;border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
  .card .pic{height:230px;background:#c3d2e6 center/cover no-repeat;border-bottom:2px solid #dcdfe4}
  .card .t{padding:20px 20px 24px}
  .k{font-size:21px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0c66e4;margin:0 0 6px}
  .n{display:inline-block;width:34px;height:34px;line-height:34px;border-radius:50%;background:#172b4d;color:#fff;text-align:center;font-size:20px;font-weight:700;margin-right:10px;letter-spacing:0}
  .l{font-size:30px;font-weight:650;line-height:1.16;letter-spacing:-.012em;margin:0}
  .arrow{flex:none;width:44px;display:grid;place-items:center;font-size:40px;font-weight:700;color:#8590a2}
  .nums{display:flex;gap:28px}
  .num{flex:1;background:#fff;border:2px solid #dcdfe4;border-radius:18px;padding:34px 32px 30px}
  .num b{display:block;font-size:132px;font-weight:800;letter-spacing:-.045em;line-height:.95;color:#172b4d}
  .num span{display:block;margin-top:14px;font-size:32px;font-weight:650}
  .num small{display:block;margin-top:6px;font-size:23px;font-weight:500;color:#44546f;line-height:1.3}
  .foot{margin:34px 0 0;font-size:26px;font-weight:500;color:#44546f}`

function pathHtml(pics) {
  const cards = PATH.map(([name, k, l], i) => `<div class="card"><div class="pic" style="background-image:url('${pics[name]}')"></div><div class="t"><p class="k"><span class="n">${i + 1}</span>${k}</p><p class="l">${l}</p></div></div>`)
  return `<div id="f"><h1>One request, start to finish</h1><p class="sub">Every step is a place Atlassian already gave the team. Office Map adds the room.</p><div class="row">${cards.join('<div class="arrow">›</div>')}</div></div>`
}

function factoryHtml(c) {
  const box = (n, what, more) => `<div class="num"><b>${n}</b><span>${what}</span><small>${more}</small></div>`
  return `<div id="f"><h1>The overnight factory, counted</h1><p class="sub">One page per brief. One worktree per build. Two reviewers on every lane.</p><div class="nums">
    ${box(c.briefs, 'briefs written', 'each with "Done when" lines a check or a screenshot can settle')}
    ${box(c.merged, 'lanes merged', 'each reviewed by two models first')}
    ${box(c.commits, 'commits', `since ${c.since}`)}
    ${box(c.tests, 'tests', 'run by npm test on every lane')}
  </div><p class="foot">Counted from the repository on ${c.on}.</p></div>`
}

async function main() {
  const argv = process.argv.slice(2)
  const get = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d)
  const counts = { briefs: get('--briefs', '42'), merged: get('--merged', '38'), commits: get('--commits', '305'), since: get('--since', '3 Dec 2026'), on: get('--on', '4 Dec 2026'), tests: countTests() }
  mkdirSync(media, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'stills-'))
  const browser = await chromium.launch()
  try {
    // each picture: the loop's last frame, cropped to the part that tells the step
    const pics = {}
    for (const [name, , , [x, y, w, h]] of PATH) {
      const gif = join(loops, `${name}.gif`)
      if (!existsSync(gif)) throw new Error(`no ${gif}: npm run loops first`)
      const out = join(tmp, `${name}.png`)
      const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', gif, '-frames:v', '1', '-vf', `crop=iw*${w}:ih*${h}:iw*${x}:ih*${y}`, out], { encoding: 'utf8' })
      if (r.status !== 0) throw new Error(`ffmpeg: ${(r.stderr || '').trim().split('\n').at(-1)}`)
      pics[name] = `${name}.png`
    }
    for (const [file, html] of [['still-request-path', pathHtml(pics)], ['still-factory', factoryHtml(counts)]]) {
      const page = await browser.newPage({ viewport: { width: 1740, height: 900 } })
      const src = join(tmp, `${file}.html`)
      writeFileSync(src, `<!doctype html><meta charset="utf-8"><style>${CSS}</style>${html}`)
      await page.goto(`file://${src}`)
      await page.evaluate(() => document.fonts.ready)
      await page.locator('#f').screenshot({ path: join(media, `${file}.png`) })
      await page.close()
      console.log(`ok   docs/legal/media/${file}.png`)
    }
    console.log(`     counts: ${counts.briefs} briefs, ${counts.merged} merged, ${counts.commits} commits since ${counts.since}, ${counts.tests} tests`)
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1) })
