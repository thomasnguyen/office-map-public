import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_NAMES, PLAN_D, PLAN_W, ROOMS, WALL_H, toWorldX, toWorldZ, type FloorId, type Room } from '../data/office'
import { computeInsights, roomHeat } from '../insights'
import { useStore } from '../store'
import { FLOOR_COLOR, buildWalls, furnish, type Box } from './build'
import { NoteIcon } from '../ui/Note'
import { isFresh } from './Notes'
import { crisp, useLabelLayer } from './labels'
import { FLOOR_SURFACE, OWN_COLOUR, boxGeometry, floorGeometry, surfaceMap, surfaceOf, surfaceRoughness, surfaceSize, tintFor, type Surface } from './materials'
import { HOVER_LIFT, hover, lift, presence, reducedMotion, roomRise, setTransparent, xray } from './motion'

const WHITE = new THREE.Color('#ffffff')
/** what a hovered room's floor leans towards: Jira's soft blue, so it reads as "you can open this" and not as heat */
const HOVER_TINT = new THREE.Color('#cfe1fb')

/** amber for one open ticket, orange for two, red for three or more */
export const HEAT = ['#000000', '#f5a524', '#ef7a2e', '#e0453a']

/** a box that turns to glass when the x-ray is on and it is outside the focus column */
function FadeBox({ b, color, surface, inColumn, ghost }: { b: Box; color: string; surface: Surface | null; inColumn: boolean; ghost: number }) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const geo = useMemo(() => boxGeometry(b.sx, b.sy, b.sz, b.r ?? 0, surface ? surfaceSize(surface) : 1), [b, surface])
  const tint = useMemo(() => (surface ? tintFor(surface, color) : new THREE.Color(color)), [surface, color])
  const y0 = b.y + b.sy / 2
  useFrame(() => {
    const m = mat.current
    if (!m || !mesh.current) return
    const o = inColumn ? 1 : 1 - (1 - ghost) * xray.v
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
    mesh.current.visible = o > 0.01
    // glass does not throw a shadow: only the pair keeps its weight
    mesh.current.castShadow = o > 0.5
    mesh.current.position.y = y0 + roomRise(b.room) * HOVER_LIFT
  })
  return (
    <mesh ref={mesh} geometry={geo} position={[toWorldX(b.x), y0, toWorldZ(b.z)]} castShadow receiveShadow>
      <meshStandardMaterial ref={mat} color={tint} map={surface ? surfaceMap(surface) : null} roughness={surface ? surfaceRoughness(surface) : 0.82} />
    </mesh>
  )
}

/** the floor plate: goes glassy under x-ray so the floor below shows through */
function Slab({ glassy }: { glassy: boolean }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const m = mat.current
    if (!m) return
    const o = glassy ? 1 - 0.95 * xray.v : 1
    if (mesh.current) mesh.current.castShadow = o > 0.5
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
  })
  return (
    <mesh ref={mesh} position={[0, -0.16, 0]} receiveShadow castShadow>
      <boxGeometry args={[PLAN_W + 0.3, 0.3, PLAN_D + 0.3]} />
      <meshStandardMaterial ref={mat} color="#cfd6df" roughness={0.9} />
    </mesh>
  )
}

/** ghost: how much of a box is left when it is outside the x-ray column */
function Boxes({ boxes, color, surface, column, ghost, bevel }: { boxes: Box[]; color?: string; surface?: Surface; column: Set<string> | null; ghost: number; bevel?: boolean }) {
  return (
    <>
      {boxes.map((b, i) => (
        <FadeBox key={i} b={bevel && b.r == null && Math.min(b.sx, b.sy, b.sz) >= 0.12 ? { ...b, r: 0.018 } : b} color={color ?? b.c} surface={surface ?? surfaceOf(b.c)} ghost={ghost} inColumn={!column || (!!b.room && column.has(b.room))} />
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
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!mat.current || !mesh.current) return
    // a repeat problem breathes: one slow swell every 3.2 s, never a flash
    const breath = pulse && !reducedMotion ? 1 + 0.16 * Math.sin((clock.elapsedTime * Math.PI * 2) / 3.2) : 1
    mat.current.opacity = base * breath * wash * (inColumn ? 1 : 1 - 0.9 * xray.v)
    mesh.current.position.y = 0.025 + roomRise(room.id) * HOVER_LIFT
  })
  return (
    <mesh ref={mesh} position={[toWorldX((room.x0 + room.x1) / 2), 0.025, toWorldZ((room.z0 + room.z1) / 2)]} rotation-x={-Math.PI / 2}>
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
  // a fine line: it marks the room without shouting over the green note line inside it
  const t = 0.05
  const bars: [number, number, number, number][] = [
    [cx, cz - d / 2, w + t, t],
    [cx, cz + d / 2, w + t, t],
    [cx - w / 2, cz, t, d + t],
    [cx + w / 2, cz, t, d + t],
  ]
  const g = useRef<THREE.Group>(null)
  const born = useMemo(() => performance.now(), [])
  useFrame(() => {
    if (!g.current) return
    g.current.position.y = roomRise(room.id) * HOVER_LIFT
    // the line draws on in 160 ms
    const p = reducedMotion ? 1 : Math.min(1, (performance.now() - born) / 160)
    for (const m of g.current.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = p
  })
  return (
    <group ref={g}>
      {bars.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, WALL_H + 0.075, z]}>
          <boxGeometry args={[sx, 0.07, sz]} />
          <meshBasicMaterial color="#1868db" transparent />
        </mesh>
      ))}
    </group>
  )
}

