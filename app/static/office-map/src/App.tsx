import { Suspense, lazy, useEffect, useState, type CSSProperties } from 'react'
import { Scene } from './scene/Scene'
import { FLOORS, FLOOR_NAMES, OFFICE_SOURCE, ROOMS } from './data/office'
import { useOfficeRev } from './builder/Preview'
import { useBuilder } from './builder/state'
import { planApi } from './forge'
import { PREVIEW } from './preview'
import { useStore, type View } from './store'
import { CATEGORIES, type Category } from './data/tickets'
import { WINDOW_DAYS } from './insights'
import { AppIcon } from './ui/AppIcon'
import { Insights } from './ui/Insights'
import { CategoryIcon, PlaceBanner, Queue } from './ui/Queue'
import { ResolveDialog, RoomPanel } from './ui/RoomNotes'
import { AgentChat } from './ui/AgentChat'
import { SpaceLink, SpacePrompt, useLoadSpace, useSpaceName } from './ui/SpacePicker'
import { TourLink, TourRow } from './ui/Tour'
import './ui/map-bar.css'

/**
 * The room builder, its floor-plan upload and their styles (about 36 KB) are only for the people who set the office
 * up: fetched when the "Set up your office" button shows, so it is there by the time it is clicked.
 */
const builderCode = () => import('./builder/Builder')
const Builder = lazy(() => builderCode().then((m) => ({ default: m.Builder })))

/** the plan's floors by name, and both together when there are two; a one-floor office has no tabs */
const views = (): { id: View; label: string }[] =>
  FLOORS.length > 1
    ? [
        { id: 1, label: FLOOR_NAMES[1] },
        { id: 2, label: FLOOR_NAMES[2] },
        { id: 'all', label: 'Both floors' },
      ]
    : []

function FloorBar() {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const history = useStore((s) => s.history)
  const setHistory = useStore((s) => s.setHistory)
  return (
    <div className="floorbar" data-view={String(view)}>
      <div className="seg" role="tablist" hidden={FLOORS.length < 2} data-testid="om-floor-tabs">
        {views().map((v) => (
          <button key={String(v.id)} role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : ''} data-floor={String(v.id)} onClick={() => setView(v.id)}>
            <span className="seg-label">{v.label}</span>
          </button>
        ))}
      </div>
      <label className="history-toggle" title={`Also show requests resolved in the last ${WINDOW_DAYS} days`}>
        <input type="checkbox" checked={history} onChange={(e) => setHistory(e.target.checked)} />
        <span className="history-label">Show resolved</span>
      </label>
      <HeatKey />
      <PinKey />
    </div>
  )
}

const KINDS = (Object.keys(CATEGORIES) as Category[]).filter((c) => c !== 'other')

/**
 * What the pin colours mean, in the map's own key beside the room shading (it used to be a row of labels in the
 * app's bar). Icons only: each names its kind on hover, and the same icons lead each row of the list.
 */
function PinKey() {
  return (
    <ul className="pin-key" aria-label="Pin colour: the kind of request">
      <li className="pin-key-t">Pins</li>
      {KINDS.map((c) => (
        <li key={c} className="pin-kind">
          <CategoryIcon category={c} size={14} />
          <span className="vh">{CATEGORIES[c].label}</span>
        </li>
      ))}
    </ul>
  )
}

/** the three steps of the floor wash (DESIGN.md: amber, orange, red), lightest first */
const HEAT = [
  { n: '1', color: '#f5a524', unit: '' },
  { n: '2', color: '#ef7a2e', unit: '' },
  { n: '3+', color: '#e0453a', unit: 'open' },
]

/** What the wash on a room's floor means: how many requests are open there now. */
function HeatKey() {
  // the two-floor view counts a repeat problem's requests over 90 days; this key counts what's open now, so it steps out
  const pair = useStore((s) => s.view === 'all' && !!s.activeInsight)
  if (pair) return null
  return (
    <ul className="heat-key" aria-label="Floor colour: open requests in a room">
      <li className="heat-key-t">Room shading</li>
      {HEAT.map((h) => (
        <li key={h.n} className="heat-step" data-n={h.n} style={{ '--heat': h.color } as CSSProperties}>
          <i style={{ background: h.color }} />
          <span className="heat-n">{h.n}</span>
          {h.unit && <span className="heat-unit"> {h.unit}</span>}
        </li>
      ))}
    </ul>
  )
}

