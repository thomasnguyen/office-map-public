// The agent's cues on the map (brief 44), the plain parts: how ?cue= is written, and when each beat of a landing
// and of a tour happens.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BACK_MS, FLIGHT_MS, HOP_MS, STOP_GLASS_MS, STOP_MS, landPlan, readCue, tourPlan } from '../static/office-map/src/scene/cuePlan.ts'

test('?cue=land:<room> with an optional request key, and :repeat or :once to say which', () => {
  assert.deepEqual(readCue('land:l2-bath'), { kind: 'land', roomId: 'l2-bath', key: null, repeat: null })
  assert.deepEqual(readCue('land:l2-bath:FAC-129'), { kind: 'land', roomId: 'l2-bath', key: 'FAC-129', repeat: null })
  assert.equal(readCue('land:l1-summit:repeat').repeat, true)
  assert.deepEqual(readCue('land:l2-bath:FAC-129:once'), { kind: 'land', roomId: 'l2-bath', key: 'FAC-129', repeat: false })
})

test('?cue=tour:<a>,<b>,<c> keeps the stops in order; anything else is no cue', () => {
  assert.deepEqual(readCue('tour:l1-harbour, l2-bath,l1-kitchen'), { kind: 'tour', stops: ['l1-harbour', 'l2-bath', 'l1-kitchen'] })
  for (const bad of [null, undefined, '', 'tour:', 'tour', 'land', 'land:', 'fly:l1-harbour']) assert.equal(readCue(bad), null)
})

test('a landing: the line comes down before the pin, the label follows it, and a repeat holds the glass about 3 s', () => {
  const once = landPlan(false)
  assert.ok(once.beam < once.drop && once.drop < once.impact && once.impact < once.label && once.label < once.labelOff && once.labelOff < once.end)
  assert.equal(once.glass, null)
  // the line stands on the spot by itself for a moment, and the pin is down soon after the camera arrives
  assert.ok(once.drop - once.beam >= 400)
  assert.ok(once.impact > FLIGHT_MS && once.impact - FLIGHT_MS <= 500)
  const repeat = landPlan(true)
  assert.equal(repeat.back - repeat.glass, 3000)
  assert.ok(repeat.glass - repeat.label >= 1200, 'the label is up long enough to read before the office turns to glass')
  assert.ok(repeat.glass >= 3000, 'the first three seconds are the landing alone')
  assert.ok(BACK_MS < FLIGHT_MS && repeat.end > repeat.back + BACK_MS)
})

test('reduced motion: the landing is there at once, no flight and no fall', () => {
  const still = landPlan(true, true)
  assert.deepEqual([still.beam, still.drop, still.impact, still.label], [0, 0, 0, 0])
  assert.equal(still.back - still.glass, 3000)
  assert.ok(landPlan(false, true).labelOff >= 2500)
})

test('a tour: about 1.5 s a room, longer at a stacked pair, then home', () => {
  const plan = tourPlan([false, true, false])
  assert.deepEqual(plan.at, [0, STOP_MS, STOP_MS + STOP_GLASS_MS])
  assert.equal(plan.home, 2 * STOP_MS + STOP_GLASS_MS)
  assert.ok(plan.end >= plan.home + HOP_MS)
  assert.equal(STOP_MS, 1500)
})
