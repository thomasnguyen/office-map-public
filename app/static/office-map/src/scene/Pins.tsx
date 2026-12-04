import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { roomById, toWorldX, toWorldZ } from '../data/office'
import { CATEGORIES, type Category, type Ticket } from '../data/tickets'
import { isVisible, pinSpot, useStore } from '../store'
import { useLabelLayer } from './labels'
import { CAM_K, clamp01, easeGlide, lift, reducedMotion, setTransparent, xray } from './motion'

const DONE = '#aab2bd'
const tmp = new THREE.Vector3()

/** keep pins a readable size on screen whether the camera is far or close */
function screenScale(camera: THREE.Camera, p: THREE.Vector3) {
  return Math.min(1.45, Math.max(0.62, camera.position.distanceTo(p) / (21 * CAM_K)))
}

/** counted: this pin is one of the requests the x-ray is counting, so it shows at full strength even when resolved */
function Pin({ t, visible, inColumn, counted }: { t: Ticket; visible: boolean; inColumn: boolean; counted: boolean }) {
  const group = useRef<THREE.Group>(null)
  const head = useRef<THREE.MeshStandardMaterial>(null)
  const stick = useRef<THREE.MeshStandardMaterial>(null)
  const ring = useRef<THREE.MeshStandardMaterial>(null)
  const size = useRef(1)
  const labels = useLabelLayer()
  const dropAt = useStore((s) => s.drops[t.key])
  const pulseAt = useStore((s) => s.pulses[t.key])
  const selected = useStore((s) => s.selectedTicket === t.key)
  const hovered = useStore((s) => s.hoverTicket === t.key)
  // with the room panel open the selected request is the highlighted card there, so its label would only cover the room
  const inPanel = useStore((s) => !!s.selectedRoom && s.mode === 'browse' && !s.resolving)
  const selectTicket = useStore((s) => s.selectTicket)
  const setHover = useStore((s) => s.setHover)
  const mode = useStore((s) => s.mode)
  const spot = pinSpot(t)!
  const floor = roomById(t.roomId!).floor
  const done = t.status === 'done'
  const roomOnly = t.x == null
  const color = done && !counted ? DONE : CATEGORIES[t.category].color

  useFrame(({ camera }) => {
    const g = group.current
    if (!g) return
    const now = performance.now()
    const base = floor === 2 ? lift.y : 0
    // drop in from above, then squash on landing
    let dropY = 0
    let sx = 1
    let sy = 1
    let shown = true
    if (dropAt && !reducedMotion) {
      const p = (now - dropAt) / 520
      if (p < 0) shown = false
      else if (p < 1) dropY = (1 - easeGlide(p)) * 5.5
      else if (p < 1.45) {
        const q = (p - 1) / 0.45
        sx = 1 + 0.04 * Math.sin(Math.PI * q)
        sy = 1 - 0.05 * Math.sin(Math.PI * q)
      }
    }
    g.position.y = base + dropY
    tmp.set(g.position.x, g.position.y, g.position.z)
    let k = screenScale(camera, tmp) * (done ? (counted ? 0.82 : 0.56) : 1) * (selected || hovered ? 1.3 : 1) * (inColumn ? 1 : 1 - 0.4 * xray.v)
    if (pulseAt) {
      const q = clamp01((now - pulseAt) / 650)
      if (q > 0 && q < 1) k *= 1 + 0.2 * Math.sin(Math.PI * q)
    }
    size.current += (k - size.current) * 0.2
    const s = size.current
    g.scale.set(shown ? s * sx : 0.0001, shown ? s * sy : 0.0001, shown ? s * sx : 0.0001)
    const o = inColumn ? 1 : 1 - 0.88 * xray.v
    for (const m of [head.current, stick.current, ring.current]) {
      if (!m) continue
      m.opacity = o
      setTransparent(m, o < 0.995)
    }
  })

  return (
    <group
      ref={group}
      visible={visible}
      position={[toWorldX(spot.x), 0, toWorldZ(spot.z)]}
      onClick={(e) => {
        if (mode !== 'browse' || !visible) return
        e.stopPropagation()
        selectTicket(t.key)
      }}
      onPointerOver={(e) => {
        if (!visible) return
        e.stopPropagation()
        setHover(t.key)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(null)
        document.body.style.cursor = ''
      }}
    >
      <mesh position={[0, done ? 0.55 + (t.daysAgo % 3) * 0.18 : 0.9, 0]} scale-y={done ? (1.1 + (t.daysAgo % 3) * 0.36) / 1.8 : 1} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 1.8, 8]} />
        <meshStandardMaterial ref={stick} color={done ? '#c2c8d0' : '#6b7480'} />
      </mesh>
      {roomOnly ? (
        <>
          <mesh position={[0, 1.95, 0]}>
            <sphereGeometry args={[0.2, 24, 16]} />
            <meshStandardMaterial ref={head} color="#ffffff" />
          </mesh>
          <mesh position={[0, 1.95, 0]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.26, 0.06, 12, 32]} />
            <meshStandardMaterial ref={ring} color={color} emissive={color} emissiveIntensity={0.3} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, done ? 1.2 + (t.daysAgo % 3) * 0.36 : 1.95, 0]} castShadow>
          <sphereGeometry args={[0.26, 24, 16]} />
          <meshStandardMaterial ref={head} color={color} emissive={color} emissiveIntensity={done ? 0 : 0.3} roughness={0.32} />
        </mesh>
      )}
      {selected && (
        <mesh position={[0, 0.05, 0]} rotation-x={-Math.PI / 2} renderOrder={5}>
          <ringGeometry args={[0.34, 0.48, 40]} />
          <meshBasicMaterial color="#1868db" transparent opacity={0.75} depthTest={false} />
        </mesh>
      )}
      <Html portal={labels} position={[0, 2.5, 0]} center zIndexRange={[50, 20]} style={{ pointerEvents: 'none' }}>
        <div className="pin-label" style={{ display: visible && (hovered || (selected && !inPanel)) ? undefined : 'none' }}>
          <b>{t.key}</b> {t.summary}
          {roomOnly && <span className="pin-note"> · room only</span>}
        </div>
      </Html>
    </group>
  )
}

