// The demo video's takes (e2e/takes.mjs): the drive.mjs actions they added, and each take's command line.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseAction, parseCli } from '../e2e/drive.mjs'
import { keysFromList, parseTakesCli, takeArgs, VIDEO } from '../e2e/takes.mjs'

test('the video actions parse', () => {
  assert.deepEqual(parseAction('hover:text:Something_smells_burnt'), { name: 'hover', text: 'Something smells burnt' })
  assert.deepEqual(parseAction('hover:om-queue-place'), { name: 'hover', testid: 'om-queue-place' })
  assert.deepEqual(parseAction('rest:.8,.12'), { name: 'rest', x: 0.8, y: 0.12 })
  assert.deepEqual(parseAction('type:jql-builder.search-field=Sample'), { name: 'type', testid: 'jql-builder.search-field', text: 'Sample' })
  assert.deepEqual(parseAction('resolve:tap@l1-kitchen=Swapped_the_washer'), { name: 'resolve', word: 'tap', room: 'l1-kitchen', text: 'Swapped the washer' })
  assert.deepEqual(parseAction('raise:Sample:_Kitchen_fridge'), { name: 'raise', text: 'Sample: Kitchen fridge' })
  assert.throws(() => parseAction('raise:Kitchen_fridge'), /raise:Sample:_/)
  assert.deepEqual(parseAction("rovo:ask:What's_been_fixed?"), { name: 'rovo', op: 'ask', text: "What's been fixed?" })
  assert.deepEqual(parseAction('sidebar:link:Office_Map'), { name: 'sidebar', op: 'link', text: 'Office Map' })
  assert.deepEqual(parseAction('repeat:close'), { name: 'repeat', close: true })
  assert.deepEqual(parseAction('cursor:hide'), { name: 'cursor', op: 'hide' })
  assert.equal(parseCli(['--fps', '30', 'queue']).flags.fps, '30')
})

test('a take is a stepped loop at 30 fps, 1920 x 1080 as Jira at 110%', () => {
  const args = takeArgs({ dur: 5, steps: ['queue'], acts: ['beat:900'] }, '/tmp/x')
  assert.deepEqual(args.slice(0, 11), ['--site', 'demo', '--fps', '30', '--dpr', '1.1', '--width', '1745', '--height', '982', 'queue'].slice(0, 11))
  assert.ok(args.includes('loop:/tmp/x@8000'), 'the shot plus 3 s of handles')
  assert.equal(Math.round(VIDEO.width * VIDEO.dpr), 1920)
  assert.equal(Math.round(VIDEO.height * VIDEO.dpr), 1080)
  assert.ok(takeArgs({ dur: 5, gpu: true }, '/tmp/x').includes('--gpu'))
  assert.deepEqual(parseTakesCli(['--only', 'a,b', '--no-reset']), { only: ['a', 'b'], reset: false, keep: false, scale: 1 })
  // --scale 2: the same window at twice the pixels (3840 x 2160 masters for the polish pass's camera)
  assert.equal(parseTakesCli(['--scale', '2']).scale, 2)
  assert.throws(() => parseTakesCli(['--scale', '9']))
  const big = takeArgs({ dur: 5 }, '/tmp/x', 2)
  assert.equal(big[big.indexOf('--dpr') + 1], '2.2')
  assert.equal(big[big.indexOf('--width') + 1], '1745')
})

test('every take in shots.json parses', () => {
  const { takes } = JSON.parse(readFileSync(new URL('../e2e/shots.json', import.meta.url), 'utf8'))
  assert.ok(takes.length >= 14)
  for (const t of takes) for (const a of [...(t.steps ?? []), ...(t.acts ?? [])]) assert.doesNotThrow(() => parseAction(a), `${t.id}: ${a}`)
})

test("the session's keys come from the queue list's summary column", () => {
  const out = 'ok   queue page: Sample office\nok   list: 3 rows\nFAC-9\tnone\tNo location yet\tsample\tPlace on map\tSample: Something smells burnt near the printers\nFAC-7\tplaced\tLevel 1 · Kitchen\tsample\t\tSample: Kitchen tap drips all night\nFAC-1\tplaced\tx\treal\t\tOther'
  assert.deepEqual(keysFromList(out), { printers: 'FAC-9', tap: 'FAC-7' })
  assert.throws(() => keysFromList('ok   list: 0 rows'), /no "Something smells burnt/)
})