/**
 * Frames per second, measured from requestAnimationFrame over 2 s windows and logged to the console,
 * so a devtools log of the page inside Jira tells us how smooth the iframe is. `window.__officeMapFps`
 * is what the judge-path test waits for: proof the render loop is running. Nothing is drawn.
 */
function useFpsProbe() {
  useEffect(() => {
    let frames = 0
    let t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      frames++
      if (now - t0 >= 2000) {
        const fps = Math.round((frames * 1000) / (now - t0))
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
}

/** Says where the pins come from. Sample data is always called sample; real requests never are. */
function SourceTag() {
  const source = useStore((s) => s.source)
  const key = useSpaceName(useStore((s) => s.projectKey))
  const count = useStore((s) => s.tickets.length)
  const samples = useStore((s) => s.tickets.filter((t) => t.sample).length)
  // the sample panel counts the requests the app made (its own record); Jira's search can lag that by one or two
  // just after a load, so the bar says the same number as the panel and never a second one
  const made = useStore((s) => s.sampleCount)
  const standIn = useStore((s) => s.standIn)
  const where = standIn ? ' · local stand-in' : ''
  const text =
    source === 'loading'
      ? 'Loading requests…'
      : source === 'jira'
        ? PREVIEW
          ? // the public preview has no Jira behind it: it never says "from Jira"
            count === 0
            ? 'No requests on the map · preview'
            : `${made || samples || count} sample requests · preview`
          : count === 0
          ? `${key} has no requests yet${where}`
          : `${key} requests from Jira${where}${made || samples ? ` · ${made || samples} sample` : ''}`
        : 'Sample data'
  return (
    <span data-testid="data-source" data-source={source} data-count={source === 'loading' ? undefined : count} data-sample={source === 'loading' ? undefined : samples}>
      {text}
    </span>
  )
}

/** "Set up your office": the room builder, for Jira admins and the project's admins (src/officePlan.js checks again on save) */
function SetupButton() {
  const [admin, setAdmin] = useState(false)
  const openBuilder = useBuilder((s) => s.openBuilder)
  const source = useStore((s) => s.source)
  useEffect(() => {
    let live = true
    planApi
      .access()
      .then((a) => live && setAdmin(a.admin))
      .catch((e) => console.error('[office-map] could not check who may set up the office:', e))
    return () => void (live = false)
  }, [])
  useEffect(() => {
    if (admin) void builderCode()
  }, [admin])
  if (!admin || source === 'loading') return null
  return (
    <button className="ghost small appbar-setup" onClick={() => openBuilder()} data-testid="setup-office">
      Set up your office
    </button>
  )
}

export function App() {
  const loadRequests = useStore((s) => s.loadRequests)
  const building = useBuilder((s) => s.open)
  useEffect(() => void loadRequests(), [loadRequests])
  useFpsProbe()
  useLoadSpace()
  // re-render when the office changes, so the data tags and floor tabs follow it
  useOfficeRev()
  return (
    <div className="app" data-testid="om-app-root" data-chrome="37.1" data-office={OFFICE_SOURCE} data-office-rooms={ROOMS.length}>
      <header className="appbar" data-testid="om-app-bar">
        <AppIcon size={28} />
        <div className="appbar-name">
          {/* Jira prints the page's name right above the frame, so the bar leads with where the requests come from */}
          <b className="vh">Office Map</b>
          <SourceTag />
        </div>
        {!building && <SpaceLink />}
        {!building && <TourLink />}
        {!building && <SetupButton />}
      </header>
      {!building && <SpacePrompt />}
      {!building && <TourRow />}
      {building ? (
        <Suspense fallback={null}>
          <Builder />
        </Suspense>
      ) : (
        <div className="body">
          <Queue />
          <main className="stage" data-testid="om-queue-stage">
            <Scene />
            <Insights />
            <PlaceBanner />
            <RoomPanel />
            <ResolveDialog />
            <AgentChat />
            <div className="map-foot">
              <FloorBar />
            </div>
          </main>
        </div>
      )}
    </div>
  )
}
