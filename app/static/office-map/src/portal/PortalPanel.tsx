// The help center's raise-request form, with the map: the employee clicks where the problem is and
// picks what kind it is. The spot is saved with the request (view.submit, see api.ts). Before they
// send it, an open request of the same kind in that room is shown, with "Add me" to join it as a
// request participant. Ported from the prototype's ReportFlow (office-map-poc/src/ui/Panels.tsx).
import { useEffect, useRef, useState } from 'react'
import { FLOORS, FLOOR_NAMES } from '../data/office'
import { CATEGORIES, type Category } from '../data/tickets'
import { roomLabel } from '../insights'
import { Scene } from '../scene/Scene'
import { useStore } from '../store'
import { PREVIEW } from '../preview'
import { CheckIcon, PinIcon } from '../ui/icons'
import { CategoryIcon } from '../ui/Queue'
import { PortalRoomNote } from './PortalRoomNote'
import { LOCAL_PREVIEW, checkRoom, joinRequest, openRequest, shouldShow, submitSpot, type RoomCheck } from './api'

type Check = { state: 'idle' } | { state: 'checking' } | ({ state: 'done' } & RoomCheck) | { state: 'error'; why: string }
type Join = { state: 'idle' } | { state: 'joining' } | { state: 'joined'; key: string; already?: 'reporter' | 'participant' } | { state: 'error'; why: string }

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

function Floors() {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  // a one-floor office needs no floor tabs
  if (FLOORS.length < 2) return null
  return (
    <div className="seg portal-floors" role="tablist" aria-label="Floor" data-testid="om-portal-floors">
      {FLOORS.map((f) => (
        <button key={f} role="tab" aria-selected={view === f} className={view === f ? 'on' : ''} onClick={() => setView(f)}>
          {FLOOR_NAMES[f]}
        </button>
      ))}
    </div>
  )
}

/** The map only goes on a Facilities help center (see portalSetup in src/portal.js); elsewhere the panel stays empty. */
export function PortalPanel() {
  const [show, setShow] = useState<boolean | null>(null)
  useEffect(() => {
    shouldShow()
      .then(setShow)
      .catch((e) => {
        console.error('[office-map] could not tell whether this help center gets the map:', e)
        setShow(false)
      })
  }, [])
  if (!show) return <div className="portal-hidden" data-testid="portal-panel" data-show={show === null ? 'loading' : 'no'} />
  return <MapPanel />
}

