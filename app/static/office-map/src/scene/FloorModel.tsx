import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_NAMES, OPENINGS, PLAN_D, PLAN_W, ROOMS, WALL_H, toWorldX, toWorldZ, type FloorId, type Room } from '../data/office'
import { computeInsights, roomHeat } from '../insights'
import { pinSpot, useStore } from '../store'
import { CAP, FLOOR_COLOR, SIDES, buildShell, type Arc, type Side } from './build'
import { furnish } from './furniture'
import { NoteIcon } from '../ui/Note'
import { isFresh } from './Notes'
import { SLAB } from './Ground'
import { crisp, useLabelLayer } from './labels'
import { FLOOR_SURFACE, GLASS_OPACITY, finishMaterial, floorGeometry, surfaceMap, surfaceRoughness, surfaceSize, tintFor } from './materials'
import { HOVER_LIFT, ambient, castSoon, damp, hover, lift, pace, perf, presence, reducedMotion, roomRise, setTransparent, standing, stir, wake, xray } from './motion'
import { FINISHES, mergeParts, type Finish, type Part } from './parts'
import { TUNE } from './tune'

/** what a hovered room's floor leans towards: Jira's soft blue, so it reads as "you can open this" and not as heat */
const HOVER_TINT = new THREE.Color('#cfe1fb')

/** amber for one open ticket, orange for two, red for three or more */
export const HEAT = TUNE.heat

/** the glass office's drawn lines in the two-floor view: a navy grey, a step darker than the wall tops so a hairline still reads */
const GHOST_INK = '#51648a'

/** how far the top of a wall fades when the camera looks in over it: all the way, leaving only its drawn line (a faint veil of wall read as grime) */
const OPEN = 1
/** furniture taller than this can hide a pin standing behind it */
const TALL = 0.95
/** the heat wash lies just above the rugs, so a rug never hides a room's colour */
const HEAT_Y = 0.026

// ---------- what stands on a room's floor: walls, glass, doors, furniture ----------

interface PieceSpec {
  geo: THREE.BufferGeometry
  finish: Finish
  /** how much of it is left when the two-floor x-ray is on and its room is outside the pair */
  ghost: number
  /** and how much is left when its room is one of the pair: furniture steps back so every counted pin shows */
  kept: number
  /** furniture and trim, as against the walls: the first thing to stop casting shadows on a slow machine */
  fine: boolean
  /** the part of a wall above the sill: it opens up when it stands between the camera and its room */
  facing?: Facing
}

interface Facing {
  /** the middle of that side of the room, and the way out of the room through it, in the floor's own space */
  mx: number
  mz: number
  nx: number
  nz: number
  outside: boolean
  floor: FloorId
}

const toCamera = new THREE.Vector3()

/**
 * One merged mesh. It turns to glass when the x-ray is on and its room is outside the focus column. And the top
 * of an outside wall opens up when it is the wall you are looking over: from wherever the camera is, the walls
 * nearest it step back to their sill and keep only their drawn line, so the rooms behind them are never hidden.
 */
