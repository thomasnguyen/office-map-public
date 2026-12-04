// The Confluence macro: the live office guide. Ported from the prototype's ConfluenceSurface (GuideBody).
// The map is the same scene as the queue page, read-only: clicking a room selects it, nothing moves or saves.
// Requests come from Jira through requestJira (the app must also be installed in Jira on the site);
// Known issues are approved room notes from app storage (src/guide.js).
import { useEffect, useMemo, useState } from 'react'
import { Scene } from '../scene/Scene'
import { useStore, type View } from '../store'
import { BUILDING, FLOORS, FLOOR_NAMES, OFFICE_SOURCE, ROOMS, roomById } from '../data/office'
import { STATUS_LABEL, type Ticket } from '../data/tickets'
import { inForge } from '../forge'
import { AppIcon } from './AppIcon'
import { CategoryIcon } from './Queue'
import { RoomNote } from './Note'

/** the shape brief 07 stores under `notes:<roomId>`; only approved ones reach the page */
export interface StoredNote {
  id: string | null
  roomId: string
  text: string
  author: string | null
  fromKey: string | null
  createdAt: string | null
}

const SAMPLE_PLACES = ['l1-kitchen', 'l1-reception', 'l1-bath', 'l2-bath', 'l2-lounge', 'l2-library', 'l2-wellness', 'l1-harbour', 'l1-summit', 'l2-board']

/** the rooms people look for: a hand-picked list on the sample office, every room but halls and stairs on a company's own */
const places = () => (OFFICE_SOURCE === 'sample' ? SAMPLE_PLACES : ROOMS.filter((r) => r.kind !== 'hall').slice(0, 14).map((r) => r.id))

