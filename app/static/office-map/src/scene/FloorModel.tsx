import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type * as THREE from 'three'
import { FLOOR_NAMES, PLAN_D, PLAN_W, ROOMS, WALL_H, toWorldX, toWorldZ, type FloorId, type Room } from '../data/office'
import { roomHeat } from '../insights'
import { useStore } from '../store'
import { FLOOR_COLOR, buildWalls, furnish, type Box } from './build'
import { NoteIcon } from '../ui/Note'
import { isFresh } from './Notes'
import { useLabelLayer } from './labels'
import { lift, setTransparent, xray } from './motion'

/** amber for one open ticket, orange for two, red for three or more */
export const HEAT = ['#000000', '#f5a524', '#ef7a2e', '#e0453a']

/** a box that turns to glass when the x-ray is on and it is outside the focus column */
function FadeBox({ b, color, inColumn, ghost }: { b: Box; color: string; inColumn: boolean; ghost: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const m = mat.current
    if (!m) return
    const o = inColumn ? 1 : 1 - (1 - ghost) * xray.v
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
  })
  return (
    <mesh position={[toWorldX(b.x), b.y + b.sy / 2, toWorldZ(b.z)]} castShadow receiveShadow>
      <boxGeometry args={[b.sx, b.sy, b.sz]} />
      <meshStandardMaterial ref={mat} color={color} roughness={0.85} />
    </mesh>
  )
}

/** the floor plate: goes glassy under x-ray so the floor below shows through */
function Slab({ glassy }: { glassy: boolean }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const m = mat.current
    if (!m) return
    const o = glassy ? 1 - 0.92 * xray.v : 1
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
  })
  return (
    <mesh position={[0, -0.16, 0]} receiveShadow castShadow>
      <boxGeometry args={[PLAN_W + 0.3, 0.3, PLAN_D + 0.3]} />
      <meshStandardMaterial ref={mat} color="#d3d9e1" roughness={0.9} />
    </mesh>
  )
}

/** ghost: how much of a box is left when it is outside the x-ray column */
function Boxes({ boxes, color, column, ghost }: { boxes: Box[]; color?: string; column: Set<string> | null; ghost: number }) {
  return (
    <>
      {boxes.map((b, i) => (
        <FadeBox key={i} b={b} color={color ?? b.c} ghost={ghost} inColumn={!column || (!!b.room && column.has(b.room))} />
      ))}
    </>
  )
}

function Patch({ room, color, base, pulse, inColumn }: { room: Room; color: string; base: number; pulse: boolean; inColumn: boolean }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  // a big room tinted as strongly as a small one would shout: the same heat gets a lighter wash over more floor
  const area = (room.x1 - room.x0) * (room.z1 - room.z0)
  // and the biggest rooms (the open office) a lighter one still, so the model stays white with a tint, not salmon
  const wash = Math.min(1, Math.max(area > 45 ? 0.38 : 0.55, Math.sqrt(22 / area) * (area > 45 ? 0.72 : 1)))
  useFrame(({ clock }) => {
    if (!mat.current) return
    const o = (pulse ? base + Math.sin(clock.elapsedTime * 2.4) * 0.05 : base) * wash
    mat.current.opacity = o * (inColumn ? 1 : 1 - 0.9 * xray.v)
  })
  return (
    <mesh position={[toWorldX((room.x0 + room.x1) / 2), 0.025, toWorldZ((room.z0 + room.z1) / 2)]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[room.x1 - room.x0 - 0.2, room.z1 - room.z0 - 0.2]} />
      <meshBasicMaterial ref={mat} color={color} transparent depthWrite={false} />
    </mesh>
  )
}

/** the selected room: a blue line along the tops of its walls (a fill would muddy the heat colour under it) */
function Outline({ room }: { room: Room }) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = toWorldX((room.x0 + room.x1) / 2)
  const cz = toWorldZ((room.z0 + room.z1) / 2)
  const t = 0.07
  const bars: [number, number, number, number][] = [
    [cx, cz - d / 2, w + t, t],
    [cx, cz + d / 2, w + t, t],
    [cx - w / 2, cz, t, d + t],
    [cx + w / 2, cz, t, d + t],
  ]
  return (
    <>
      {bars.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, WALL_H + 0.075, z]}>
          <boxGeometry args={[sx, 0.07, sz]} />
          <meshBasicMaterial color="#1868db" />
        </mesh>
      ))}
    </>
  )
}

