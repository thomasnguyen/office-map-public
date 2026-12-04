import { useEffect, useRef } from 'react'
import { Scene } from './scene/Scene'
import { useStore, type View } from './store'
import { PlaceBanner, Queue } from './ui/Queue'
import { ResolveDialog, RoomPanel } from './ui/RoomNotes'
import { AgentChat } from './ui/AgentChat'

const VIEWS: { id: View; label: string }[] = [
  { id: 1, label: 'Level 1' },
  { id: 2, label: 'Level 2' },
  { id: 'all', label: 'Both floors' },
]

function FloorBar() {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  return (
    <div className="floorbar compact">
      <div className="seg" role="tablist">
        {VIEWS.map((v) => (
          <button key={String(v.id)} role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : ''} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Frames per second, measured from requestAnimationFrame over 2 s windows.
 * Shown small in the corner and logged to the console so a screenshot or a devtools log
 * of the page inside Jira tells us how smooth the iframe is.
 */
function FpsProbe() {
  const out = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frames = 0
    let t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      frames++
      if (now - t0 >= 2000) {
        const fps = Math.round((frames * 1000) / (now - t0))
        if (out.current) out.current.textContent = `${fps} fps`
        ;(window as unknown as { __officeMapFps?: number }).__officeMapFps = fps
        console.info(`[office-map] ${fps} fps, ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`)
        frames = 0
        t0 = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="hello-meta">
      <SourceTag />
      <span ref={out}>… fps</span>
    </div>
  )
}

/** Says where the pins come from. Sample data is always called sample; real requests never are. */
function SourceTag() {
  const source = useStore((s) => s.source)
  const key = useStore((s) => s.projectKey)
  const count = useStore((s) => s.tickets.length)
  const samples = useStore((s) => s.tickets.filter((t) => t.sample).length)
  const standIn = useStore((s) => s.standIn)
  const where = standIn ? ' (local stand-in, not a site)' : ''
  const text =
    source === 'loading'
      ? 'Loading requests…'
      : source === 'jira'
        ? count === 0
          ? `${key} has no requests yet${where}`
          : `${key} requests from Jira${where}${samples ? ` · ${samples} sample` : ''}`
        : 'Sample data'
  return (
    <span data-testid="data-source" data-source={source} data-count={source === 'loading' ? undefined : count} data-sample={source === 'loading' ? undefined : samples}>
      {text}
    </span>
  )
}

export function App() {
  const loadRequests = useStore((s) => s.loadRequests)
  useEffect(() => void loadRequests(), [loadRequests])
  return (
    <div className="app">
      <div className="body">
        <Queue />
        <main className="stage">
          <Scene />
          <PlaceBanner />
          <RoomPanel />
          <ResolveDialog />
          <AgentChat />
          <div className="map-foot">
            <FloorBar />
            <FpsProbe />
          </div>
        </main>
      </div>
    </div>
  )
}