function Piece({ geo, finish, ghost, kept, fine, facing, inColumn, paired }: PieceSpec & { inColumn: boolean; paired: boolean }) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => finishMaterial(finish), [finish])
  useEffect(() => () => mat.dispose(), [mat])
  const glass = finish === 'glass'
  const open = useRef(0)
  useFrame(({ camera }, dt) => {
    if (!mesh.current) return
    let o = 1 - (1 - (inColumn ? (paired ? kept : 1) : ghost)) * xray.v
    if (facing) {
      // how squarely the camera looks in over this wall (seen from straight above, no wall is in the way)
      toCamera.set(camera.position.x - facing.mx, camera.position.y - (facing.floor === 2 ? lift.y : 0) - WALL_H, camera.position.z - facing.mz).normalize()
      const over = Math.min(1, Math.max(0, (toCamera.x * facing.nx + toCamera.z * facing.nz - 0.16) / 0.2))
      // outside walls always; in the two-floor x-ray, the pair's own inside walls too
      const want = over * (facing.outside ? 1 : paired ? xray.v : 0)
      // (quick enough to be done when a camera move is: a wall still fading after the picture has stopped reads as lag)
      if (reducedMotion || Math.abs(open.current - want) < 0.01) open.current = want
      else {
        open.current = damp(open.current, want, 20, dt)
        stir()
      }
      o *= 1 - OPEN * open.current
    }
    if (glass) mat.opacity = GLASS_OPACITY * o
    else {
      mat.opacity = o
      setTransparent(mat, o < 0.995)
      mat.depthWrite = o > 0.6
    }
    const show = o > 0.01
    // glass does not throw a shadow, real or ghosted: only what is solid keeps its weight
    const throws = !glass && o > 0.5 && !(fine && perf.low)
    if (mesh.current.visible !== show || mesh.current.castShadow !== throws) castSoon()
    mesh.current.visible = show
    mesh.current.castShadow = throws
  })
  return <mesh ref={mesh} geometry={geo} material={mat} castShadow={!glass} receiveShadow={!glass} renderOrder={glass ? 3 : facing ? 2 : 0} />
}

