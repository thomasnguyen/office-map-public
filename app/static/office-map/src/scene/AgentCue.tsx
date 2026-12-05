// The map shows what the agent did (brief 44). A cue arrives in the store (`playAgentCue`); the player below turns
// it into timed beats (the camera's flights, the pin's fall, the glass view), the pieces under it draw them, and the
// cue is cleared when the last beat is over. Nothing here runs, or is even mounted, while no cue plays.
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { FLOOR_NAMES, WALL_H, findRoom, toWorldX, toWorldZ, type FloorId, type Room } from '../data/office'
import { inForge } from '../forge'
import type { Insight } from '../insights'
import { pinSpot, useStore, type View } from '../store'
import { SparkleIcon } from '../ui/icons'
import { FLIGHT_MS, HOP_MS, landPlan, tourPlan } from './cuePlan'
import { pairFocus, pairFor, parseCue, roomFocus } from './cueRooms'
import { useLabelLayer } from './labels'
import { clamp01, damp, easeGlide, eye, flight, lift, reducedMotion, stir, wake, type Eye } from './motion'
import { H, R, screenScale } from './Pins'

/** the agent's own colour, the one its chat panel wears */
const AGENT = '#6e5dc6'

/** one landing: where, and when each beat happens (performance.now) */
export interface Landing {
  key: string
  floor: FloorId
  x: number
  z: number
  t0: number
  beam: number
  impact: number
  label: number
  labelOff: number
  /** the label steps out while the office is glass (the pins fan apart there), and comes back after */
  hush: [number, number] | null
}
export interface Stop {
  room: Room
  n: number
  of: number
  glass: boolean
}
/** what the scene draws for the cue right now */
export const useCueStage = create<{ land: Landing | null; column: Insight | null; stop: Stop | null }>(() => ({ land: null, column: null, stop: null }))
const stage = (patch: Partial<{ land: Landing | null; column: Insight | null; stop: Stop | null }>) => {
  useCueStage.setState(patch)
  wake(300)
}

// ---------- the player ----------

type Kept = { view: View; focus: ReturnType<typeof useStore.getState>['focus']; selectedRoom: string | null; selectedTicket: string | null; activeInsight: string | null; history: boolean }
const keep = (): Kept => {
  const s = useStore.getState()
  return { view: s.view, focus: s.focus, selectedRoom: s.selectedRoom, selectedTicket: s.selectedTicket, activeInsight: s.activeInsight, history: s.history }
}

/**
 * Plays the cue in the store, one at a time. A hand on the map (a drag, the wheel) or on the app (a floor tab, a
 * room, a repeat problem) takes over: the cue stops where it is and nothing more moves. Mounted inside the canvas.
 */
