// office:correct (e2e/drive.mjs): which traced room it fixes, where it goes, and in what order the builder will take it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { planCorrection, planWalls } from '../e2e/drive.mjs'

const dir = new URL('./fixtures/plans/', import.meta.url).pathname
const truth = JSON.parse(readFileSync(dir + 'harbourside-level-1.truth.json', 'utf8'))
const room = (id, name, x0, z0, x1, z1) => ({ id, floor: 1, name, kind: 'meeting', x0, z0, x1, z1 })

// the round 1 master's trace (20 x 14 m for a 20 x 12 m plan): Copy & IT drawn over the plan's Bathrooms label
const draft = {
  image: { x: -1.23, z: -1.45, w: 21.8, d: 15.9 },
  plan: {
    planW: 20, planD: 14, floors: [{ id: 1 }],
    rooms: [
      room('l1-kitchen', 'Kitchen', 0, 0, 4, 5),
      room('l1-open-office', 'Open Office', 4, 0, 17, 8),
      room('l1-harbour', 'Harbour', 17, 2, 20, 5.5),
      room('l1-summit', 'Summit', 17, 5.5, 20, 9.5),
      room('l1-stairs', 'Stairs', 1.5, 6.5, 4, 9),
      room('l1-phone-booths', 'Phone Booths', 4, 8, 6.5, 12),
      room('l1-bathrooms', 'Bathrooms', 6.5, 8, 10, 11.5),
      room('l1-copy-it', 'Copy & IT', 10, 8, 14, 14),
      room('l1-reception', 'Reception', 0, 9.5, 4, 14),
    ],
  },
}

test('the picture\'s walls are found', () => {
  const px = spawnSync('ffmpeg', ['-v', 'error', '-i', dir + 'harbourside-level-1.png', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 })
  if (px.status !== 0) return // no ffmpeg here
  const w = planWalls(px.stdout, truth.width, truth.height)
  assert.ok(Math.abs(w.x0 - 70) < 6 && Math.abs(w.x1 - 830) < 6, `x walls ${w.x0} ${w.x1}`)
  assert.ok(Math.abs(w.z0 - 104) < 6 && Math.abs(w.z1 - 560) < 6, `z walls ${w.z0} ${w.z1}`)
})

test('the room furthest off moves onto the empty spot the picture draws it, in steps the builder takes', () => {
  const walls = { w: 900, h: 656, x0: 70, x1: 830, z0: 104, z1: 560 }
  const fix = planCorrection(draft, truth, walls)
  assert.equal(fix.room.name, 'Copy & IT')
  assert.equal(fix.mapped, 'picture')
  assert.ok(fix.err > 0.08)
  assert.ok(fix.errTo < fix.err / 2, `${fix.err} -> ${fix.errTo}`) // not 0: this trace is 14 m deep, the plan 12
  assert.ok(fix.steps.length <= 2 && fix.steps.some((s) => s.op === 'move'), 'a drag of the room, and at most one edge')
  const end = fix.to
  // clear of Summit (it ends at 9.5) and of the room's old neighbours; the faint COPY & IT label (about x 15.5, z 10.2) inside
  assert.ok(end.z0 >= 9.5 && end.x0 >= 12.5 && end.x1 <= 20 && end.z1 <= 14, JSON.stringify(end))
  assert.ok(end.x0 < 15.5 && end.x1 > 15.5 && end.z0 < 10.2 && end.z1 > 10.2, JSON.stringify(end))
  for (const v of Object.values(end)) assert.equal(v * 2, Math.round(v * 2), 'on the half-metre grid')
})

test('by plan fractions when the walls are unknown; nothing to do when the trace is right', () => {
  const fix = planCorrection(draft, truth, null)
  assert.equal(fix.mapped, 'fractions')
  assert.equal(fix.room.name, 'Copy & IT')
  const right = { image: null, plan: { planW: 20, planD: 12, floors: [{ id: 1 }], rooms: truth.rooms.map((r) => ({ ...r, name: r.name.replace('&', 'and').toUpperCase() })) } }
  assert.equal(planCorrection(right, truth, null), null)
})