/** door swings, drawn on the floor as a plan draws them: a fine quarter circle from the hinge */
function arcGeometry(arcs: Arc[]): THREE.BufferGeometry | null {
  if (!arcs.length) return null
  const N = 22
  const W = 0.013
  const pos: number[] = []
  for (const a of arcs) {
    const at = (t: number, r: number) => [toWorldX(a.x + (a.ax * Math.cos(t) + a.bx * Math.sin(t)) * r), 0.024, toWorldZ(a.z + (a.az * Math.cos(t) + a.bz * Math.sin(t)) * r)]
    for (let i = 0; i < N; i++) {
      const t0 = ((i / N) * Math.PI) / 2
      const t1 = (((i + 1) / N) * Math.PI) / 2
      const p = [at(t0, a.r - W), at(t0, a.r + W), at(t1, a.r + W), at(t1, a.r - W)]
      pos.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

function Standing({ room, inColumn, paired, along }: { room: Room; inColumn: boolean; paired: boolean; along: number }) {
  const group = useRef<THREE.Group>(null)
  const arcMat = useRef<THREE.MeshBasicMaterial>(null)
  const built = useMemo(() => {
    const shell = buildShell(room)
    const pieces: PieceSpec[] = []
    const add = (parts: Part[], ghost: number, kept = 1, fine = false, facing?: Facing) => {
      const g = mergeParts(parts)
      for (const f of FINISHES) if (g[f]) pieces.push({ geo: g[f], finish: f, ghost, kept, fine, facing })
    }
    // (outside the pair the x-ray leaves no veil of wall, only the drawn line: a 2% wall read as a grey smear)
    add(shell.walls, 0)
    add(shell.caps, TUNE.ghostCaps)
    // above the sill, each side of the room is its own piece, so the side nearest the camera can open up
    const cx = toWorldX((room.x0 + room.x1) / 2)
    const cz = toWorldZ((room.z0 + room.z1) / 2)
    const where: Record<Side, [number, number, number, number]> = {
      n: [cx, toWorldZ(room.z0), 0, -1],
      s: [cx, toWorldZ(room.z1), 0, 1],
      w: [toWorldX(room.x0), cz, -1, 0],
      e: [toWorldX(room.x1), cz, 1, 0],
    }
    for (const side of SIDES) {
      const up = shell.upper[side]
      const [mx, mz, nx, nz] = where[side]
      const facing: Facing = { mx, mz, nx, nz, outside: up.outside, floor: room.floor }
      add(up.walls, 0, 1, false, facing)
      add(up.trim, 0, 1, true, facing)
      add(up.glass, 0.04, 0.6, false, facing)
    }
    // in the counted pair, whatever stands tall enough to hide a pin steps back; the fixtures on the floor stay
    const fit = [...shell.trim, ...furnish(room)]
    add(fit.filter((p) => p.y + p.sy <= TALL), 0, 1, true)
    add(fit.filter((p) => p.y + p.sy > TALL), 0, 0.16, true)
    add(shell.glass, 0.04, 0.6)
    return { pieces, arcs: arcGeometry(shell.arcs) }
    // the plan is read when the room is built; ROOMS and OPENINGS are named so a reloaded office rebuilds
  }, [room, ROOMS, OPENINGS])
  useEffect(
    () => () => {
      for (const p of built.pieces) p.geo.dispose()
      built.arcs?.dispose()
    },
    [built],
  )
  useFrame(() => {
    if (!group.current) return
    group.current.position.y = roomRise(room.id) * HOVER_LIFT
    // switching floors: walls and furniture sink into the plan, and the next floor's rise out of it, room after room
    group.current.scale.y = Math.max(0.0001, standing(room.floor, along, performance.now()))
    if (arcMat.current) arcMat.current.opacity = 0.34 * (inColumn ? 1 : 1 - xray.v)
  })
  return (
    <>
      <group ref={group}>
        {built.pieces.map((p, i) => (
          <Piece key={i} {...p} inColumn={inColumn} paired={paired} />
        ))}
      </group>
      {built.arcs && (
        <mesh geometry={built.arcs}>
          <meshBasicMaterial ref={arcMat} color={CAP} transparent depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
    </>
  )
}

/** the floor plate: goes glassy under x-ray so the floor below shows through, and keeps a fine outline so each level still reads as a plate */
function Slab({ glassy, floor }: { glassy: boolean; floor: FloorId }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const edge = useRef<THREE.LineBasicMaterial>(null)
  const outline = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(PLAN_W + 0.12, SLAB, PLAN_D + 0.12)), [PLAN_W, PLAN_D])
  useFrame(() => {
    const m = mat.current
    if (!m) return
    // (a floor that joins the glass view late fades its plate in as it stands up, so the plate never pops)
    const o = glassy ? (1 - 0.94 * xray.v) * Math.min(1, presence[floor].v * 1.25) : 1
    if (mesh.current) mesh.current.castShadow = o > 0.5
    m.opacity = o
    setTransparent(m, o < 0.995)
    m.depthWrite = o > 0.6
    if (edge.current) edge.current.opacity = glassy ? TUNE.ghostEdge * xray.v : 0
  })
  return (
    <group position={[0, -SLAB / 2, 0]}>
      <mesh ref={mesh} receiveShadow castShadow>
        <boxGeometry args={[PLAN_W + 0.12, SLAB, PLAN_D + 0.12]} />
        <meshStandardMaterial ref={mat} color="#eef1f5" roughness={0.9} />
      </mesh>
      <lineSegments geometry={outline}>
        <lineBasicMaterial ref={edge} color={GHOST_INK} transparent opacity={0} depthWrite={false} />
      </lineSegments>
    </group>
  )
}

/**
 * A room's open requests, as a light, clean wash of colour over its whole floor: amber, orange, red. It is kept
 * thin, and thinner still over a big room, so the floor under it stays the floor and its shadows still show. The
 * count on the room's label says how many; the wash says where to look.
 */
function Patch({ room, color, base, line = 0, pulse, inColumn }: { room: Room; color: string; base: number; line?: number; pulse: boolean; inColumn: boolean }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const area = (room.x1 - room.x0) * (room.z1 - room.z0)
  const wash = Math.min(1, Math.max(0.5, Math.sqrt(20 / area)))
  // one sheet: the wash, and (line > 0) a keyline just inside the walls at nearly full colour, so the room reads as
  // marked on a drawing and never as a floor finish. The strengths ride on the vertices' alpha: one draw call
  const geo = useMemo(() => {
    const w = (room.x1 - room.x0 - 0.1) / 2
    const d = (room.z1 - room.z0 - 0.1) / 2
    const t = 0.075
    const pos: number[] = []
    const col: number[] = []
    const quad = (x0: number, z0: number, x1: number, z1: number, a: number) => {
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0)
      for (let i = 0; i < 6; i++) col.push(1, 1, 1, a)
    }
    const fill = base * wash
    if (line > 0) {
      // (the keyline stands a wall's thickness in from the room's edge, so no wall sits on it or hides it)
      const i = 0.13
      quad(-w, -d, w, d, fill)
      quad(-w + i, -d + i, w - i, -d + i + t, line)
      quad(-w + i, d - i - t, w - i, d - i, line)
      quad(-w + i, -d + i + t, -w + i + t, d - i - t, line)
      quad(w - i - t, -d + i + t, w - i, d - i - t, line)
    } else quad(-w, -d, w, d, fill)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
    return g
  }, [room, base, wash, line])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(() => {
    if (!mat.current || !mesh.current) return
    // a repeat problem breathes: one slow swell every 3.2 s, never a flash. So slow that 15 frames a second draw it
    // as smoothly as 120 (under one step of colour a frame), and it comes to rest when the page is left alone
    const live = pulse && mesh.current.parent?.visible ? pace.lively : 0
    if (live > 0) ambient(15)
    const breath = 1 + 0.14 * live * Math.sin((performance.now() * Math.PI * 2) / 3200)
    mat.current.opacity = Math.min(1, (pulse ? 0.88 : 1) * breath * (inColumn ? 1 : 1 - xray.v))
    mesh.current.position.y = HEAT_Y + roomRise(room.id) * HOVER_LIFT
  })
  return (
    <mesh ref={mesh} geometry={geo} position={[toWorldX((room.x0 + room.x1) / 2), HEAT_Y, toWorldZ((room.z0 + room.z1) / 2)]}>
      <meshBasicMaterial ref={mat} color={color} vertexColors transparent depthWrite={false} />
    </mesh>
  )
}

/**
 * In the two-floor x-ray the building's floor plates turn to glass, so each of the two rooms keeps a plate of its
 * own: a white slab with a clean cut edge, the way a section model shows the piece it is about.
 */
function Plate({ room }: { room: Room }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (!mat.current || !mesh.current) return
    mat.current.opacity = xray.v
    mesh.current.visible = xray.v > 0.02
  })
  return (
    <mesh ref={mesh} position={[toWorldX((room.x0 + room.x1) / 2), -0.05, toWorldZ((room.z0 + room.z1) / 2)]} visible={false} castShadow receiveShadow>
      <boxGeometry args={[room.x1 - room.x0 + 0.02, 0.1, room.z1 - room.z0 + 0.02]} />
      <meshStandardMaterial ref={mat} color="#ffffff" roughness={0.9} transparent />
    </mesh>
  )
}

