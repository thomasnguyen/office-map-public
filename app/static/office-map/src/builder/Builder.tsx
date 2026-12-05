// "Set up your office": the facilities admin draws their own building. Name it, set the footprint and the
// floors, then per floor drag out rooms on a half-metre grid, drag them or their edges to fix them, name each
// one and say what kind it is, and click walls for doors. The 3D preview beside the grid is the real model.
// Save writes office:plan (src/officePlan.js); every map in the app shows it from then on.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { KIND_LABEL, LIMITS, ROOM_KINDS } from '../../../../shared/plan.js'
import type { FloorId, Opening, Room, RoomKind } from '../data/office'
import { useStore } from '../store'
import { DOOR_WIDTHS, addRoom, deleteRoom, doorAt, doorOn, rectFrom, rectProblem, renameFloor, renameRoom, setFloorCount, setFootprint, setKind, setRoomRect, snap, toggleDoor, wallAt, type Rect } from './model'
import { Preview } from './Preview'
import { useBuilder } from './state'
import { UploadDialog } from './Upload'
import './builder.css'

/** calm tints per kind on the grid, a step stronger than the model's floors so they read on white */
const KIND_FILL: Record<RoomKind, string> = {
  open: '#f1f2f4',
  meeting: '#e6eef9',
  kitchen: '#f6eedf',
  bath: '#e2eff3',
  reception: '#f3ece2',
  hall: '#ebeae6',
  booth: '#ebeaf3',
  utility: '#eae8e3',
  lounge: '#f5ebdc',
  wellness: '#e5f0e3',
  library: '#f2e9da',
}

