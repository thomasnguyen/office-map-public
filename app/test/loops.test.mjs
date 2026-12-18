// The Devpost loops (brief 41): the shot list's loop entries parse, their drive commands are well formed, and the
// trim keeps what moves. The takes themselves are proven by the contact sheets in app/proof/41-loops/.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseAction, parseCli } from '../e2e/drive.mjs'
import { loopArgs, MAX_MS, parseLoopsCli, trimIdle } from '../e2e/loops.mjs'
import { galleryItems, syncCaptions, MEDIA_URL } from '../e2e/shots.mjs'

const { shots, gallery } = JSON.parse(readFileSync(new URL('../e2e/shots.json', import.meta.url), 'utf8'))
const loops = shots.filter((s) => s.loop)

test('the loop list: enough of them, unique names, captions Devpost will not cut', () => {
  assert.ok(loops.length >= 12, `${loops.length} loops`)
  assert.equal(new Set(loops.map((s) => s.name)).size, loops.length)
  for (const s of loops) {
    assert.ok(['preview', 'site', 'still', 'take'].includes(s.target), s.name)
    // a take entry: a recorded video, a window of it in seconds, and a box inside its frame
    if (s.target === 'take') assert.ok(s.from && s.at?.length === 2 && s.at[0] < s.at[1] && s.box?.length === 4, `${s.name}: from, at, box`)
    assert.ok(s.caption.length <= 140, `${s.name}: ${s.caption.length} characters`)
    // five seconds of take at most: six with the one-second hold on the last frame (a seamless loop, hold 0, may
    // take the whole six)
    const most = MAX_MS + (s.hold === 0 ? 1000 : 0)
    assert.ok((s.ms ?? 4200) <= most, `${s.name}: ${s.ms} ms is over ${most}`)
    // the bar burned in under the frame: a kicker and one short sentence
    assert.ok(Array.isArray(s.card) && s.card.length === 2 && s.card[0].length <= 36 && s.card[1].length <= 72, `${s.name}: card`)
  }
  for (const n of gallery) assert.ok(loops.some((s) => s.name === n), `gallery names ${n}, which is not a loop`)
})

test('every filmed step is an action drive.mjs knows, and the command films before the acts', () => {
  assert.deepEqual(parseAction('loop:/tmp/take@4200#om-app-root'), { name: 'loop', dir: '/tmp/take', ms: 4200, testid: 'om-app-root' })
  assert.deepEqual(parseAction('beat:900'), { name: 'beat', ms: 900 })
  assert.deepEqual(parseAction('orbit:-110@2600'), { name: 'orbit', px: -110, ms: 2600 })
  assert.deepEqual(parseAction('scroll:460@2400'), { name: 'scroll', px: 460, ms: 2400 })
  assert.deepEqual(parseAction('ask:What_keeps_breaking?'), { name: 'ask', text: 'What keeps breaking?' })
  assert.deepEqual(parseAction('fold'), { name: 'fold' })
  // `list` is the older action that prints the queue's rows: folding the list away must not be spelled list:hide
  assert.deepEqual(parseAction('list'), { name: 'list' })
  assert.throws(() => parseAction('loop:/tmp/take'))
  for (const s of loops.filter((x) => x.target === 'still')) for (const a of s.shoot ?? []) parseAction(a)
  for (const s of loops.filter((x) => x.target !== 'still' && x.target !== 'take')) {
    for (const a of [...s.steps, ...s.acts]) parseAction(a)
    const args = loopArgs(s, '/tmp/take', s.target === 'preview' ? { url: 'http://127.0.0.1:1/preview/' } : { site: 'demo' })
    const at = args.findIndex((a) => a.startsWith('loop:/tmp/take@'))
    assert.ok(at > 0, s.name)
    assert.deepEqual(args.slice(at + 1), s.acts)
    // the preview films on the GPU; inside Jira that mode draws the app's frame at half size, so those don't
    assert.equal(args.includes('--gpu'), s.target === 'preview', s.name)
    assert.equal(args[args.indexOf('--dpr') + 1], '2')
  }
})

test('trim: a still start is cut to its last frames, a still middle is shortened, the tail is one frame', () => {
  const h = [...Array(30).fill('a'), 'b', 'c', ...Array(50).fill('d'), 'e', ...Array(40).fill('f')]
  const keep = trimIdle(h, { lead: 10, gap: 20 })
  assert.deepEqual(keep.slice(0, 10), [20, 21, 22, 23, 24, 25, 26, 27, 28, 29])
  assert.equal(keep.filter((i) => h[i] === 'd').length, 20)
  assert.equal(keep.filter((i) => h[i] === 'f').length, 1)
  assert.deepEqual(trimIdle(['a', 'b', 'c']), [0, 1, 2])
})

test('cli, gallery and captions', () => {
  assert.equal(parseLoopsCli([]).site, 'fresh')
  assert.deepEqual(parseLoopsCli(['--only', 'tour,rovo', '--keep']).only, ['tour', 'rovo'])
  assert.throws(() => parseLoopsCli(['--fast']))
  assert.equal(parseLoopsCli(['--hq']).hq, true)
  // --hq films at 60 fps: drive.mjs steps the page's clock 1000/60 ms a frame
  const hq = loopArgs(loops.find((x) => x.target === 'preview'), '/tmp/take', { url: 'http://127.0.0.1:1/preview/', fps: 60 })
  assert.equal(hq[hq.indexOf('--loop-fps') + 1], '60')
  assert.equal(parseCli(['--loop-fps', '60', 'queue']).flags['loop-fps'], '60')
  assert.deepEqual(parseAction('dolly:-400'), { name: 'dolly', px: -400 })
  const g = galleryItems(shots, gallery)
  assert.ok(g.length >= 15, `${g.length} gallery items`)
  // the designed still first (Devpost shows it until the video is in), then the loops as GIFs
  assert.ok(g[0].src.endsWith('thumb.jpg'))
  assert.ok(g.slice(1).every((x) => x.src.endsWith('.gif')) && g.every((x) => x.caption && x.caption.length <= 140))
  // a loop's caption is its alt text; no caption line under it, the bar is burned in
  const s = loops[0]
  const md = `x\n![old](${MEDIA_URL}${s.name}.avif)\ny`
  assert.equal(syncCaptions(md, shots), `x\n![${s.caption}](${MEDIA_URL}${s.name}.avif)\ny`)
})

test('the story shows loops, each one in the list, and designed stills (still-*.png)', () => {
  const story = readFileSync(new URL('../../docs/devpost/story.md', import.meta.url), 'utf8')
  const images = [...story.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1])
  assert.ok(images.length >= 12, `${images.length} images`)
  // a designed still (npm run stills) is the one kind of picture that isn't a loop; a plain screenshot never is
  const stills = images.filter((u) => /\/still-[\w-]+\.png$/.test(u))
  assert.ok(stills.every((u) => u.startsWith(MEDIA_URL)) && stills.length <= 4, `${stills.length} stills`)
  assert.ok(images.length - stills.length >= 12, `${images.length - stills.length} loops`)
  for (const u of images.filter((x) => !stills.includes(x))) {
    assert.ok(u.startsWith(MEDIA_URL) && u.endsWith('.avif'), `${u} is not a published loop`)
    assert.ok(loops.some((s) => `${MEDIA_URL}${s.name}.avif` === u), `${u} is not in shots.json`)
  }
})