/**
 * The glass office in the two-floor view, as a drawing: one hairline round every room at wall-top height, in the
 * drawing's navy grey. One set of lines for the whole floor, there only while the x-ray is.
 */
function GhostLines({ rooms, column }: { rooms: Room[]; column: Set<string> | null }) {
  const mat = useRef<THREE.LineBasicMaterial>(null)
  const lines = useRef<THREE.LineSegments>(null)
  const geo = useMemo(() => {
    const pos: number[] = []
    const col: number[] = []
    // the lines are strongest round the pair and fall away with distance, so the office reads as a drawing lit where
    // the story is, and nothing runs at full strength out of the picture like a grid
    const pair = column ? ROOMS.filter((r) => column.has(r.id)) : []
    const hx = pair.length ? pair.reduce((s, r) => s + toWorldX((r.x0 + r.x1) / 2), 0) / pair.length : 0
    const hz = pair.length ? pair.reduce((s, r) => s + toWorldZ((r.z0 + r.z1) / 2), 0) / pair.length : 0
    const y = WALL_H + 0.03
    const point = (x: number, z: number) => {
      pos.push(x, y, z)
      col.push(1, 1, 1, 0.1 + 0.9 * Math.min(1, Math.max(0, 1 - (Math.hypot(x - hx, z - hz) - 4.5) / 11)))
    }
    const line = (ax: number, az: number, bx: number, bz: number) => {
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5))
      for (let i = 0; i < n; i++) {
        point(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)
        point(ax + ((bx - ax) * (i + 1)) / n, az + ((bz - az) * (i + 1)) / n)
      }
    }
    for (const r of rooms) {
      if (column?.has(r.id)) continue
      const [x0, x1, z0, z1] = [toWorldX(r.x0), toWorldX(r.x1), toWorldZ(r.z0), toWorldZ(r.z1)]
      line(x0, z0, x1, z0)
      line(x1, z0, x1, z1)
      line(x1, z1, x0, z1)
      line(x0, z1, x0, z0)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
    return g
  }, [rooms, column])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(() => {
    if (!mat.current || !lines.current) return
    const o = column ? TUNE.ghostLines * xray.v : 0
    lines.current.visible = o > 0.01
    mat.current.opacity = o
  })
  return (
    <lineSegments ref={lines} geometry={geo} visible={false} renderOrder={4}>
      <lineBasicMaterial ref={mat} color={GHOST_INK} vertexColors transparent opacity={0} depthWrite={false} />
    </lineSegments>
  )
}