const m = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, '')} m`
const area = (r: Rect) => Math.round((r.x1 - r.x0) * (r.z1 - r.z0) * 10) / 10
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// ---------------------------------------------------------------- the grid

type Drag =
  | { kind: 'draw'; ax: number; az: number; rect: Rect }
  | { kind: 'move'; id: string; sx: number; sz: number; orig: Rect; rect: Rect; moved: boolean }
  | { kind: 'edge'; id: string; edge: 'x0' | 'x1' | 'z0' | 'z1'; orig: Rect; rect: Rect }

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

function DoorMark({ o, X, Z, ghost }: { o: Opening; X: (x: number) => number; Z: (z: number) => number; ghost?: boolean }) {
  const h = o.width / 2
  const [x0, z0, x1, z1] = o.axis === 'x' ? [o.x - h, o.z, o.x + h, o.z] : [o.x, o.z - h, o.x, o.z + h]
  const tick = 5
  const [tx, tz] = o.axis === 'x' ? [0, tick] : [tick, 0]
  return (
    <g className={ghost ? 'b-door ghost' : 'b-door'} data-door={ghost ? undefined : `${o.axis}:${o.x}:${o.z}`}>
      <line x1={X(x0)} y1={Z(z0)} x2={X(x1)} y2={Z(z1)} className="b-door-gap" />
      <line x1={X(x0) - tx} y1={Z(z0) - tz} x2={X(x0) + tx} y2={Z(z0) + tz} className="b-door-jamb" />
      <line x1={X(x1) - tx} y1={Z(z1) - tz} x2={X(x1) + tx} y2={Z(z1) + tz} className="b-door-jamb" />
    </g>
  )
}

function Grid() {
  const plan = useBuilder((s) => s.plan)
  const floor = useBuilder((s) => s.floor)
  const tool = useBuilder((s) => s.tool)
  const selected = useBuilder((s) => s.selected)
  const doorWidth = useBuilder((s) => s.doorWidth)
  const edit = useBuilder((s) => s.edit)
  const setB = useBuilder((s) => s.set)
  const fresh = useBuilder((s) => s.fresh)
  const underlay = useBuilder((s) => (s.underlayOn && s.underlay?.floor === s.floor ? s.underlay : null))
  const [wrap, size] = useSize<HTMLDivElement>()
  const svg = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<{ x: number; z: number } | null>(null)

  const pad = 34
  const W = plan.planW
  const D = plan.planD
  const s = Math.max(4, Math.min((size.w - pad * 2) / W, (size.h - pad * 2) / D))
  const ox = Math.round((size.w - W * s) / 2)
  const oy = Math.round((size.h - D * s) / 2)
  const X = (x: number) => ox + x * s
  const Z = (z: number) => oy + z * s

  const toPlan = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - ox) / s, z: (e.clientY - r.top - oy) / s }
  }

  const rooms = plan.rooms.filter((r) => r.floor === floor)
  const otherFloor = plan.rooms.filter((r) => r.floor !== floor)
  const doors = plan.openings.filter((o) => o.floor === floor)

  const problem = drag && drag.kind !== 'move' ? rectProblem(plan, floor, drag.rect, drag.kind === 'edge' ? drag.id : undefined) : drag?.kind === 'move' ? rectProblem(plan, floor, drag.rect, drag.id) : null

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const p = toPlan(e)
    const target = e.target as Element
    if (tool === 'doors') {
      const r = toggleDoor(plan, floor, p.x, p.z, doorWidth)
      if (r) edit(r.plan, { hint: r.added ? null : 'Door removed.' })
      else setB({ hint: 'Click on a wall to put a door in it.' })
      return
    }
    svg.current!.setPointerCapture(e.pointerId)
    const edge = target.closest('[data-edge]')?.getAttribute('data-edge') as 'x0' | 'x1' | 'z0' | 'z1' | null
    const roomEl = target.closest('[data-room-id]')
    const id = edge ? selected : roomEl?.getAttribute('data-room-id')
    const room = id ? plan.rooms.find((r) => r.id === id) : undefined
    if (room && edge) {
      const orig = { x0: room.x0, z0: room.z0, x1: room.x1, z1: room.z1 }
      setDrag({ kind: 'edge', id: room.id, edge, orig, rect: orig })
      return
    }
    if (room) {
      setB({ selected: room.id, hint: null })
      const orig = { x0: room.x0, z0: room.z0, x1: room.x1, z1: room.z1 }
      setDrag({ kind: 'move', id: room.id, sx: p.x, sz: p.z, orig, rect: orig, moved: false })
      return
    }
    const ax = Math.min(W, Math.max(0, snap(p.x)))
    const az = Math.min(D, Math.max(0, snap(p.z)))
    setDrag({ kind: 'draw', ax, az, rect: { x0: ax, z0: az, x1: ax, z1: az } })
  }

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toPlan(e)
    setHover(p)
    if (!drag) return
    if (drag.kind === 'draw') setDrag({ ...drag, rect: rectFrom(plan, drag.ax, drag.az, p.x, p.z) })
    else if (drag.kind === 'move') {
      const w = drag.orig.x1 - drag.orig.x0
      const d = drag.orig.z1 - drag.orig.z0
      const x0 = Math.min(W - w, Math.max(0, snap(drag.orig.x0 + p.x - drag.sx)))
      const z0 = Math.min(D - d, Math.max(0, snap(drag.orig.z0 + p.z - drag.sz)))
      const moved = drag.moved || Math.hypot(p.x - drag.sx, p.z - drag.sz) > 0.2
      setDrag({ ...drag, moved, rect: { x0, z0, x1: x0 + w, z1: z0 + d } })
    } else {
      const r = { ...drag.orig }
      const min = LIMITS.minRoom
      if (drag.edge === 'x0') r.x0 = Math.max(0, Math.min(r.x1 - min, snap(p.x)))
      if (drag.edge === 'x1') r.x1 = Math.min(W, Math.max(r.x0 + min, snap(p.x)))
      if (drag.edge === 'z0') r.z0 = Math.max(0, Math.min(r.z1 - min, snap(p.z)))
      if (drag.edge === 'z1') r.z1 = Math.min(D, Math.max(r.z0 + min, snap(p.z)))
      setDrag({ ...drag, rect: r })
    }
  }

  const onUp = () => {
    if (!drag) return
    setDrag(null)
    if (drag.kind === 'draw') {
      const r = drag.rect
      // a click on empty floor (no drag) just lets go of the selection
      if (r.x1 - r.x0 < GRID_STEP && r.z1 - r.z0 < GRID_STEP) return setB({ selected: null, hint: null })
      const added = addRoom(plan, floor, r)
      if (!added.plan) return setB({ hint: added.error })
      edit(added.plan, { selected: added.id, fresh: [...fresh, added.id!], hint: null, focusName: Date.now() })
      return
    }
    if (drag.kind === 'move' && !drag.moved) return
    const same = drag.rect.x0 === drag.orig.x0 && drag.rect.x1 === drag.orig.x1 && drag.rect.z0 === drag.orig.z0 && drag.rect.z1 === drag.orig.z1
    if (same) return
    const r = setRoomRect(plan, drag.id, drag.rect)
    if (!r.plan) return setB({ hint: r.error })
    edit(r.plan, { hint: null })
  }

  // the room being dragged shows where it's going
  const shown = (room: Room): Rect => (drag && drag.kind !== 'draw' && drag.id === room.id ? drag.rect : room)

  const wallHover = tool === 'doors' && hover ? wallAt(plan, floor, hover.x, hover.z) : null
  const doorHover = tool === 'doors' && hover ? doorAt(plan, floor, hover.x, hover.z) : -1
  const ghostDoor = wallHover && doorHover < 0 ? doorOn(wallHover, floor, doorWidth) : null

  const majors = useMemo(() => {
    const xs: number[] = []
    const zs: number[] = []
    for (let x = 0; x <= W + 1e-6; x += 1) xs.push(x)
    for (let z = 0; z <= D + 1e-6; z += 1) zs.push(z)
    return { xs, zs }
  }, [W, D])

  return (
    <div className={`b-grid tool-${tool}${underlay ? ' has-underlay' : ''}`} ref={wrap}>
      {size.w > 0 && (
        <svg
          ref={svg}
          width={size.w}
          height={size.h}
          data-testid="builder-grid"
          data-px-per-m={s}
          data-origin-x={ox}
          data-origin-y={oy}
          data-floor={floor}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => setDrag(null)}
          onPointerLeave={() => setHover(null)}
          role="application"
          aria-label={`Floor plan of ${plan.floors.find((f) => f.id === floor)?.name ?? 'this floor'}, ${m(W)} by ${m(D)}. Drag to draw a room.`}
        >
          <rect x={X(0)} y={Z(0)} width={W * s} height={D * s} className="b-footprint" />
          {/* the uploaded floor plan, faintly, so the traced rooms can be checked against it (brief 20) */}
          {underlay && (
            <>
              <clipPath id="b-underlay-clip">
                <rect x={X(0)} y={Z(0)} width={W * s} height={D * s} />
              </clipPath>
              <image
                href={underlay.url}
                x={X(underlay.x)}
                y={Z(underlay.z)}
                width={underlay.w * s}
                height={underlay.d * s}
                preserveAspectRatio="none"
                clipPath="url(#b-underlay-clip)"
                className="b-underlay"
                data-testid="builder-underlay"
              />
            </>
          )}
          {majors.xs.map((x) => (
            <line key={`x${x}`} x1={X(x)} y1={Z(0)} x2={X(x)} y2={Z(D)} className={x % 5 === 0 ? 'b-line major' : 'b-line'} />
          ))}
          {majors.zs.map((z) => (
            <line key={`z${z}`} x1={X(0)} y1={Z(z)} x2={X(W)} y2={Z(z)} className={z % 5 === 0 ? 'b-line major' : 'b-line'} />
          ))}
          <rect x={X(0)} y={Z(0)} width={W * s} height={D * s} className="b-footprint-edge" />
          <text x={X(W / 2)} y={Z(0) - 12} className="b-dim" textAnchor="middle">
            {m(W)}
          </text>
          <text x={X(0) - 12} y={Z(D / 2)} className="b-dim" textAnchor="middle" transform={`rotate(-90 ${X(0) - 12} ${Z(D / 2)})`}>
            {m(D)}
          </text>

          {/* the other floor, faintly, so stairs and risers can line up */}
          {otherFloor.map((r) => (
            <rect key={`o-${r.id}`} x={X(r.x0)} y={Z(r.z0)} width={(r.x1 - r.x0) * s} height={(r.z1 - r.z0) * s} className="b-other" />
          ))}

          {rooms.map((room) => {
            const r = shown(room)
            const w = (r.x1 - r.x0) * s
            const h = (r.z1 - r.z0) * s
            const sel = room.id === selected
            const bad = sel && drag && drag.kind !== 'draw' && !!problem
            // a name that does not fit its room: two lines, then a size down, and only then cut short
            const label = room.name || 'Unnamed'
            const split = (n: number): string[] | null => {
              if (label.length <= n) return [label]
              const words = label.split(' ')
              for (let i = words.length - 1; i > 0 && h > 44; i--) {
                const a = words.slice(0, i).join(' ')
                const b = words.slice(i).join(' ')
                if (a.length <= n && b.length <= n) return [a, b]
              }
              return null
            }
            const chars = Math.max(0, Math.floor((w - 10) / 6.6))
            const tight = Math.max(0, Math.floor((w - 6) / 5.9))
            const lines = split(chars) ?? split(tight) ?? [`${label.slice(0, Math.max(0, tight - 1))}…`]
            const small = !split(chars)
            const two = lines.length > 1
            return (
              <g key={room.id} data-room-id={room.id} data-room-name={room.name} className={`b-room${sel ? ' is-sel' : ''}${bad ? ' is-bad' : ''}`}>
                <rect x={X(r.x0)} y={Z(r.z0)} width={w} height={h} fill={KIND_FILL[room.kind]} className="b-room-rect" />
                {/* the name sits on a small white plate, like the map's room tags: over an uploaded plan it covers the plan's own lettering */}
                {w > 34 && h > 22 && (
                  <rect
                    className="b-room-plate"
                    x={X((r.x0 + r.x1) / 2) - Math.min(w - 6, Math.max(...lines.map((l) => l.length)) * (small ? 6.1 : 6.9) + 14) / 2}
                    y={Z((r.z0 + r.z1) / 2) - (two ? 10 : h > 40 ? 3 : -4) - 13}
                    width={Math.min(w - 6, Math.max(...lines.map((l) => l.length)) * (small ? 6.1 : 6.9) + 14)}
                    height={lines.length * 14 + 5}
                    rx={2}
                  />
                )}
                {w > 34 && h > 22 && (
                  <text x={X((r.x0 + r.x1) / 2)} y={Z((r.z0 + r.z1) / 2) - (two ? 10 : h > 40 ? 3 : -4)} textAnchor="middle" className={`b-room-name${small ? ' is-small' : ''}`}>
                    {lines.map((line, i) => (
                      <tspan key={i} x={X((r.x0 + r.x1) / 2)} dy={i ? 14 : 0}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                )}
                {w > 76 && h > 40 && !two && (
                  <text x={X((r.x0 + r.x1) / 2)} y={Z((r.z0 + r.z1) / 2) + 12} textAnchor="middle" className="b-room-size">
                    {m(r.x1 - r.x0)} × {m(r.z1 - r.z0)}
                  </text>
                )}
              </g>
            )
          })}

          {doors.map((o, i) => (
            <DoorMark key={i} o={o} X={X} Z={Z} />
          ))}
          {ghostDoor && <DoorMark o={ghostDoor} X={X} Z={Z} ghost />}
          {tool === 'doors' && doorHover >= 0 && (
            <DoorMark o={doors.find((o) => o === plan.openings[doorHover]) ?? plan.openings[doorHover]} X={X} Z={Z} ghost />
          )}

          {/* the picked room's edge handles: drag one to resize */}
          {tool === 'rooms' &&
            rooms
              .filter((r) => r.id === selected)
              .map((room) => {
                const r = shown(room)
                const cx = X((r.x0 + r.x1) / 2)
                const cz = Z((r.z0 + r.z1) / 2)
                const edges = [
                  { e: 'z0', x1: X(r.x0), y1: Z(r.z0), x2: X(r.x1), y2: Z(r.z0), hx: cx, hy: Z(r.z0) },
                  { e: 'z1', x1: X(r.x0), y1: Z(r.z1), x2: X(r.x1), y2: Z(r.z1), hx: cx, hy: Z(r.z1) },
                  { e: 'x0', x1: X(r.x0), y1: Z(r.z0), x2: X(r.x0), y2: Z(r.z1), hx: X(r.x0), hy: cz },
                  { e: 'x1', x1: X(r.x1), y1: Z(r.z0), x2: X(r.x1), y2: Z(r.z1), hx: X(r.x1), hy: cz },
                ]
                return (
                  <g key={`h-${room.id}`}>
                    {edges.map((g) => (
                      <g key={g.e} data-edge={g.e} className={`b-edge ${g.e[0] === 'x' ? 'ew' : 'ns'}`}>
                        <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} className="b-edge-hit" />
                        <rect x={g.hx - 4.5} y={g.hy - 4.5} width={9} height={9} rx={2} className="b-handle" />
                      </g>
                    ))}
                  </g>
                )
              })}

          {drag?.kind === 'draw' && drag.rect.x1 - drag.rect.x0 + (drag.rect.z1 - drag.rect.z0) > 0 && (
            <g className={problem ? 'b-drawing is-bad' : 'b-drawing'}>
              <rect x={X(drag.rect.x0)} y={Z(drag.rect.z0)} width={(drag.rect.x1 - drag.rect.x0) * s} height={(drag.rect.z1 - drag.rect.z0) * s} />
              <text x={X(drag.rect.x1) + 6} y={Z(drag.rect.z1) + 14} className="b-drawing-size">
                {m(drag.rect.x1 - drag.rect.x0)} × {m(drag.rect.z1 - drag.rect.z0)}
              </text>
            </g>
          )}
        </svg>
      )}
    </div>
  )
}
const GRID_STEP = 0.5

// ---------------------------------------------------------------- the side panel

function NumberField({ label, value, onCommit, min, max }: { label: string; value: number; onCommit: (v: number) => void; min: number; max: number }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const commit = () => {
    const v = Number(text.replace(',', '.'))
    if (Number.isFinite(v)) onCommit(v)
    else setText(String(value))
  }
  return (
    <label className="b-num">
      <span>{label}</span>
      <span className="b-unit">
        <input
          aria-label={`${label} in metres`}
          type="number"
          inputMode="decimal"
          step={0.5}
          min={min}
          max={max}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <i aria-hidden>m</i>
      </span>
    </label>
  )
}

function BuildingFields() {
  const plan = useBuilder((s) => s.plan)
  const edit = useBuilder((s) => s.edit)
  const setB = useBuilder((s) => s.set)
  const floor = useBuilder((s) => s.floor)
  return (
    <section className="b-sec">
      <h3>Building</h3>
      <label className="b-field">
        <span>Name</span>
        <input value={plan.building} placeholder="Mill Street office" maxLength={LIMITS.building} onChange={(e) => edit({ ...plan, building: e.target.value })} />
      </label>
      <div className="b-row">
        <NumberField label="Width" value={plan.planW} min={LIMITS.minSide} max={LIMITS.maxSide} onCommit={(v) => edit(setFootprint(plan, v, plan.planD))} />
        <span className="b-times" aria-hidden>
          ×
        </span>
        <NumberField label="Depth" value={plan.planD} min={LIMITS.minSide} max={LIMITS.maxSide} onCommit={(v) => edit(setFootprint(plan, plan.planW, v))} />
      </div>
      <div className="b-field">
        <span id="b-floors-label">Floors</span>
        <div className="seg b-seg" role="radiogroup" aria-labelledby="b-floors-label">
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              role="radio"
              aria-checked={plan.floors.length === n}
              className={plan.floors.length === n ? 'on' : ''}
              onClick={() => {
                const r = setFloorCount(plan, n)
                if (!r.plan) return setB({ hint: r.error })
                edit(r.plan, { floor: n === 1 ? 1 : floor, hint: null })
              }}
            >
              {n === 1 ? 'One floor' : 'Two floors'}
            </button>
          ))}
        </div>
      </div>
      {plan.floors.map((f) => (
        <label className="b-field" key={f.id}>
          <span>{plan.floors.length > 1 ? (f.id === 1 ? 'Lower floor name' : 'Upper floor name') : 'Floor name'}</span>
          <input value={f.name} maxLength={LIMITS.floorName} onChange={(e) => edit(renameFloor(plan, f.id, e.target.value))} />
        </label>
      ))}
    </section>
  )
}

function RoomFields({ room }: { room: Room }) {
  const plan = useBuilder((s) => s.plan)
  const fresh = useBuilder((s) => s.fresh)
  const edit = useBuilder((s) => s.edit)
  const focusName = useBuilder((s) => s.focusName)
  const name = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focusName && name.current) {
      name.current.focus()
      name.current.select()
    }
  }, [focusName])
  const isFresh = fresh.includes(room.id)
  return (
    <section className="b-sec b-room-fields" data-testid="builder-room" data-room={room.id}>
      <h3>Room</h3>
      <label className="b-field">
        <span>Name</span>
        <input
          ref={name}
          value={room.name}
          maxLength={LIMITS.name}
          onChange={(e) => {
            const r = renameRoom(plan, room.id, e.target.value, isFresh)
            edit(r.plan, { selected: r.id, fresh: isFresh ? fresh.map((f) => (f === room.id ? r.id : f)) : fresh })
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      <label className="b-field">
        <span>Kind of room</span>
        <select aria-label="Kind of room" value={room.kind} onChange={(e) => edit(setKind(plan, room.id, e.target.value as RoomKind))}>
          {ROOM_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <p className="b-meta">
        {m(room.x1 - room.x0)} × {m(room.z1 - room.z0)} · {area(room)} m²
        <br />
        <span title="Requests and room notes point at this id. It follows the name until the room is saved.">
          Id <code>{room.id}</code>
        </span>
      </p>
      <button className="b-quiet b-delete" onClick={() => edit(deleteRoom(plan, room.id), { selected: null })}>
        Delete room
      </button>
    </section>
  )
}

function RoomList() {
  const plan = useBuilder((s) => s.plan)
  const floor = useBuilder((s) => s.floor)
  const selected = useBuilder((s) => s.selected)
  const setB = useBuilder((s) => s.set)
  const rooms = plan.rooms.filter((r) => r.floor === floor)
  const doors = plan.openings.filter((o) => o.floor === floor).length
  return (
    <section className="b-sec b-list">
      <h3>
        <span className="b-floor-name">{plan.floors.find((f) => f.id === floor)?.name || 'This floor'}</span>
        <span className="b-count">
          {plural(rooms.length, 'room')}
          {doors > 0 && ` · ${plural(doors, 'door')}`}
        </span>
      </h3>
      {rooms.length ? (
        <ul>
          {rooms.map((r) => (
            <li key={r.id}>
              <button className={r.id === selected ? 'on' : ''} onClick={() => setB({ selected: r.id, tool: 'rooms' })}>
                <b>{r.name || 'Unnamed'}</b>
                <span>{area(r)} m²</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="b-empty">No rooms on this floor yet. Drag on the grid to draw one.</p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- confirmations

function Confirm() {
  const confirm = useBuilder((s) => s.confirm)
  const setB = useBuilder((s) => s.set)
  const save = useBuilder((s) => s.save)
  const reset = useBuilder((s) => s.reset)
  const startFrom = useBuilder((s) => s.startFrom)
  const projectKey = useStore((s) => s.projectKey) ?? 'the project'
  const before = useBuilder((s) => s.before)
  if (!confirm) return null
  const cancel = () => setB({ confirm: null })
  let title = ''
  let body: ReactNode = null
  let yes = ''
  let danger = false
  let act = () => {}
  if (confirm.kind === 'save') {
    const n = confirm.hits.reduce((a, h) => a + h.keys.length, 0)
    title = `${plural(n, 'request is', 'requests are')} placed in rooms this plan doesn't have`
    body = (
      <>
        <ul className="b-hits">
          {confirm.hits.map((h) => (
            <li key={h.room.id}>
              {plural(h.keys.length, 'request is', 'requests are')} placed in {h.room.name}
              {before.floors.length > 1 ? ` (${before.floors.find((f) => f.id === h.room.floor)?.name})` : ''}; they'll show as "No location yet".
              <span className="b-keys">{h.keys.slice(0, 8).join(', ') + (h.keys.length > 8 ? ` and ${h.keys.length - 8} more` : '')}</span>
            </li>
          ))}
        </ul>
        <p>Office Map won't change these {projectKey} requests. Place them on the new plan when you're ready. Room notes on removed rooms stay saved but are hidden.</p>
      </>
    )
    yes = 'Save anyway'
    act = () => void save(true)
  } else if (confirm.kind === 'reset') {
    title = 'Go back to the sample office?'
    body = <p>This deletes your saved office for everyone who uses Office Map here. Requests keep their spots; ones in rooms the sample office doesn't have show as "No location yet".</p>
    yes = 'Reset to sample'
    danger = true
    act = () => void reset()
  } else {
    const sample = confirm.kind === 'sample'
    title = sample ? 'Start from the sample office?' : 'Start with an empty footprint?'
    body = <p>{sample ? 'The grid gets the sample office: two floors, 17 rooms and their doors, ready to change.' : 'Every room and door on the grid goes.'} Nothing is saved until you press Save.</p>
    yes = sample ? 'Use the sample office' : 'Clear the grid'
    act = () => startFrom(sample ? 'sample' : 'blank')
  }
  return (
    <div className="b-scrim" onPointerDown={(e) => e.target === e.currentTarget && cancel()}>
      <div className="b-confirm" role="alertdialog" aria-modal="true" aria-labelledby="b-confirm-title" data-testid="builder-confirm" data-kind={confirm.kind}>
        <h2 id="b-confirm-title">{title}</h2>
        {body}
        <div className="b-confirm-btns">
          <button className="ghost small" onClick={cancel}>
            {confirm.kind === 'save' ? 'Go back' : 'Cancel'}
          </button>
          <button className={danger ? 'danger small' : 'primary small'} onClick={act} autoFocus>
            {yes}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- the builder

export function Builder() {
  const plan = useBuilder((s) => s.plan)
  const floor = useBuilder((s) => s.floor)
  const tool = useBuilder((s) => s.tool)
  const selected = useBuilder((s) => s.selected)
  const doorWidth = useBuilder((s) => s.doorWidth)
  const dirty = useBuilder((s) => s.dirty)
  const busy = useBuilder((s) => s.busy)
  const error = useBuilder((s) => s.error)
  const hint = useBuilder((s) => s.hint)
  const origin = useBuilder((s) => s.origin)
  const hasSaved = useBuilder((s) => s.hasSaved)
  const savedAt = useBuilder((s) => s.savedAt)
  const setB = useBuilder((s) => s.set)
  const close = useBuilder((s) => s.close)
  const save = useBuilder((s) => s.save)
  const room = plan.rooms.find((r) => r.id === selected && r.floor === floor)

  // Delete removes the picked room, Escape lets go of it (not while typing in a field)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, select, textarea')) return
      const s = useBuilder.getState()
      if (s.confirm) return e.key === 'Escape' && s.set({ confirm: null })
      if ((e.key === 'Delete' || e.key === 'Backspace') && s.selected) {
        e.preventDefault()
        s.edit(deleteRoom(s.plan, s.selected), { selected: null })
      }
      if (e.key === 'Escape') s.set({ selected: null, hint: null })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const status = busy === 'save' ? 'Saving…' : busy === 'reset' ? 'Going back to the sample office…' : dirty ? (origin === 'draft' ? 'Draft from your floor plan, not saved yet' : 'Unsaved changes') : hasSaved ? `Your office${savedAt ? `, saved ${fmtDate(savedAt)}` : ''}` : 'Not saved yet: everyone still sees the sample office'
  const roomCount = plan.rooms.length

  return (
    <div className="builder" data-testid="office-builder" data-floor={floor} data-rooms={roomCount} data-doors={plan.openings.length} data-busy={busy ?? 'idle'} data-dirty={dirty ? 'yes' : 'no'}>
      <header className="b-head">
        <div className="b-title">
          <h2>Set up your office</h2>
          <span className={dirty ? 'b-status is-dirty' : 'b-status'} role="status">
            {status}
          </span>
        </div>
        <div className="b-actions">
          <button className="b-quiet" disabled={!!busy} onClick={() => setB({ uploading: true })} data-testid="upload-plan">
            Upload a floor plan
          </button>
          <button className="b-quiet" disabled={!!busy} onClick={() => setB({ confirm: { kind: 'sample' } })}>
            Start from the sample office
          </button>
          {roomCount > 0 && (
            <button className="b-quiet" disabled={!!busy} onClick={() => setB({ confirm: { kind: 'blank' } })}>
              Clear
            </button>
          )}
          {hasSaved && (
            <button className="b-quiet" disabled={!!busy} onClick={() => setB({ confirm: { kind: 'reset' } })}>
              Reset to sample
            </button>
          )}
          <span className="b-sep" aria-hidden />
          <button className="ghost small" disabled={!!busy} onClick={close}>
            {dirty ? 'Cancel' : 'Close'}
          </button>
          <button className="primary small" disabled={!!busy || !roomCount || !dirty} onClick={() => void save()}>
            {busy === 'save' ? 'Saving…' : 'Save office'}
          </button>
        </div>
      </header>
      {error && (
        <div className="b-error" role="alert">
          {error}
          <button className="link-btn" onClick={() => setB({ error: null })}>
            Dismiss
          </button>
        </div>
      )}
      <div className="b-body">
        <aside className="b-side">
          <BuildingFields />
          <RoomList />
        </aside>
        <main className="b-main" data-testid="om-builder-canvas">
          <div className="b-toolbar" data-testid="om-builder-toolbar">
            {plan.floors.length > 1 && (
              <div className="seg b-seg" role="tablist" aria-label="Floor">
                {plan.floors.map((f) => (
                  <button key={f.id} role="tab" aria-selected={floor === f.id} className={floor === f.id ? 'on' : ''} onClick={() => setB({ floor: f.id as FloorId, selected: null, hint: null })}>
                    {f.name || `Floor ${f.id}`}
                  </button>
                ))}
              </div>
            )}
            <div className="seg b-seg" role="radiogroup" aria-label="Tool">
              <button role="radio" aria-checked={tool === 'rooms'} className={tool === 'rooms' ? 'on' : ''} onClick={() => setB({ tool: 'rooms', hint: null })}>
                Rooms
              </button>
              <button role="radio" aria-checked={tool === 'doors'} className={tool === 'doors' ? 'on' : ''} onClick={() => setB({ tool: 'doors', selected: null, hint: null })}>
                Doors
              </button>
            </div>
            {tool === 'doors' && (
              <label className="b-doorw">
                Door width
                <select value={doorWidth} onChange={(e) => setB({ doorWidth: Number(e.target.value) })}>
                  {DOOR_WIDTHS.map((w) => (
                    <option key={w} value={w}>
                      {m(w)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <TracedNote />
          <Grid />
          <p className={hint ? 'b-hint is-warn' : 'b-hint'} role={hint ? 'status' : undefined}>
            {hint ??
              (tool === 'doors'
                ? 'Click a wall to add a door. Click a door to take it out.'
                : roomCount
                  ? 'Drag on empty floor for a new room. Drag a room to move it, its handles to resize.'
                  : 'Drag on the grid to draw your first room. It snaps to half metres.')}
          </p>
        </main>
        <aside className="b-right">
          <section className="b-preview" aria-label="3D preview">
            <Preview floor={floor} />
            <div className="b-preview-head">
              <b>Preview</b>
              <span>{plan.floors.find((f) => f.id === floor)?.name}</span>
            </div>
          </section>
          {room ? (
            <RoomFields room={room} />
          ) : (
            <p className="b-preview-note">The preview is the model the queue page, the help center and the Confluence guide will show. Pick a room on the grid to name it and say what kind it is.</p>
          )}
        </aside>
      </div>
      <Confirm />
      <UploadDialog />
    </div>
  )
}

/** Over the grid while a traced draft is open: say plainly it's a machine's first go, and let the picture be hidden. */
function TracedNote() {
  const traced = useBuilder((s) => s.traced)
  const underlay = useBuilder((s) => s.underlay)
  const on = useBuilder((s) => s.underlayOn)
  const floor = useBuilder((s) => s.floor)
  const setB = useBuilder((s) => s.set)
  if (!traced) return null
  return (
    <div className="b-traced" role="note" data-testid="builder-traced" data-rooms={traced.rooms} data-doors={traced.doors} data-preview={traced.preview ? 'yes' : 'no'}>
      <p>
        <b>Traced automatically, check every room before saving.</b>
        <span>
          {plural(traced.rooms, 'room')} and {plural(traced.doors, 'door')} from {traced.file}
          {traced.preview ? ' (preview: a recorded tracing, no model)' : ''}.
          {traced.dropped.length ? ` Left out: ${traced.dropped.slice(0, 4).join(', ')}${traced.dropped.length > 4 ? '…' : ''}.` : ''}
        </span>
      </p>
      {underlay && underlay.floor === floor && (
        <label className="b-traced-toggle">
          <input type="checkbox" checked={on} onChange={(e) => setB({ underlayOn: e.target.checked })} /> Show the floor plan
        </label>
      )}
    </div>
  )
}