function MapPanel() {
  const draft = useStore((s) => s.draft)
  const [category, setCategory] = useState<Category | null>(null)
  const [check, setCheck] = useState<Check>({ state: 'idle' })
  const [join, setJoin] = useState<Join>({ state: 'idle' })
  const [different, setDifferent] = useState(false)
  const asked = useRef(0)

  // the map takes clicks as "here": report mode, Level 1 first
  useEffect(() => {
    useStore.setState({ mode: 'report', view: 1, draft: null, source: 'jira', tickets: [] })
  }, [])

  const spot = draft ? { roomId: draft.roomId, x: draft.x, z: draft.z } : null
  const spotKey = spot ? `${spot.roomId}:${spot.x}:${spot.z}` : ''

  // the form saves whatever was handed over last, so hand it over on every change
  useEffect(() => {
    submitSpot(spot, category).catch((e) => console.error('[office-map] view.submit failed:', e))
  }, [spotKey, category])

  // same room and kind: ask once; a new room or kind asks again
  const room = draft?.roomId ?? null
  useEffect(() => {
    setDifferent(false)
    setJoin({ state: 'idle' })
    if (!room || !category) return setCheck({ state: 'idle' })
    const n = ++asked.current
    setCheck({ state: 'checking' })
    checkRoom(room, category)
      .then((r) => n === asked.current && setCheck({ state: 'done', ...r }))
      .catch((e) => {
        console.error('[office-map] the open-request check failed:', e)
        if (n === asked.current) setCheck({ state: 'error', why: message(e) })
      })
  }, [room, category])

  const dup = check.state === 'done' ? check.duplicate : null
  const nearbyOnly = check.state === 'done' && !check.duplicate && check.nearby

  const addMe = async () => {
    if (!dup || !room || !category) return
    setJoin({ state: 'joining' })
    try {
      const r = await joinRequest(room, category, dup.key)
      // success only when Jira lists them now, or they were already on it
      if (r.ok && (r.added || r.already)) setJoin({ state: 'joined', key: r.key, already: r.already })
      else setJoin({ state: 'error', why: r.ok ? `Jira didn't confirm you were added to ${dup.key}.` : r.why })
    } catch (e) {
      console.error('[office-map] Add me failed:', e)
      setJoin({ state: 'error', why: `You weren't added to ${dup.key}. ${message(e)}` })
    }
  }

  return (
    <div className="portal" data-testid="portal-panel" data-show="yes" data-check={check.state} data-dup={dup?.key ?? ''} data-nearby={nearbyOnly ? 'yes' : 'no'} data-join={join.state}>
      <div className="portal-field">
        <div className="portal-label">Where is it?</div>
        <p className="portal-help">Click the spot on the map. It's saved with your request, so facilities know exactly where to go.</p>
        {/* one frame: the map, what facilities already know about the picked room docked beside it, and under both
            the spot that was picked and the floor tabs */}
        <div className="portal-row">
          <div className="portal-map stage">
            <Scene />
          </div>
          <PortalRoomNote roomId={room} category={category} />
          <div className="portal-foot">
            <div className="portal-where" data-testid="portal-where" data-room={room ?? ''}>
              {draft ? (
                <>
                  <b>
                    <PinIcon size={16} /> {roomLabel(draft.roomId)}
                  </b>
                  <span className="portal-move">Click somewhere else to move the pin.</span>
                  <button type="button" className="portal-clear" onClick={() => useStore.setState({ draft: null })}>
                    Clear
                  </button>
                </>
              ) : (
                <span>No spot yet. You can still send the request without one.</span>
              )}
            </div>
            <Floors />
          </div>
        </div>
      </div>

      <div className="portal-field portal-kind">
        <div className="portal-label" id="portal-kind-label">
          What kind of problem?
        </div>
        <div className="chips" role="radiogroup" aria-labelledby="portal-kind-label" data-testid="om-portal-kinds">
          {(Object.keys(CATEGORIES) as Category[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={category === c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>
              <CategoryIcon category={c} />
              {CATEGORIES[c].label}
            </button>
          ))}
        </div>
      </div>

      {check.state === 'checking' && <p className="portal-quiet">Checking for open requests in this room…</p>}
      {check.state === 'error' && <p className="portal-quiet">Couldn't check for open requests here. You can still send yours.</p>}

      {nearbyOnly && (
        <p className="portal-nearby" data-testid="portal-nearby">
          An open request about this in this room may already cover it. If it's something new, send yours anyway.
        </p>
      )}

      {dup && !different && join.state !== 'joined' && (
        <div className="dup" data-testid="portal-dup">
          <div className="dup-h">
            {category && <CategoryIcon category={category} />}
            <span>An open request here may be the same problem</span>
          </div>
          {/* the request itself, drawn as the row it is in the help center: key, what, JSM's status name, where */}
          <div className="dup-t">
            <b>{dup.key}</b>
            {/* a made-up request says so in a tag, the way the queue does */}
            {dup.summary.startsWith('Sample: ') && <span className="sample-tag">Sample</span>}
            <span className="dup-sum">{dup.summary.startsWith('Sample: ') ? dup.summary.slice(8) : dup.summary}</span>
            <div className="dup-meta">
              <span className="dup-status">{dup.status}</span>
              <span className="dup-room">
                <PinIcon size={12} /> {roomLabel(dup.roomId)}
              </span>
            </div>
          </div>
          {dup.you === 'reporter' ? (
            <div className="dup-why">You raised {dup.key} and it's still open. Facilities already have it.</div>
          ) : dup.you === 'participant' ? (
            <div className="dup-why">You're already a request participant on {dup.key}, so you get its updates.</div>
          ) : dup.canJoin ? (
            <div className="dup-why">If it's the same, add yourself as a request participant instead: you'll get its updates, and facilities see one request with more people on it.</div>
          ) : (
            <div className="dup-why">Log in to the help center to be added to {dup.key}.</div>
          )}
          {join.state === 'error' && <div className="dup-err">{join.why}</div>}
          <div className="actions">
            {dup.canJoin && !dup.you && (
              <button type="button" className="primary" disabled={join.state === 'joining'} onClick={addMe} data-testid="om-portal-addme">
                {join.state === 'joining' ? 'Adding you…' : `Add me to ${dup.key}`}
              </button>
            )}
            <button type="button" className="ghost" onClick={() => setDifferent(true)}>
              It's a different problem
            </button>
          </div>
        </div>
      )}

      {join.state === 'joined' && (
        <div className="dup joined" data-testid="portal-joined">
          <div className="dup-h">
            <CheckIcon size={16} />
            {PREVIEW
              ? `In the real app you're now a request participant on ${join.key}`
              : join.already === 'reporter'
                ? `You raised ${join.key}`
                : join.already === 'participant'
                  ? `You were already a request participant on ${join.key}`
                  : `You're now a request participant on ${join.key}`}
          </div>
          <div className="dup-why">
            {PREVIEW
              ? `You'd get its updates, and a button here opens ${join.key} in your help center. This preview has no Jira, so nobody was added.`
              : "You get its updates. You don't need to send this form unless it's a different problem."}
          </div>
          {!PREVIEW && (
            <div className="actions">
              <button type="button" className="secondary" onClick={() => void openRequest(join.key)}>
                Open {join.key}
              </button>
            </div>
          )}
        </div>
      )}
      {/* the public preview says this above the panel (preview/PreviewBar.tsx HelpCenterFrame) */}
      {LOCAL_PREVIEW && !PREVIEW && <span className="portal-tag">Local preview, not a help center</span>}
    </div>
  )
}