/** the selected room: a blue line along the tops of its walls (a fill would muddy the heat colour under it) */
function Outline({ room }: { room: Room }) {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const cx = toWorldX((room.x0 + room.x1) / 2)
  const cz = toWorldZ((room.z0 + room.z1) / 2)
  // a firm line, a step heavier than a heat keyline on the floor, so 'picked' never reads as 'hot'
  const t = 0.09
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
    if (p < 1) stir()
    for (const m of g.current.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = p
  })
  return (
    <group ref={g}>
      {bars.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, WALL_H + 0.08, z]}>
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
  const base = useMemo(() => tintFor(surface, FLOOR_COLOR[room.kind]), [surface, room.kind])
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
        wake()
        document.body.style.cursor = mode === 'browse' ? 'pointer' : 'crosshair'
      }}
      onPointerOut={() => {
        if (hover.room === room.id) hover.room = null
        wake()
        document.body.style.cursor = ''
      }}
    >
      <meshStandardMaterial ref={mat} color={base} map={surfaceMap(surface)} roughness={surfaceRoughness(surface)} />
    </mesh>
  )
}

/**
 * Where a room's label sits front to back (0 = back wall, 1 = front). Narrow rooms side by side in one row get
 * staggered, so their labels don't run into each other on a small map.
 */
function labelDepth(room: Room, rooms: Room[]): number {
  const narrow = (r: Room) => r.x1 - r.x0 < 4.6
  if (room.kind === 'hall') return Math.max(0.5, 1 - 0.6 / (room.z1 - room.z0))
  if (!narrow(room)) return 0.5
  const row = rooms.filter((r) => r.z0 === room.z0 && r.z1 === room.z1).sort((a, b) => a.x0 - b.x0)
  const i = row.indexOf(room)
  const beside = [row[i - 1], row[i + 1]].some((r) => r && narrow(r))
  if (!beside) return 0.5
  return i % 2 ? 0.3 : 0.72
}

interface Rect {
  x0: number
  x1: number
  z0: number
  z1: number
}

/**
 * Where a room's label goes, in plan metres: the clearest patch of floor near its usual place. A label never sits
 * on a pin, and keeps off the furniture where the room has floor to spare.
 */
