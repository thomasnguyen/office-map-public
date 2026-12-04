// The room builder's edits (static/office-map/src/builder/model.ts): pure functions on a plan.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkPlan } from '../shared/plan.js'
import { addRoom, blankPlan, deleteRoom, rectFrom, removedRooms, renameRoom, requestsInRemoved, samplePlan, setFloorCount, setFootprint, setRoomRect, toggleDoor } from '../static/office-map/src/builder/model.ts'

const two = () => {
  let p = blankPlan()
  p = { ...p, building: 'Test' }
  const a = addRoom(p, 1, { x0: 0, z0: 0, x1: 5, z1: 4 }, 'Kitchen', 'kitchen')
  const b = addRoom(a.plan, 1, { x0: 5, z0: 0, x1: 12, z1: 6 }, 'Open office', 'open')
  return b.plan
}

test('a drag becomes a snapped rectangle inside the footprint, whichever way it went', () => {
  assert.deepEqual(rectFrom(blankPlan(), 6.2, 4.9, 1.1, 0.8), { x0: 1, z0: 1, x1: 6, z1: 5 })
  assert.deepEqual(rectFrom(blankPlan(), -3, -1, 30, 2.24), { x0: 0, z0: 0, x1: 20, z1: 2 })
})

test('addRoom names, ids and refuses overlaps and slivers', () => {
  const p = two()
  assert.deepEqual(p.rooms.map((r) => r.id), ['l1-kitchen', 'l1-open-office'])
  assert.equal(addRoom(p, 1, { x0: 4, z0: 3, x1: 8, z1: 8 }).error, 'That would overlap Kitchen.')
  assert.equal(addRoom(p, 1, { x0: 0, z0: 4, x1: 0.5, z1: 8 }).error, 'A room is at least 1 m across.')
  const r = addRoom(p, 1, { x0: 0, z0: 4, x1: 5, z1: 8 })
  assert.equal(r.plan.rooms.at(-1).name, 'Room 3')
  assert.equal(r.id, 'l1-room-3')
  // the same footprint on the floor above is fine
  assert.ok(addRoom({ ...p, floors: [...p.floors, { id: 2, name: 'Up' }] }, 2, { x0: 0, z0: 0, x1: 5, z1: 4 }).plan)
})

test('a click on a wall adds a door; on the door removes it; on open floor does nothing', () => {
  const p = two()
  const on = toggleDoor(p, 1, 5.1, 2, 1.2)
  assert.deepEqual(on.plan.openings, [{ floor: 1, axis: 'z', x: 5, z: 2, width: 1.2 }])
  assert.equal(on.added, true)
  const off = toggleDoor(on.plan, 1, 5, 2.3, 1.2)
  assert.deepEqual(off.plan.openings, [])
  assert.equal(toggleDoor(p, 1, 2.5, 2, 1.2), null)
  // a door near the end of a wall stays on the wall
  assert.deepEqual(toggleDoor(p, 1, 0.1, 3.95, 1.2).plan.openings[0], { floor: 1, axis: 'x', x: 0.6, z: 4, width: 1.2 })
})

test('moving a room drops doors left without a wall; resizing into a neighbour is refused', () => {
  const withDoor = toggleDoor(two(), 1, 2.5, 4, 1).plan
  assert.equal(withDoor.openings.length, 1)
  const moved = setRoomRect(withDoor, 'l1-kitchen', { x0: 0, z0: 6, x1: 5, z1: 10 })
  assert.equal(moved.plan.openings.length, 0)
  assert.equal(setRoomRect(two(), 'l1-kitchen', { x0: 0, z0: 0, x1: 7, z1: 4 }).error, 'That would overlap Open office.')
  assert.equal(deleteRoom(withDoor, 'l1-kitchen').openings.length, 0)
})

test('a fresh room follows its name; a saved room keeps its id', () => {
  const p = two()
  assert.equal(renameRoom(p, 'l1-kitchen', 'Café', true).id, 'l1-cafe')
  const kept = renameRoom(p, 'l1-kitchen', 'Café', false)
  assert.equal(kept.id, 'l1-kitchen')
  assert.equal(kept.plan.rooms[0].name, 'Café')
})

test('one floor is refused while the upper one has rooms; the footprint never shrinks past a room', () => {
  const s = samplePlan()
  assert.match(setFloorCount(s, 1).error, /Delete the rooms on Level 2 first/)
  assert.equal(setFloorCount(two(), 2).plan.floors.length, 2)
  const small = setFootprint(two(), 8, 3)
  assert.deepEqual([small.planW, small.planD], [12, 6])
  assert.deepEqual([setFootprint(two(), 200, 30).planW, setFootprint(two(), 200, 30).planD], [80, 30])
})

test('saving over rooms with requests: which requests, by room; never by name', () => {
  const before = samplePlan().rooms
  const after = two()
  const gone = removedRooms(before, after)
  assert.equal(gone.length, 16) // l1-kitchen survives by id
  const hits = requestsInRemoved(
    [
      { key: 'FAC-1', roomId: 'l1-harbour' },
      { key: 'FAC-2', roomId: 'l1-harbour' },
      { key: 'FAC-3', roomId: 'l1-kitchen' },
      { key: 'FAC-4', roomId: null },
    ],
    gone,
  )
  assert.deepEqual(hits.map((h) => [h.room.name, h.keys]), [['Harbour', ['FAC-1', 'FAC-2']]])
})

test('whatever the builder makes passes the server check', () => {
  let p = toggleDoor(two(), 1, 5, 2, 1.2).plan
  p = setFloorCount(p, 2).plan
  p = addRoom(p, 2, { x0: 0, z0: 0, x1: 12, z1: 6 }, 'Upstairs').plan
  const r = checkPlan(p)
  assert.equal(r.error, undefined)
  assert.equal(r.plan.rooms.length, 3)
})