export function AgentCuePlayer() {
  const cue = useStore((s) => s.agentCue)

  useEffect(() => {
    if (!cue) return
    const timers: number[] = []
    let own = false
    let over = false
    /** the store, changed by the cue itself (anybody else changing these takes over) */
    type S = ReturnType<typeof useStore.getState>
    const set = (patch: Partial<S> | ((s: S) => Partial<S>)) => {
      own = true
      useStore.setState(patch)
      own = false
    }
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => !over && fn(), ms))
    const fly = (patch: Partial<Kept>) => set((s) => ({ ...patch, focusN: s.focusN + 1 }))
    const finish = () => {
      if (over) return
      over = true
      flight.ms = 0
      stage({ land: null, column: null, stop: null })
      if (useStore.getState().agentCue === cue) set({ agentCue: null })
    }
    /** somebody took over: stop every beat still to come, let the glass settle, leave the camera with them */
    const cancel = () => {
      if (over) return
      over = true
      for (const t of timers) clearTimeout(t)
      flight.ms = 0
      const land = useCueStage.getState().land
      const now = performance.now()
      // (a pin already falling still lands, and its label says its piece briefly)
      stage({ land: land && now < land.labelOff ? { ...land, hush: null, labelOff: Math.min(land.labelOff, Math.max(now, land.label) + 1400) } : null, column: null, stop: null })
      window.setTimeout(() => useCueStage.getState().land?.t0 === land?.t0 && stage({ land: null }), 2600)
      if (useStore.getState().agentCue === cue) set({ agentCue: null })
    }
    eye.grabbed = cancel
    /** a landing whose request isn't on the map yet (the agent's chat is still reading it in): set when it arrives */
    let late: ((tickets: ReturnType<typeof useStore.getState>['tickets']) => void) | null = null
    const off = useStore.subscribe((now, was) => {
      if (late && !over && now.tickets !== was.tickets) late(now.tickets)
      if (own || over) return
      if (now.view !== was.view || now.selectedRoom !== was.selectedRoom || now.selectedTicket !== was.selectedTicket || now.activeInsight !== was.activeInsight || now.mode !== was.mode) cancel()
    })

    const s = useStore.getState()
    const before = keep()
    if (cue.kind === 'land') {
      const room = findRoom(cue.roomId)
      if (!room) finish()
      else {
        const t = s.tickets.find((x) => x.key === cue.key && x.roomId === room.id)
        const spot = (t && pinSpot(t)) ?? { x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 }
        const pair = cue.repeat ? pairFor(room.id, s.tickets, t?.category, true) : null
        const plan = landPlan(!!pair, reducedMotion)
        const now = performance.now()
        flight.ms = FLIGHT_MS
        const history = s.history || t?.status === 'done' || false
        set((st) => ({
          view: room.floor,
          history,
          selectedRoom: null,
          selectedTicket: null,
          activeInsight: null,
          // the pin leaves the map and falls again when the camera is there to see it
          drops: t ? { ...st.drops, [t.key]: now + plan.drop } : st.drops,
          focus: roomFocus(room),
          focusN: st.focusN + 1,
        }))
        stage({
          land: { key: cue.key, floor: room.floor, x: spot.x, z: spot.z, t0: now, beam: now + plan.beam, impact: now + plan.impact, label: now + plan.label, labelOff: now + plan.labelOff, hush: pair ? [now + plan.glass! - 160, now + plan.back! + (reducedMotion ? 0 : FLIGHT_MS * 0.7)] : null },
          column: null,
          stop: null,
        })
        if (!t && cue.key)
          late = (tickets) => {
            const found = tickets.find((x) => x.key === cue.key && x.roomId === room.id)
            const land = useCueStage.getState().land
            if (!found || !land || performance.now() > now + plan.label) return
            late = null
            // it arrived while the camera was on its way: the line and the pin come down on its own spot
            const drop = Math.max(performance.now() + 80, now + plan.drop)
            const spot = pinSpot(found)!
            set((st) => ({ drops: { ...st.drops, [found.key]: drop } }))
            stage({ land: { ...land, x: spot.x, z: spot.z, beam: drop - 180, impact: drop + 320, label: drop + 380 } })
          }
        if (pair) {
          at(plan.glass!, () => {
            stage({ column: pair })
            fly({ view: 'all', history: true, focus: pairFocus(pair) })
          })
          at(plan.back!, () => {
            stage({ column: null })
            fly({ view: room.floor, history, focus: roomFocus(room) })
          })
        }
        at(plan.end, finish)
      }
    } else {
      const rooms = cue.stops.map((id) => findRoom(id)).filter((r): r is Room => !!r)
      const pairs = rooms.map((r) => pairFor(r.id, s.tickets))
      const plan = tourPlan(pairs.map((p) => !!p))
      const from: Eye | null = eye.capture?.() ?? null
      if (!rooms.length) finish()
      else {
        flight.ms = HOP_MS
        rooms.forEach((room, i) => {
          const pair = pairs[i]
          at(plan.at[i], () => {
            stage({ land: null, column: pair, stop: { room, n: i + 1, of: rooms.length, glass: !!pair } })
            const quiet = { selectedRoom: null, selectedTicket: null, activeInsight: null }
            if (pair) fly({ ...quiet, view: 'all', history: true, focus: pairFocus(pair) })
            else fly({ ...quiet, view: room.floor, history: before.history, focus: roomFocus(room) })
          })
        })
        // back to where it was: the same floor, the same panel, the same camera (a view turned by hand included)
        at(plan.home, () => {
          stage({ column: null, stop: null })
          if (from && eye.restore) {
            set(before)
            eye.restore(from, !reducedMotion)
          } else fly(before)
        })
        at(plan.end, finish)
      }
    }
    return () => {
      // (a new cue replacing this one, or the map going away)
      off()
      if (eye.grabbed === cancel) eye.grabbed = null
      if (!over) {
        over = true
        for (const t of timers) clearTimeout(t)
        flight.ms = 0
        stage({ land: null, column: null, stop: null })
      }
    }
  }, [cue])

  // the dev hook: ?cue=land:<roomId> and ?cue=tour:<a>,<b>,<c> on the preview (never inside Jira), once the office
  // has stood up and its pins have landed. The shot scripts call the same thing by hand (window.__officeMapCue)
  useEffect(() => {
    const w = window as unknown as { __officeMapE2E?: boolean; __officeMapCue?: (spec: string) => boolean }
    const play = (spec: string | null) => {
      const c = parseCue(spec, useStore.getState().tickets)
      if (c) useStore.getState().playAgentCue(c)
      return !!c
    }
    if (w.__officeMapE2E) w.__officeMapCue = play
    const spec = inForge() ? null : new URLSearchParams(location.search).get('cue')
    let timer = 0
    if (spec) {
      const wait = () => {
        const s = useStore.getState()
        if (s.source !== 'loading' && s.tickets.length) timer = window.setTimeout(() => play(spec), 2400)
        else timer = window.setTimeout(wait, 250)
      }
      wait()
    }
    return () => {
      clearTimeout(timer)
      delete w.__officeMapCue
    }
  }, [])
  return null
}