function labelSpot(room: Room, rooms: Room[], chars: number, pins: { x: number; z: number }[], blocks: Rect[]): { x: number; z: number } {
  const w = room.x1 - room.x0
  const d = room.z1 - room.z0
  const home = { x: room.x0 + w / 2, z: room.z0 + d * labelDepth(room, rooms) }
  // seen from the usual height a label is about this big on the floor, and a pin covers the metre and a half behind its foot
  const lw = Math.min(w - 0.3, 0.27 * chars + 1.1)
  const lh = 0.95
  const cost = (x: number, z: number) => {
    let c = 0
    for (const p of pins) {
      const ox = Math.min(x + lw / 2, p.x + 0.55) - Math.max(x - lw / 2, p.x - 0.55)
      const oz = Math.min(z + lh / 2, p.z + 0.2) - Math.max(z - lh / 2, p.z - 1.5)
      if (ox > 0 && oz > 0) c += 6 * ox * oz
    }
    for (const b of blocks) {
      const ox = Math.min(x + lw / 2, b.x1) - Math.max(x - lw / 2, b.x0)
      const oz = Math.min(z + lh / 2, b.z1) - Math.max(z - lh / 2, b.z0)
      if (ox > 0 && oz > 0) c += ox * oz
    }
    // a spot far from home has to be clearly better to win
    return c + 0.05 * Math.hypot(x - home.x, z - home.z)
  }
  let best = home
  let score = cost(home.x, home.z)
  if (score < 0.05) return home
  const fx = [0.5, 0.36, 0.64, 0.24, 0.76]
  const fz = [labelDepth(room, rooms), 0.5, 0.32, 0.7, 0.2, 0.84]
  for (const fb of fz)
    for (const fa of fx) {
      const x = Math.min(room.x1 - 0.3 - lw / 2, Math.max(room.x0 + 0.3 + lw / 2, room.x0 + w * fa))
      const z = Math.min(room.z1 - 0.95, Math.max(room.z0 + 0.95, room.z0 + d * fb))
      const c = cost(x, z)
      if (c < score - 1e-6) {
        score = c
        best = { x, z }
      }
    }
  return best
}

