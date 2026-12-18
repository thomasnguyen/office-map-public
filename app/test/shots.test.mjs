// Brief 40: the Devpost shot list, the snap/click actions and the privacy check.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseAction } from '../e2e/drive.mjs'
import { privateText } from '../e2e/lib.mjs'
import { driveArgs, fileName, galleryMarkdown, parseShotsCli } from '../e2e/shots.mjs'

const { shots } = JSON.parse(readFileSync(new URL('../e2e/shots.json', import.meta.url), 'utf8'))

test('snap and click parse', () => {
  assert.equal(parseAction('snap:/tmp/a.png#om-app-root').testid, 'om-app-root')
  assert.equal(parseAction('snap:/tmp/a.png').testid, undefined)
  assert.throws(() => parseAction('snap:/tmp/a.jpg'))
  assert.deepEqual(parseAction('click:om-queue-place'), { name: 'click', testid: 'om-queue-place' })
})

test('every shot in the list is well formed, and every step parses', () => {
  const ns = new Set()
  for (const s of shots) {
    assert.ok(!ns.has(s.n), `duplicate n ${s.n}`)
    ns.add(s.n)
    assert.match(s.name, /^[a-z0-9-]+$/)
    assert.ok(['preview', 'site', 'copy', 'still', 'take'].includes(s.target), s.name)
    assert.ok(s.caption && s.caption.length < 200, s.name)
    // a still loop (brief 41) is a push-in on a picture, a take loop a cut of a recorded video: no page, no steps
    // (test/loops.test.mjs checks the loops)
    if (s.target === 'copy' || s.target === 'still' || s.target === 'take') continue
    assert.match(s.size, /^\d+x\d+$/)
    for (const step of s.steps) parseAction(step)
  }
})

test('the drive command ends with the checked snap, at 2x', () => {
  const s = shots.find((x) => x.crop && !x.loop)
  const args = driveArgs(s, { url: 'http://127.0.0.1:1/preview/' })
  assert.ok(args.includes('--dpr') && args[args.indexOf('--dpr') + 1] === '2')
  assert.ok(args.at(-1).endsWith(`${fileName(s)}#${s.crop}`))
})

test('the privacy check finds an email or a site name, and says nothing else', () => {
  assert.match(privateText('Reporter: someone@example.com'), /email/)
  assert.ok(!privateText('Reporter: someone@example.com').includes('someone@'))
  assert.match(privateText('open acme-co.atlassian.net'), /site/)
  assert.equal(privateText('Harbour is freezing again · Waiting for support'), null)
})

test('cli and gallery', () => {
  assert.equal(parseShotsCli([]).target, 'preview')
  assert.throws(() => parseShotsCli(['--target', 'prod']))
  const g = galleryMarkdown(shots)
  for (const s of shots) assert.ok(g.includes(fileName(s)))
})

test('GIF shots: film parses, the drive command films during the one action, the name ends .gif', async () => {
  const { syncCaptions } = await import('../e2e/shots.mjs')
  assert.deepEqual(parseAction('film:/tmp/a.gif@4000#om-queue-stage'), { name: 'film', file: '/tmp/a.gif', ms: 4000, testid: 'om-queue-stage' })
  assert.throws(() => parseAction('film:/tmp/a.png@4000'))
  for (const s of shots.filter((x) => x.gif)) {
    assert.ok(fileName(s).endsWith('.gif'))
    parseAction(s.action)
    const args = driveArgs(s, { url: 'http://127.0.0.1:1/preview/' })
    assert.ok(args.includes('--gpu'))
    assert.match(args.at(-2), /^film:.*\.gif@\d+/)
    assert.equal(args.at(-1), s.action)
  }
  const s = shots[0]
  const md = `x\n![old](../img/devpost/${fileName(s)})\n*old caption*\ny`
  assert.equal(syncCaptions(md, shots), `x\n![${s.caption}](../img/devpost/${fileName(s)})\n*${s.caption}*\ny`)
})