// ---------- a landing: the plumb line, the survey mark, the ripple, the label ----------

// The look was chosen on a taste sheet of three (app/proof/44-taste-sheet.png): a draughtsman's plumb line and a
// survey mark in the app's blue won over a soft violet column of light and a beam in the request's own colour,
// which read as a glow borrowed from somewhere else. This one is drawn the way the office is: as a plan.
/** the app's blue: the same one the pin you are placing by hand wears */
const LINE = '#1868db'
/** in pin-sized units (the whole mark is scaled with the pin, so it is the same size on screen at any zoom) */
const LINE_R = 0.034
const LINE_H = 4.2
const MARK_R = 0.92
const TICK = 0.3
const RING_MS = 860

/** the line is solid at the bob and thins out towards the top of the picture */
function fade(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 128, 0, 0)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.55, '#e0e0e0')
  grad.addColorStop(1, '#000000')
  g.fillStyle = grad
  g.fillRect(0, 0, 4, 128)
  return new THREE.CanvasTexture(c)
}

function Land({ land }: { land: Landing }) {
  const labels = useLabelLayer()
  const group = useRef<THREE.Group>(null)
  const fx = useRef<THREE.Group>(null)
  const line = useRef<THREE.Mesh>(null)
  const bob = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const mark = useRef<THREE.Group>(null)
  const anchor = useRef<THREE.Group>(null)
  const label = useRef<HTMLDivElement>(null)
  const shown = useRef(0)
  const sample = useStore((s) => s.tickets.find((t) => t.key === land.key)?.sample)
  // (made for this landing and thrown away after it: nothing of the agent's is kept on the map between cues)
  const parts = useMemo(() => {
    const alphaMap = fade()
    const ink = (opacity = 0) => new THREE.MeshBasicMaterial({ color: LINE, transparent: true, opacity, depthWrite: false, depthTest: false })
    const lineMat = ink()
    lineMat.alphaMap = alphaMap
    return {
      alphaMap,
      lineGeo: new THREE.CylinderGeometry(LINE_R, LINE_R, 1, 12, 1, true).translate(0, 0.5, 0),
      lineMat,
      // the bob: a small weight that comes to a point, hanging point down
      bobGeo: new THREE.ConeGeometry(0.1, 0.3, 20).rotateX(Math.PI).translate(0, 0.15, 0),
      bobMat: ink(),
      ringGeo: new THREE.RingGeometry(0.965, 1, 96).rotateX(-Math.PI / 2),
      ringMat: ink(),
      markGeo: new THREE.RingGeometry(MARK_R - 0.035, MARK_R, 96).rotateX(-Math.PI / 2),
      tickGeo: new THREE.BoxGeometry(TICK, 0.001, 0.04),
      markMat: ink(),
    }
  }, [])
  useEffect(
    () => () => {
      for (const p of Object.values(parts)) p.dispose()
    },
    [parts],
  )
  // the label's beats can fall while the map is at rest: ask for the frames that bring it in and fade it out
  useEffect(() => {
    const times = [land.label, land.labelOff, ...(land.hush ?? [])].map((t) => window.setTimeout(() => wake(700), Math.max(0, t - performance.now())))
    return () => times.forEach(clearTimeout)
  }, [land])

  useFrame(({ camera, size }, dt) => {
    const g = group.current
    if (!g) return
    const now = performance.now()
    g.position.set(toWorldX(land.x), land.floor === 2 ? lift.y : 0, toWorldZ(land.z))
    const s = screenScale(camera, g.position, size.height)
    fx.current?.scale.setScalar(s)
    let moving = false
    const still = reducedMotion
    // the plumb line comes down from above and finds the spot; the pin falls along it; then the line is drawn up
    const down = easeGlide(clamp01((now - land.beam) / 240))
    const out = easeGlide(clamp01((now - land.impact) / 380))
    const lineOn = !still && now >= land.beam && out < 1
    if (line.current && bob.current) {
      line.current.visible = bob.current.visible = lineOn
      if (lineOn) {
        // (its foot is the bob's top: the bob hangs a pin's height above the floor until the pin has passed)
        const foot = LINE_H * (1 - down) + 0.34 + LINE_H * 0.5 * out
        line.current.position.y = foot
        line.current.scale.y = Math.max(0.001, LINE_H * 1.15 - foot)
        bob.current.position.y = foot - 0.3
        parts.lineMat.opacity = 0.95 * clamp01((now - land.beam) / 120) * (1 - out)
        parts.bobMat.opacity = parts.lineMat.opacity
        moving = true
      }
    }
    // the survey mark is drawn as the line comes down (it closes in on the spot), and fades once the pin stands on it
    if (mark.current) {
      const q = clamp01((now - land.beam) / 300)
      const gone = clamp01((now - land.impact - 700) / 600)
      const on = !still && q > 0 && gone < 1
      mark.current.visible = on
      if (on) {
        mark.current.scale.setScalar(1.3 - 0.3 * easeGlide(q))
        mark.current.rotation.y = (1 - easeGlide(q)) * 0.5
        parts.markMat.opacity = 0.92 * q * (1 - gone)
        moving = true
      }
    }
    // where the pin lands, the floor answers once: a fine ring that spreads from the mark and thins out
    if (ring.current) {
      const q = clamp01((now - land.impact) / RING_MS)
      const on = !still && q > 0 && q < 1
      ring.current.visible = on
      if (on) {
        ring.current.scale.setScalar(MARK_R * (1 + 1.5 * easeGlide(q)))
        parts.ringMat.opacity = 0.7 * Math.pow(1 - q, 1.5)
        moving = true
      }
    }
    // the label rides just above the pin's head, and arrives a breath after it
    const want = now >= land.label && now < land.labelOff && !(land.hush && now >= land.hush[0] && now < land.hush[1]) ? 1 : 0
    if (still || Math.abs(shown.current - want) < 0.004) shown.current = want
    else {
      shown.current = damp(shown.current, want, want ? 16 : 11, dt)
      moving = true
    }
    if (anchor.current) anchor.current.position.y = (H + R) * s * 1.06
    if (label.current) {
      const v = shown.current
      const pop = still ? 1 : easeGlide(clamp01((now - land.label) / 360))
      label.current.style.opacity = v.toFixed(3)
      label.current.style.transform = `translate(-50%, -100%) translateY(${(-10 - 6 * pop + (1 - v) * 4).toFixed(2)}px) scale(${(0.94 + 0.06 * (want ? pop : v)).toFixed(4)})`
      label.current.style.visibility = v > 0.01 ? 'visible' : 'hidden'
    }
    if (moving) stir()
  })

  return (
    <group ref={group}>
      <group ref={fx}>
        <mesh ref={line} geometry={parts.lineGeo} material={parts.lineMat} renderOrder={12} visible={false} />
        <mesh ref={bob} geometry={parts.bobGeo} material={parts.bobMat} renderOrder={12} visible={false} />
        <mesh ref={ring} geometry={parts.ringGeo} material={parts.ringMat} position={[0, 0.05, 0]} renderOrder={9} visible={false} />
        <group ref={mark} position={[0, 0.05, 0]} visible={false}>
          <mesh geometry={parts.markGeo} material={parts.markMat} renderOrder={9} />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} geometry={parts.tickGeo} material={parts.markMat} rotation-y={(i * Math.PI) / 2} position={[Math.cos((i * Math.PI) / 2) * (MARK_R + TICK * 0.3), 0, -Math.sin((i * Math.PI) / 2) * (MARK_R + TICK * 0.3)]} renderOrder={9} />
          ))}
        </group>
      </group>
      <group ref={anchor}>
        <Html portal={labels} zIndexRange={[60, 50]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className="agent-placed" data-testid="om-agent-placed" style={{ opacity: 0, visibility: 'hidden' }}>
            <span className="agent-placed-mark">
              <SparkleIcon />
            </span>
            {land.key && <b>{land.key}</b>}
            {sample && <span className="agent-placed-sample">Sample</span>}
            <span>Placed by Office Map agent</span>
          </div>
        </Html>
      </group>
    </group>
  )
}