export function FloorModel({ floor, visible, showLabels, column }: { floor: FloorId; visible: boolean; showLabels: boolean; column: Set<string> | null }) {
  const group = useRef<THREE.Group>(null)
  const labels = useLabelLayer()
  const rooms = useMemo(() => ROOMS.filter((r) => r.floor === floor), [floor, ROOMS])
  const tickets = useStore((s) => s.tickets)
  const selectedRoom = useStore((s) => s.selectedRoom)
  const draftRoom = useStore((s) => s.draft?.roomId)
  const draft = useStore((s) => s.draft)
  const notes = useStore((s) => s.notes)
  // a close-up can push the floor tag off the map's edge, where it would show clipped
  const focus = useStore((s) => s.focus)
  const noted = useMemo(() => new Set(notes.filter((n) => n.status === 'active').map((n) => n.roomId)), [notes])
  const history = useStore((s) => s.history)
  // the pins standing in each room, so its label can keep clear of them
  const spots = useMemo(() => {
    const out: Record<string, { x: number; z: number }> = {}
    for (const room of rooms) {
      const pins = tickets.filter((t) => t.roomId === room.id && (history || t.status !== 'done')).map((t) => pinSpot(t)!)
      // the pin being placed counts too: on the help center form the room's name sat right on top of it
      if (draft && draft.roomId === room.id && draft.floor === floor) pins.push({ x: draft.x, z: draft.z })
      const open = tickets.filter((t) => t.roomId === room.id && t.status !== 'done').length
      // what stands on the floor here, as footprints (anything knee-high or more)
      const blocks = furnish(room)
        .filter((p) => p.y + p.sy > 0.3)
        .map((p) => {
          const r = Math.max(p.sx, p.sz) / 2
          return p.rot ? { x0: p.x - r, x1: p.x + r, z0: p.z - r, z1: p.z + r } : { x0: p.x - p.sx / 2, x1: p.x + p.sx / 2, z0: p.z - p.sz / 2, z1: p.z + p.sz / 2 }
        })
      out[room.id] = labelSpot(room, rooms, room.name.length + (open ? 2 : 0) + (noted.has(room.id) ? 2 : 0), pins, blocks)
    }
    return out
  }, [rooms, tickets, history, noted, draft])

  // rooms with a repeat problem (3+ of one kind in 90 days) are the ones that breathe
  const repeats = useMemo(() => new Set(computeInsights(tickets).flatMap((i) => (i.stacked ? [i.room.id, i.stacked.room.id] : [i.room.id]))), [tickets])

  useFrame(() => {
    if (!group.current) return
    if (floor === 2) group.current.position.y = lift.y
    group.current.visible = presence[floor].v > 0.001
  })

  const inCol = (id: string) => !column || column.has(id)
  // in a close-up of one room the panel beside it carries the detail: only that room keeps its label
  const closeUp = !!focus && !focus.side && !!selectedRoom
  /** where a room sits in the rising wave: left to right, back to front */
  const along = (room: Room) => Math.min(1, Math.max(0, (((room.x0 + room.x1) / 2 / PLAN_W) * 0.8 + ((room.z0 + room.z1) / 2 / PLAN_D) * 0.2)))

  return (
    <group ref={group} visible={false}>
      <Slab glassy={!!column} floor={floor} />
      {TUNE.ghostLines > 0 && <GhostLines rooms={rooms} column={column} />}
      {rooms.map((room) => (
        <RoomSlab key={room.id} room={room} visible={visible} inColumn={inCol(room.id)} />
      ))}
      {rooms.map((room) => {
        // heat is what is open now; resolved requests show as grey pins, never as colour on the floor
        const level = Math.min(3, roomHeat(tickets, room.id, false))
        if (column?.has(room.id)) return <Patch key={room.id} room={room} color="#0e9f9f" base={TUNE.pairWash} pulse={false} inColumn />
        if (level === 0) return null
        return <Patch key={room.id} room={room} color={HEAT[level]} base={TUNE.heatFill[level]} line={TUNE.heatLine} pulse={level >= 3 || repeats.has(room.id)} inColumn={inCol(room.id)} />
      })}
      {rooms
        .filter((room) => column?.has(room.id))
        .map((room) => (
          <Plate key={`plate-${room.id}`} room={room} />
        ))}
      {rooms.map((room) => (
        <Standing key={room.id} room={room} inColumn={inCol(room.id)} paired={!!column?.has(room.id)} along={along(room)} />
      ))}
      {rooms
        .filter((room) => room.id === selectedRoom || room.id === draftRoom)
        .map((room) => (
          <Outline key={`sel-${room.id}`} room={room} />
        ))}
      {rooms.map((room) => {
        const open = roomHeat(tickets, room.id, false)
        return (
          <Html
            portal={labels}
            key={room.id}
            position={[toWorldX(spots[room.id].x), 0.1, toWorldZ(spots[room.id].z)]}
            center
            calculatePosition={crisp}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className={`room-label ${noted.has(room.id) ? 'has-note' : ''} ${closeUp && room.id !== selectedRoom ? 'is-aside' : ''}`} data-room={room.id} style={{ display: visible && showLabels ? undefined : 'none' }}>
              {noted.has(room.id) && (
                <span className={`label-note ${isFresh(room.id) ? 'fresh' : ''}`} title="This room has a note from a past fix">
                  <NoteIcon size={16} />
                </span>
              )}
              <span className="label-name">{room.name}</span>
              {open > 0 && (
                <span className="label-open" data-level={Math.min(3, open)} title={`${open} open ${open === 1 ? 'request' : 'requests'}`}>
                  {open}
                </span>
              )}
            </div>
          </Html>
        )
      })}
      <Html portal={labels} position={[toWorldX(0.6), 0.2, toWorldZ(PLAN_D + 0.9)]} center calculatePosition={crisp} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="floor-tag" style={{ display: visible && !column && !focus ? undefined : 'none' }}>
          {FLOOR_NAMES[floor]}
        </div>
      </Html>
    </group>
  )
}