function RoomSlab({ room, visible, inColumn }: { room: Room; visible: boolean; inColumn: boolean }) {
  const mode = useStore((s) => s.mode)
  const selectRoom = useStore((s) => s.selectRoom)
  const placeDraft = useStore((s) => s.placeDraft)
  const placeTicket = useStore((s) => s.placeTicket)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const cx = toWorldX((room.x0 + room.x1) / 2)
  const cz = toWorldZ((room.z0 + room.z1) / 2)
  const surface = FLOOR_SURFACE[room.kind]
  const geo = useMemo(() => floorGeometry(room.x1 - room.x0, room.z1 - room.z0, cx, cz, surfaceSize(surface)), [room, cx, cz, surface])
  // wood, tile and terrazzo bring their own colour; carpet takes the room's tint
  const base = useMemo(() => (OWN_COLOUR[surface] ? new THREE.Color(FLOOR_COLOR[room.kind]).lerp(WHITE, 0.55) : tintFor(surface, FLOOR_COLOR[room.kind])), [surface, room.kind])
  useFrame(() => {
    const m = mat.current
    if (!m || !mesh.current) return
    const o = inColumn ? 1 : 1 - 0.91 * xray.v
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
    const rise = roomRise(room.id)
    mesh.current.position.y = 0.01 + rise * HOVER_LIFT
    m.color.copy(base).lerp(HOVER_TINT, rise * 0.5)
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
      ref={mesh}
      geometry={geo}
      position={[cx, 0.01, cz]}
      receiveShadow
      onClick={onClick}
      onPointerOver={(e) => {
        if (!visible) return
        e.stopPropagation()
        hover.room = room.id
        document.body.style.cursor = mode === 'browse' ? 'pointer' : 'crosshair'
      }}
      onPointerOut={() => {
        if (hover.room === room.id) hover.room = null
        document.body.style.cursor = ''
      }}
    >
      <meshStandardMaterial ref={mat} color={base} map={surfaceMap(surface)} roughness={surfaceRoughness(surface)} />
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
  const standing = useRef<THREE.Group>(null)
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

  // rooms with a repeat problem (3+ of one kind in 90 days) are the ones that breathe
  const repeats = useMemo(() => new Set(computeInsights(tickets).flatMap((i) => (i.stacked ? [i.room.id, i.stacked.room.id] : [i.room.id]))), [tickets])

  useFrame(() => {
    if (!group.current) return
    if (floor === 2) group.current.position.y = lift.y
    // switching floors: walls and furniture sink into the plan, and the next floor's rise out of it
    const p = presence[floor].v
    group.current.visible = p > 0.001
    if (standing.current) standing.current.scale.y = Math.max(0.0001, p)
  })

  const inCol = (id: string) => !column || column.has(id)

  return (
    <group ref={group} visible={false}>
      <Slab glassy={!!column} />
      {rooms.map((room) => (
        <RoomSlab key={room.id} room={room} visible={visible} inColumn={inCol(room.id)} />
      ))}
      {rooms.map((room) => {
        // heat is what is open now; resolved requests show as grey pins, never as colour on the floor
        const level = Math.min(3, roomHeat(tickets, room.id, false))
        if (column?.has(room.id)) return <Patch key={room.id} room={room} color="#0e9f9f" base={0.42} pulse={false} inColumn />
        if (level === 0) return null
        return <Patch key={room.id} room={room} color={HEAT[level]} base={level >= 3 ? 0.52 : level === 2 ? 0.44 : 0.28} pulse={level >= 3 || repeats.has(room.id)} inColumn={inCol(room.id)} />
      })}
      <group ref={standing}>
        {rooms
          .filter((room) => room.id === selectedRoom || room.id === draftRoom)
          .map((room) => (
            <Outline key={`sel-${room.id}`} room={room} />
          ))}
        <Boxes boxes={walls} color="#fdfdfb" surface="paint" column={column} ghost={0.07} />
        <Boxes boxes={caps} color="#8a97ab" column={column} ghost={0.3} />
        <Boxes boxes={furniture} column={column} ghost={0} bevel />
      </group>
      {rooms.map((room) => (
        <Html portal={labels}
          key={room.id}
          position={[toWorldX((room.x0 + room.x1) / 2), 0.1, toWorldZ(room.kind === 'hall' ? room.z1 - 0.6 : room.z0 + (room.z1 - room.z0) * (LABEL_DEPTH[room.id] ?? 0.5))]}
          center
          calculatePosition={crisp}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={`room-label ${noted.has(room.id) ? 'has-note' : ''}`} data-room={room.id} style={{ display: visible && showLabels ? undefined : 'none' }}>
            {noted.has(room.id) && (
              <span className={`label-note ${isFresh(room.id) ? 'fresh' : ''}`} title="This room has a note from a past fix">
                <NoteIcon size={18} />
              </span>
            )}
            {room.name}
          </div>
        </Html>
      ))}
      <Html portal={labels} position={[toWorldX(0.6), 0.2, toWorldZ(PLAN_D + 0.7)]} center calculatePosition={crisp} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="floor-tag" style={{ display: visible && !column && !focus ? undefined : 'none' }}>
          {FLOOR_NAMES[floor]}
        </div>
      </Html>
    </group>
  )
}