export function AgentLand() {
  const land = useCueStage((s) => s.land)
  return land ? <Land key={land.t0} land={land} /> : null
}

// ---------- a tour stop: the room the agent is talking about ----------

const RISE_MS = 320

/** a fine frame round the stop's room at wall-top height, in the agent's colour, and where the tour is */
export function AgentStop() {
  const stop = useCueStage((s) => s.stop)
  const g = useRef<THREE.Group>(null)
  const t0 = useMemo(() => performance.now(), [stop?.room.id, stop?.n])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: AGENT, transparent: true, opacity: 0, depthTest: false }), [])
  useEffect(() => () => mat.dispose(), [mat])
  useFrame(() => {
    if (!g.current || !stop) return
    const p = reducedMotion ? 1 : easeGlide(clamp01((performance.now() - t0 - 180) / RISE_MS))
    g.current.position.y = stop.room.floor === 2 ? lift.y : 0
    mat.opacity = 0.95 * p
    if (p < 1) stir()
  })
  if (!stop) return null
  const room = stop.room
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
      {/* (the glass view frames its pair in teal already: one frame is enough) */}
      {!stop.glass && (
        <group ref={g}>
          {bars.map(([x, z, sx, sz], i) => (
            <mesh key={i} position={[x, WALL_H + 0.07, z]} renderOrder={8} material={mat}>
              <boxGeometry args={[sx, 0.06, sz]} />
            </mesh>
          ))}
        </group>
      )}
    </>
  )
}

/** where the tour is, in words, along the top of the map (outside the canvas: plain HTML over it) */
export function AgentTourChip() {
  const stop = useCueStage((s) => s.stop)
  if (!stop) return null
  return (
    <div className="agent-tour" data-testid="om-agent-tour" aria-live="polite">
      <span className="agent-placed-mark">
        <SparkleIcon />
      </span>
      <span>
        Office Map agent is showing{' '}
        <b key={stop.n}>
          {FLOOR_NAMES[stop.room.floor]} {stop.room.name}
        </b>
      </span>
      <span className="agent-tour-n">
        {stop.n} of {stop.of}
      </span>
    </div>
  )
}
