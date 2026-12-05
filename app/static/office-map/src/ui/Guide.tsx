// The Confluence macro: the live office guide. Ported from the prototype's ConfluenceSurface (GuideBody).
// The map is the same scene as the queue page, read-only: clicking a room selects it, nothing moves or saves.
// Requests come from Jira through requestJira (the app must also be installed in Jira on the site);
// Known issues are approved room notes from app storage (src/guide.js).
import { useEffect, useMemo, useState } from 'react'
import { Scene } from '../scene/Scene'
import { useStore, type View } from '../store'
import { BUILDING, FLOORS, FLOOR_NAMES, OFFICE_SOURCE, ROOMS, roomById } from '../data/office'
import { STATUS_LABEL, ageLabel, type Ticket } from '../data/tickets'
import { inForge, spaceApi } from '../forge'
import { AppIcon } from './AppIcon'
import { CategoryIcon } from './Queue'
import { RoomNote } from './Note'
import './guide.css'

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
const places = () =>
  (OFFICE_SOURCE === 'sample' ? SAMPLE_PLACES : ROOMS.filter((r) => r.kind !== 'hall').slice(0, 14).map((r) => r.id))
    .map((id, i) => ({ id, i }))
    .sort((a, b) => roomById(a.id).floor - roomById(b.id).floor || a.i - b.i)
    .map((p) => p.id)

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
  if (FLOORS.length < 2) return null
  return (
    <div className="seg g-floors" role="tablist" aria-label="Floor" data-testid="om-guide-floors">
      {views().map((v) => (
        <button key={String(v.id)} role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : ''} onClick={() => setView(v.id)}>
          {v.label}
        </button>
      ))}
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
  if (!groups.length) return <p className="g-note">No open requests on the map right now.</p>
  return (
    <ul className="g-rows">
      {groups.map(([roomId, ts]) => (
        <li key={roomId} className="g-row">
          <span className="g-row-text">
            <b>{roomById(roomId).name}</b> <span className="g-floor">{FLOOR_NAMES[roomById(roomId).floor]}</span>
            <span className="g-row-sum">
              {ts.slice(0, 2).map((t) => t.summary).join(' · ')}
              {ts.length > 2 && ` · and ${ts.length - 2} more`}
            </span>
          </span>
          <span className="g-row-meta g-count" data-heat={Math.min(ts.length, 3)}>
            <b>{ts.length}</b>
            {ts.length === 1 ? 'open request' : 'open requests'}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** One open request: its kind, where (unless the room is already the heading), what, and JSM's status name. */
function RequestRow({ t, room = true, age = false }: { t: Ticket; room?: boolean; age?: boolean }) {
  return (
    <li className="g-row">
      <CategoryIcon category={t.category} />
      <span className="g-row-text">
        {room && (
          <>
            <b>{roomById(t.roomId!).name}</b> <span className="g-floor">{FLOOR_NAMES[roomById(t.roomId!).floor]}</span>
          </>
        )}
        <span className="g-row-sum">
          {t.sample && <span className="sample-tag">Sample</span>}
          {t.sample && t.summary.startsWith('Sample: ') ? t.summary.slice(8) : t.summary}
        </span>
        {age && (
          <span className="g-row-age">
            {t.key} · raised {ageLabel(t.daysAgo)}
          </span>
        )}
      </span>
      <span className="g-row-meta g-status" data-status={t.status}>
        {t.statusName ?? STATUS_LABEL[t.status]}
      </span>
    </li>
  )
}

export function Guide() {
  const loadRequests = useStore((s) => s.loadRequests)
  const tickets = useStore((s) => s.tickets)
  const source = useStore((s) => s.source)
  const key = useStore((s) => s.projectKey)
  // the chosen space's name ("Workplace") when the guide shows that space; else the key (brief 33)
  const [spaceName, setSpaceName] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    spaceApi.get().then((sp) => live && setSpaceName(sp && sp.projectKey === key && sp.projectName ? sp.projectName : null)).catch(() => {})
    return () => { live = false }
  }, [key])
  const jiraError = useStore((s) => s.jiraError)
  const selectRoom = useStore((s) => s.selectRoom)
  const selectedRoom = useStore((s) => s.selectedRoom)
  const view = useStore((s) => s.view)
  const notes = useNotes()
  useEffect(() => void loadRequests(false), [loadRequests])

  const open = useMemo(() => tickets.filter((t) => t.status !== 'done' && t.roomId).sort((a, b) => a.daysAgo - b.daysAgo), [tickets])
  const samples = tickets.filter((t) => t.sample).length
  const shownNotes = selectedRoom && notes ? notes.filter((n) => n.roomId === selectedRoom) : notes
  const shownOpen = selectedRoom ? open.filter((t) => t.roomId === selectedRoom) : open
  // the picked room's own numbers, from the requests and notes already on the page
  const shownDone = selectedRoom ? tickets.filter((t) => t.status === 'done' && t.roomId === selectedRoom).sort((a, b) => a.daysAgo - b.daysAgo) : []
  const openIn = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of open) m.set(t.roomId!, (m.get(t.roomId!) ?? 0) + 1)
    return m
  }, [open])
  const where =
    source === 'loading' ? 'Loading requests from Jira…' : source === 'jira' ? `${spaceName ?? key} requests from Jira${samples ? ` · ${samples} sample` : ''}` : 'Sample data'

  return (
    <div className="guide" data-testid="office-guide" data-view={String(view)}>
      <p className="g-lede">Where things are at {BUILDING}, what's broken today, and what facilities already know. The map is live: it's the one facilities work from in Jira.</p>
      {/* two columns that each run their own length: the map, today's list and the newcomer's lines on the left; on the
          right, Known issues as the map's side panel with the directory under it, so nothing sits beside an empty gap */}
      <div className="g-body">
        <div className="g-main">
          <figure className="g-map">
            <main className="stage g-stage" data-testid="om-guide-stage">
              <Scene />
              <FloorBar />
            </main>
            <figcaption className="g-caption">
              <AppIcon size={14} />
              <b>Office Map</b>
              <span data-testid="data-source" data-source={source}>
                {where} · click a room
              </span>
            </figcaption>
          </figure>
          {jiraError && (
            <p className="g-error" role="alert">
              {jiraError} The guide reads requests from Jira, so Office Map has to be installed in Jira on this site too.
            </p>
          )}
          <section className="g-sec g-now">
            <h3>Not working right now</h3>
            <ul className="g-rows">
              {open.slice(0, 4).map((t) => (
                <RequestRow key={t.key} t={t} />
              ))}
              {source !== 'loading' && open.length === 0 && <li className="g-note">Nothing open on the map.</li>}
            </ul>
            <p className="g-note g-foot">
              {open.length > 4 ? `And ${open.length - 4} more in the ${key ?? 'facilities'} queue. ` : ''}Pulled from the {key ?? 'facilities'} service project when the page loads.
            </p>
          </section>
          <section className="g-sec g-new">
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
        <div className="g-rail">
          <section className="g-sec g-known" data-testid="known-issues" data-picked={selectedRoom ? '' : undefined}>
            <div className="g-head">
              <h3>Known issues{selectedRoom ? ` · ${roomById(selectedRoom).name}` : ''}</h3>
              {selectedRoom && (
                <button className="g-link" onClick={() => selectRoom(null)}>
                  Show every room
                </button>
              )}
            </div>
            {/* the picked room's own numbers, counted from the requests and notes already on the page */}
            {selectedRoom && (
              <dl className="g-stats" data-testid="om-guide-room-stats">
                <div>
                  <dt>Floor</dt>
                  <dd>{FLOOR_NAMES[roomById(selectedRoom).floor]}</dd>
                </div>
                <div data-heat={shownOpen.length ? Math.min(shownOpen.length, 3) : undefined}>
                  <dt>Open</dt>
                  <dd>{source === 'loading' ? '…' : shownOpen.length}</dd>
                </div>
                <div>
                  <dt>Resolved</dt>
                  <dd>{source === 'loading' ? '…' : shownDone.length}</dd>
                </div>
                <div>
                  <dt>Room notes</dt>
                  <dd>{notes === null ? '…' : (shownNotes?.length ?? 0)}</dd>
                </div>
              </dl>
            )}
            {notes === null ? (
              <p className="g-note">Loading room notes…</p>
            ) : shownNotes && shownNotes.length > 0 ? (
              <>
                <p className="g-note">What facilities learned from past fixes, approved by the team.</p>
                <div className="g-notes">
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
            ) : selectedRoom ? (
              <p className="g-note">
                No room note yet
                {shownOpen.length > 1 ? `. ${shownOpen.length} open requests here may be one problem, worth checking.` : shownOpen.length === 1 ? '. 1 open request here.' : '.'}
              </p>
            ) : (
              <>
                <p className="g-note">No room notes yet. Open requests by room; several in one room may be one problem, worth checking.</p>
                <OpenByRoom open={shownOpen} />
              </>
            )}
            {/* a picked room: its open requests, then the ones resolved here before, each with JSM's status name */}
            {selectedRoom && notes !== null && (
              <>
                <h4 className="g-sub">Open here</h4>
                {shownOpen.length > 0 ? (
                  <ul className="g-rows">
                    {shownOpen.slice(0, 6).map((t) => (
                      <RequestRow key={t.key} t={t} room={false} age />
                    ))}
                  </ul>
                ) : (
                  <p className="g-note">No open requests in this room right now.</p>
                )}
                {shownDone.length > 0 && (
                  <>
                    <h4 className="g-sub">Resolved here before</h4>
                    <ul className="g-rows g-past">
                      {shownDone.slice(0, 3).map((t) => (
                        <RequestRow key={t.key} t={t} room={false} age />
                      ))}
                    </ul>
                    {shownDone.length > 3 && <p className="g-note g-foot">And {shownDone.length - 3} more resolved in this room.</p>}
                  </>
                )}
              </>
            )}
          </section>
          <section className="g-sec g-where">
            <h3>Where things are</h3>
            <ul className="g-places">
              {places().map((id) => (
                <li key={id}>
                  <button className="g-link" aria-current={selectedRoom === id ? 'true' : undefined} onClick={() => selectRoom(id)}>
                    {roomById(id).name}
                  </button>{' '}
                  {/* the badge the room wears on the map, when it has open requests */}
                  {openIn.get(id) ? (
                    <span className="g-count g-here" data-heat={Math.min(openIn.get(id)!, 3)} title={`${openIn.get(id)} open ${openIn.get(id) === 1 ? 'request' : 'requests'}`}>
                      <b>{openIn.get(id)}</b>
                    </span>
                  ) : null}
                  <span className="g-floor">{FLOOR_NAMES[roomById(id).floor]}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