/** the plan's floors by name, and both together when there are two */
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
  return (
    <div className="floorbar compact guide-floorbar">
      <div className="seg" role="tablist" hidden={FLOORS.length < 2}>
        {views().map((v) => (
          <button key={String(v.id)} role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : ''} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function useNotes(): StoredNote[] | null {
  const [notes, setNotes] = useState<StoredNote[] | null>(null)
  useEffect(() => {
    if (!inForge()) return setNotes([])
    import('@forge/bridge')
      .then((b) => b.invoke('guideNotes'))
      .then((r) => setNotes(((r as { notes?: StoredNote[] })?.notes ?? []).filter((n) => ROOMS.some((room) => room.id === n.roomId))))
      .catch((e) => {
        console.error('[office-map] could not read room notes:', e)
        setNotes([])
      })
  }, [])
  return notes
}

const place = (roomId: string) => `${roomById(roomId).name} · ${FLOOR_NAMES[roomById(roomId).floor]}`
const day = (iso: string | null) => (iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null)

/** No notes yet: open requests grouped by room, hedged. Never a cause. */
function OpenByRoom({ open }: { open: Ticket[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, Ticket[]>()
    for (const t of open) m.set(t.roomId!, [...(m.get(t.roomId!) ?? []), t])
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 5)
  }, [open])
  if (!groups.length) return <p className="muted small">No open requests on the map right now.</p>
  return (
    <ul className="plain guide-groups">
      {groups.map(([roomId, ts]) => (
        <li key={roomId}>
          <b>{place(roomId)}</b> <span className="guide-count">{ts.length === 1 ? '1 open request' : `${ts.length} open requests`}</span>
          <div className="muted small-text">
            {ts.slice(0, 2).map((t) => t.summary).join(' · ')}
            {ts.length > 2 && ` · and ${ts.length - 2} more`}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Guide() {
  const loadRequests = useStore((s) => s.loadRequests)
  const tickets = useStore((s) => s.tickets)
  const source = useStore((s) => s.source)
  const key = useStore((s) => s.projectKey)
  const jiraError = useStore((s) => s.jiraError)
  const selectRoom = useStore((s) => s.selectRoom)
  const selectedRoom = useStore((s) => s.selectedRoom)
  const notes = useNotes()
  useEffect(() => void loadRequests(false), [loadRequests])

  const open = useMemo(() => tickets.filter((t) => t.status !== 'done' && t.roomId).sort((a, b) => a.daysAgo - b.daysAgo), [tickets])
  const samples = tickets.filter((t) => t.sample).length
  const shownNotes = selectedRoom && notes ? notes.filter((n) => n.roomId === selectedRoom) : notes
  const shownOpen = selectedRoom ? open.filter((t) => t.roomId === selectedRoom) : open
  const where =
    source === 'loading' ? 'Loading requests from Jira…' : source === 'jira' ? `${key} requests from Jira${samples ? ` · ${samples} sample` : ''}` : 'Sample data'

  return (
    <div className="guide" data-testid="office-guide">
      <p className="lede">Where things are at {BUILDING}, what's broken today, and what facilities already know. The map is live: it's the one facilities work from in Jira.</p>
      <div className="guide-top">
        <div className="macro">
          <div className="macro-bar">
            <span className="macro-brand">
              <AppIcon size={18} /> Office Map
            </span>
            <span className="muted" data-testid="data-source" data-source={source}>
              {where} · click a room
            </span>
          </div>
          <main className="stage macro-stage">
            <Scene />
            <div className="map-foot guide-foot">
              <FloorBar />
            </div>
          </main>
        </div>
        <section className="known-issues" data-testid="known-issues">
          <h3>Known issues{selectedRoom ? ` · ${roomById(selectedRoom).name}` : ''}</h3>
          {selectedRoom && (
            <button className="link small-text" onClick={() => selectRoom(null)}>
              Show every room
            </button>
          )}
          {notes === null ? (
            <p className="muted small-text">Loading room notes…</p>
          ) : shownNotes && shownNotes.length > 0 ? (
            <>
              <p className="muted small-text">What facilities learned from past fixes, approved by the team.</p>
              <div className="notes-col">
                {shownNotes.slice(0, 6).map((n, i) => (
                  <RoomNote
                    key={n.id ?? `${n.roomId}-${i}`}
                    small={i > 0}
                    brief={i > 0}
                    title={place(n.roomId)}
                    text={n.text}
                    meta={[n.fromKey ? `from ${n.fromKey}` : 'from a past fix', n.author ? `by ${n.author}` : null, day(n.createdAt)].filter(Boolean).join(' · ')}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="muted small-text">No room notes yet. Open requests by room; several in one room may be one problem, worth checking.</p>
              <OpenByRoom open={shownOpen} />
            </>
          )}
        </section>
      </div>
      {jiraError && (
        <p className="guide-error" role="alert">
          {jiraError} The guide reads requests from Jira, so Office Map has to be installed in Jira on this site too.
        </p>
      )}
      <div className="cols">
        <section>
          <h3>Not working right now</h3>
          <ul className="plain">
            {open.slice(0, 4).map((t) => (
              <li key={t.key} className="guide-row">
                <CategoryIcon category={t.category} />
                <span className="guide-row-text">
                  <b>{roomById(t.roomId!).name}</b> <span className="muted">{FLOOR_NAMES[roomById(t.roomId!).floor]}</span>
                  <span className="guide-row-sum">
                    {t.sample && <span className="sample-tag">Sample</span>}
                    {t.sample && t.summary.startsWith('Sample: ') ? t.summary.slice(8) : t.summary}
                  </span>
                </span>
                <span className="muted guide-row-status">{t.statusName ?? STATUS_LABEL[t.status]}</span>
              </li>
            ))}
            {source !== 'loading' && open.length === 0 && <li className="muted">Nothing open on the map.</li>}
          </ul>
          <p className="muted small-text">
            {open.length > 4 ? `And ${open.length - 4} more in the ${key ?? 'FAC'} queue. ` : ''}Pulled from the {key ?? 'FAC'} service project when the page loads.
          </p>
        </section>
        <section>
          <h3>Where things are</h3>
          <ul className="plain links">
            {places().map((id) => (
              <li key={id}>
                <button className="link" onClick={() => selectRoom(id)}>
                  {roomById(id).name}
                </button>{' '}
                <span className="muted">{FLOOR_NAMES[roomById(id).floor]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="newhere">
        <h3>New here?</h3>
        {/* the walk-through is about the sample office; a company's own office gets the part that's true anywhere */}
        <p>
          {OFFICE_SOURCE === 'sample'
            ? 'The stairs are next to reception on both floors. Bathrooms are in the same spot on each level. Quiet work goes in the Quiet library on Level 2; calls go in the phone booths on Level 1. '
            : ''}
          Something broken? Raise it with facilities in the help center.
        </p>
      </section>
    </div>
  )
}