export function Pins({ column, counted }: { column: Set<string> | null; counted: Category | null }) {
  const tickets = useStore((s) => s.tickets)
  const history = useStore((s) => s.history)
  const view = useStore((s) => s.view)
  return (
    <>
      {tickets
        .filter((t) => t.roomId)
        .map((t) => (
          <Pin
            key={t.key}
            t={t}
            inColumn={!column || column.has(t.roomId!)}
            counted={!!column && column.has(t.roomId!) && t.category === counted && t.daysAgo <= 90}
            visible={(history || t.status !== 'done') && isVisible(roomById(t.roomId!).floor, view)}
          />
        ))}
    </>
  )
}

/** the pin you are placing: hollow and pulsing, so it never reads as a ticket yet */
export function DraftPin() {
  const draft = useStore((s) => s.draft)
  const merge = useStore((s) => s.merge)
  const ref = useRef<THREE.Group>(null)
  const ground = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera }) => {
    const g = ref.current
    if (!g) return
    const now = performance.now()
    if (merge) {
      // "+ add me": the draft flies into the existing request's pin, then is gone
      const q = clamp01((now - merge.t0) / 480)
      const e = easeGlide(q)
      g.position.set(toWorldX(merge.fromX + (merge.toX - merge.fromX) * e), (merge.floor === 2 ? lift.y : 0) + Math.sin(Math.PI * q) * 1.2, toWorldZ(merge.fromZ + (merge.toZ - merge.fromZ) * e))
      g.scale.setScalar(Math.max(0.0001, (1 - q * 0.9) * screenScale(camera, g.position)))
      if (q >= 1) useStore.setState({ merge: null })
      return
    }
    if (!draft) return
    g.position.set(toWorldX(draft.x), (draft.floor === 2 ? lift.y : 0) + Math.abs(Math.sin(clock.elapsedTime * 2.4)) * 0.07, toWorldZ(draft.z))
    g.scale.setScalar(screenScale(camera, g.position))
    if (ground.current) {
      const s = 1 + ((clock.elapsedTime * 1.2) % 1) * 1.4
      ground.current.scale.setScalar(s)
      ;(ground.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - ((clock.elapsedTime * 1.2) % 1))
    }
  })
  if (!draft && !merge) return null
  return (
    <group ref={ref}>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.8, 8]} />
        <meshStandardMaterial color="#1868db" />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <sphereGeometry args={[0.2, 24, 16]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 1.95, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.27, 0.055, 12, 32]} />
        <meshStandardMaterial color="#1868db" emissive="#1868db" emissiveIntensity={0.4} />
      </mesh>
      <mesh ref={ground} position={[0, 0.04, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.28, 0.36, 40]} />
        <meshBasicMaterial color="#1868db" transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
