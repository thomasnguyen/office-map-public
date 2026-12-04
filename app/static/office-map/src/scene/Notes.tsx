// Room memory in the model: a thin green line just inside the walls of every room that has an active note.
// Quiet on purpose: heat is a fill, selection is a blue line on the wall tops, a note is a green line on the floor.
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import { roomById, toWorldX, toWorldZ } from '../data/office'
import { isApproved, type RoomNote } from '../data/notes'
import { isVisible, useStore } from '../store'
import { HOVER_LIFT, clamp01, lift, presence, reducedMotion, roomRise, stir, xray } from './motion'

export const NOTE_GREEN = '#1f845a'

/** notes that were already there when the page loaded don't animate in */
const seen = new Set<string>()
let primed = false
const born = new Map<string, number>()

/** a note saved in the last few seconds: its room label marks the moment once */
export const isFresh = (roomId: string) => performance.now() - (born.get(roomId) ?? -1e9) < 2400

function Mark({ n, visible, inColumn }: { n: RoomNote; visible: boolean; inColumn: boolean }) {
  const group = useRef<THREE.Group>(null)
  const room = roomById(n.roomId)
  // clear of the thickest (outside) wall, so the line shows on all four sides
  const w = room.x1 - room.x0 - 0.56
  const d = room.z1 - room.z0 - 0.56
  const cx = toWorldX((room.x0 + room.x1) / 2)
  const cz = toWorldZ((room.z0 + room.z1) / 2)
  // about 2 px wide on screen from the usual floor view
  const t = 0.06
  const bars: [number, number, number, number][] = [
    [cx, cz - d / 2, w + t, t],
    [cx, cz + d / 2, w + t, t],
    [cx - w / 2, cz, t, d + t],
    [cx + w / 2, cz, t, d + t],
  ]
  useFrame(() => {
    const g = group.current
    if (!g) return
    g.position.y = (room.floor === 2 ? lift.y : 0) + roomRise(room.id) * HOVER_LIFT
    g.visible = visible && presence[room.floor].v > 0.5
    const t0 = born.get(room.id)
    const arrive = t0 && !reducedMotion ? clamp01((performance.now() - t0) / 420) : 1
    if (arrive < 1) stir()
    const o = 0.95 * arrive * (inColumn ? 1 : 1 - 0.85 * xray.v)
    for (const m of g.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o
  })
  return (
    <group ref={group} visible={visible}>
      {bars.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.04, z]}>
          <boxGeometry args={[sx, 0.03, sz]} />
          <meshBasicMaterial color={NOTE_GREEN} transparent />
        </mesh>
      ))}
    </group>
  )
}

export function NoteMarks({ column }: { column: Set<string> | null }) {
  const notes = useStore((s) => s.notes)
  const view = useStore((s) => s.view)
  const active = notes.filter((n) => n.status === 'active' && isApproved(n))
  if (!primed) {
    primed = true
    for (const n of active) seen.add(n.id)
  }
  for (const n of active) {
    if (seen.has(n.id)) continue
    seen.add(n.id)
    born.set(n.roomId, performance.now())
  }
  return (
    <>
      {active.map((n) => (
        <Mark key={n.id} n={n} inColumn={!column || column.has(n.roomId)} visible={isVisible(roomById(n.roomId).floor, view)} />
      ))}
    </>
  )
}