function RoomSlab({ room, visible, inColumn }: { room: Room; visible: boolean; inColumn: boolean }) {
  const mode = useStore((s) => s.mode)
  const selectRoom = useStore((s) => s.selectRoom)
  const placeDraft = useStore((s) => s.placeDraft)
  const placeTicket = useStore((s) => s.placeTicket)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const m = mat.current
    if (!m) return
    const o = inColumn ? 1 : 1 - 0.88 * xray.v
    m.opacity = o
    setTransparent(m, o < 0.995)
  })
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!visible) return
    e.stopPropagation()
    if (mode === 'browse') return selectRoom(room.id)
    const local = e.object.parent!.worldToLocal(e.point.clone())
    const x = local.x + PLAN_W / 2
    const z = local.z + PLAN_D / 2
    if (mode === 'report') placeDraft({ floor: room.floor, roomId: room.id, x, z })
    else placeTicket(room.id, x, z)
  }
  return (
    <mesh
      position={[toWorldX((room.x0 + room.x1) / 2), 0.01, toWorldZ((room.z0 + room.z1) / 2)]}
      rotation-x={-Math.PI / 2}
      receiveShadow
      onClick={onClick}
      onPointerOver={(e) => {
        if (!visible) return
        e.stopPropagation()
        document.body.style.cursor = mode === 'browse' ? 'pointer' : 'crosshair'
      }}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <planeGeometry args={[room.x1 - room.x0, room.z1 - room.z0]} />
      <meshStandardMaterial ref={mat} color={FLOOR_COLOR[room.kind]} roughness={0.95} />
    </mesh>
  )
}

/**
 * Where a room's label sits front to back (0 = back wall, 1 = front). Narrow rooms side by side get
 * staggered so their labels don't run into each other on a small map ("Phone booths" / "Bathrooms").
 */
const LABEL_DEPTH: Record<string, number> = { 'l1-booths': 0.3, 'l1-bath': 0.72, 'l2-print': 0.3, 'l2-bath': 0.72 }

export function FloorModel({ floor, visible, showLabels, column }: { floor: FloorId; visible: boolean; showLabels: boolean; column: Set<string> | null }) {
  const group = useRef<THREE.Group>(null)
  const labels = useLabelLayer()
  const rooms = useMemo(() => ROOMS.filter((r) => r.floor === floor), [floor])
  const walls = useMemo(() => buildWalls(floor).map((w) => ({ ...w, sy: WALL_H })), [floor])
  const caps = useMemo(() => walls.map((w) => ({ ...w, y: WALL_H, sy: 0.04 })), [walls])
  const furniture = useMemo(() => rooms.flatMap(furnish), [rooms])
  const tickets = useStore((s) => s.tickets)
  const selectedRoom = useStore((s) => s.selectedRoom)
  const draftRoom = useStore((s) => s.draft?.roomId)
  const notes = useStore((s) => s.notes)
  // a close-up can push the floor tag off the map's edge, where it would show clipped
  const focus = useStore((s) => s.focus)
  const noted = useMemo(() => new Set(notes.filter((n) => n.status === 'active').map((n) => n.roomId)), [notes])

  useFrame(() => {
    if (group.current && floor === 2) group.current.position.y = lift.y
  })

  const inCol = (id: string) => !column || column.has(id)

  return (
    <group ref={group} visible={visible}>
      <Slab glassy={!!column} />
      {rooms.map((room) => (
        <RoomSlab key={room.id} room={room} visible={visible} inColumn={inCol(room.id)} />
      ))}
      {rooms.map((room) => {
        // heat is what is open now; resolved requests show as grey pins, never as colour on the floor
        const level = Math.min(3, roomHeat(tickets, room.id, false))
        if (column?.has(room.id)) return <Patch key={room.id} room={room} color="#0e9f9f" base={0.42} pulse={false} inColumn />
        if (level === 0) return null
        return <Patch key={room.id} room={room} color={HEAT[level]} base={level >= 3 ? 0.5 : level === 2 ? 0.38 : 0.2} pulse={level >= 3} inColumn={inCol(room.id)} />
      })}
      {rooms
        .filter((room) => room.id === selectedRoom || room.id === draftRoom)
        .map((room) => (
          <Outline key={`sel-${room.id}`} room={room} />
        ))}
      <Boxes boxes={walls} color="#ffffff" column={column} ghost={0.06} />
      <Boxes boxes={caps} color="#8a97ab" column={column} ghost={0.32} />
      <Boxes boxes={furniture} column={column} ghost={0.04} />
      {rooms.map((room) => (
        <Html portal={labels}
          key={room.id}
          position={[toWorldX((room.x0 + room.x1) / 2), 0.1, toWorldZ(room.kind === 'hall' ? room.z1 - 0.6 : room.z0 + (room.z1 - room.z0) * (LABEL_DEPTH[room.id] ?? 0.5))]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={`room-label ${noted.has(room.id) ? 'has-note' : ''}`} data-room={room.id} style={{ display: visible && showLabels ? undefined : 'none' }}>
            {noted.has(room.id) && (
              <span className={`label-note ${isFresh(room.id) ? 'fresh' : ''}`} title="This room has a note from a past fix">
                <NoteIcon size={15} />
              </span>
            )}
            {room.name}
          </div>
        </Html>
      ))}
      <Html portal={labels} position={[toWorldX(0.6), 0.2, toWorldZ(PLAN_D + 0.7)]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="floor-tag" style={{ display: visible && !column && !focus ? undefined : 'none' }}>
          {FLOOR_NAMES[floor]}
        </div>
      </Html>
    </group>
  )
}
