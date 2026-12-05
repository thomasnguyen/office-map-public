// Room memory on the queue page, ported from the prototype (office-map-poc/src/ui/Panels.tsx RoomPanel,
// src/ui/Resolve.tsx): the room panel shows the room's notes and its requests, with Resolve on the chosen
// one; resolving drafts a note from the fix and the room's history; the person edits it, then saves it as
// a draft or approves it. Only approved notes reach reporters (help center), Confluence and Rovo.
import { useEffect, useState, type CSSProperties } from 'react'
import { FLOOR_NAMES, roomById } from '../data/office'
import { draftRoomNote, isApproved } from '../data/notes'
import { CATEGORIES, STATUS_LABEL, ageLabel, type Ticket } from '../data/tickets'
import { WINDOW_DAYS } from '../insights'
import { PREVIEW } from '../preview'
import { noteFor, useStore } from '../store'
import { CloseIcon, PeopleIcon } from './icons'
import { NoteIcon, RoomNote, joinNote, splitNote } from './Note'
import { CategoryIcon } from './Queue'
import { AgentNote } from '../agent/AgentNote'

const people = (n: number) => (n === 1 ? '1 participant' : `${n} participants`)
const when = (d: number) => (d === 0 ? 'today' : ageLabel(d))

export function RoomPanel() {
  const roomId = useStore((s) => s.selectedRoom)
  const tickets = useStore((s) => s.tickets)
  const selected = useStore((s) => s.selectedTicket)
  const selectTicket = useStore((s) => s.selectTicket)
  const selectRoom = useStore((s) => s.selectRoom)
  const mode = useStore((s) => s.mode)
  const notes = useStore((s) => s.notes)
  const notesError = useStore((s) => s.notesError)
  const resolving = useStore((s) => s.resolving)
  const startResolve = useStore((s) => s.startResolve)
  const approveNote = useStore((s) => s.approveNote)
  const deleteNote = useStore((s) => s.deleteNote)
  if (!roomId || mode !== 'browse' || resolving) return null
  const roomNotes = notes.filter((n) => n.status === 'active' && n.roomId === roomId)
  const room = roomById(roomId)
  const here = tickets.filter((t) => t.roomId === roomId)
  const live = here.filter((t) => t.status !== 'done')
  const past = here.filter((t) => t.status === 'done' && t.daysAgo <= WINDOW_DAYS)
  return (
    <aside className="room-panel" key={roomId} data-testid="room-panel" data-room={roomId}>
      <button className="close" onClick={() => selectRoom(null)} aria-label="Close">
        <CloseIcon size={16} />
      </button>
      <h2>{room.name}</h2>
      <div className="sub">
        {FLOOR_NAMES[room.floor]} · <b>{live.length}</b> open · <b>{past.length}</b> resolved in {WINDOW_DAYS} days
      </div>
      {notesError && (
        <p className="queue-error" role="alert">
          {notesError}
        </p>
      )}
      {roomNotes.length > 0 && (
        <div className="memory">
          {roomNotes.map((n) => {
            const ok = isApproved(n)
            return (
              <div key={n.id} data-testid="room-note" data-note={n.id} data-approved={ok ? 'yes' : 'no'}>
                <RoomNote
                  title={ok ? `Room note · ${CATEGORIES[n.category].label}` : `Draft room note · ${CATEGORIES[n.category].label}`}
                  text={n.text}
                  meta={ok ? `From ${n.fromKey ?? 'a past fix'} · approved by ${n.approvedBy} · ${when(n.daysAgo)}` : `From ${n.fromKey ?? 'a past fix'} · drafted by ${n.approvedBy} · not shown to reporters yet`}
                >
                  <div className="memory-b">
                    {!ok && (
                      <button className="link" onClick={() => void approveNote(n.id)}>
                        Approve
                      </button>
                    )}
                    <button className="link quiet" onClick={() => void deleteNote(n.id)}>
                      Delete
                    </button>
                  </div>
                </RoomNote>
              </div>
            )
          })}
        </div>
      )}
      {live.length === 0 && <p className="calm">Nothing open here.</p>}
      {[...live, ...past].map((t, i) => (
        <Card key={t.key} t={t} i={i} sel={selected === t.key} onPick={() => selectTicket(t.key)} onResolve={() => startResolve(t.key)} />
      ))}
    </aside>
  )
}

function Card({ t, i, sel, onPick, onResolve }: { t: Ticket; i: number; sel: boolean; onPick: () => void; onResolve: () => void }) {
  const notes = useStore((s) => s.notes)
  // a request in a room with a note on the same kind of problem: the note is the card at the top of this panel
  const known = t.status !== 'done' ? noteFor(notes, t.roomId, t.category) : undefined
  return (
    <div role="button" tabIndex={0} data-key={t.key} className={`card ${sel ? 'sel' : ''} ${t.status === 'done' ? 'is-done' : ''}`} style={{ '--i': Math.min(i, 8) } as CSSProperties} onClick={onPick}>
      <div className="row1">
        <CategoryIcon category={t.category} />
      </div>
      <div className="summary">
        {/* the Sample tag below stands in for the "Sample:" prefix, as in the request list */}
        {t.sample && t.summary.startsWith('Sample: ') ? (
          <>
            <span className="vh">Sample: </span>
            {t.summary.slice(8)}
          </>
        ) : (
          t.summary
        )}
      </div>
      <div className="row-side">
        <span className="age">{ageLabel(t.daysAgo)}</span>
      </div>
      {/* the same row as the request list; in a room's own panel the reporter stands where the room would */}
      <div className="meta">
        <span className="key">{t.key}</span>
        {t.sample && (
          <span className="sample-tag" title="Made up by &quot;Load sample office&quot;">
            Sample
          </span>
        )}
        <span className="who">{t.reporter}</span>
        {t.participants > 0 && (
          <span className="plus" title={people(t.participants)}>
            <PeopleIcon size={14} />
            {t.participants}
            <span className="vh"> {t.participants === 1 ? 'participant' : 'participants'}</span>
          </span>
        )}
      </div>
      <div className="row-end">
        <span className={`pill pill-${t.status}`}>{t.statusName ?? STATUS_LABEL[t.status]}</span>
      </div>
      {/* lane 45: what the agent wrote when it placed this request */}
      {sel && <AgentNote t={t} />}
      {known && sel && (
        <div className="card-known">
          <NoteIcon size={14} /> This room has a note on {CATEGORIES[t.category].noun} problems
        </div>
      )}
      {sel && t.status !== 'done' && (
        <span
          role="button"
          tabIndex={0}
          className="resolve-btn"
          onClick={(e) => {
            e.stopPropagation()
            onResolve()
          }}
        >
          Resolve
        </span>
      )}
    </div>
  )
}

export function ResolveDialog() {
  const resolving = useStore((s) => s.resolving)
  const tickets = useStore((s) => s.tickets)
  const notes = useStore((s) => s.notes)
  const submitResolution = useStore((s) => s.submitResolution)
  const saveNote = useStore((s) => s.saveNote)
  const skipNote = useStore((s) => s.skipNote)
  const [text, setText] = useState('')
  const [lead, setLead] = useState('')
  const [rest, setRest] = useState('')

  useEffect(() => {
    if (resolving?.step === 'resolve') setText(resolving.resolution)
    if (resolving?.step !== 'note') return
    const full = splitNote(resolving.draft)
    setLead(full.lead)
    setRest(full.rest)
  }, [resolving?.key, resolving?.step])

  if (!resolving) return null
  const t = tickets.find((x) => x.key === resolving.key)
  if (!t?.roomId) return null
  const room = roomById(t.roomId)
  const existing = noteFor(notes, t.roomId, t.category)
  const busy = !!resolving.busy

  if (resolving.step === 'resolve')
    return (
      <div className="dialog resolve" data-testid="resolve-dialog" data-step="resolve">
        <h3>Resolve {t.key}</h3>
        <p className="hint">
          "{t.summary}" · {FLOOR_NAMES[room.floor]} {room.name}
        </p>
        <label className="field">
          What fixed it?
          <textarea rows={3} value={text} placeholder="What you did, and anything the next person should know" onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="hint small">
          {PREVIEW
            ? 'In the real app this goes on the Jira request as a comment, and the request moves to Resolved through its workflow. Here it changes the sample in this tab only.'
            : 'This goes on the request as a comment, and the request moves to Resolved through its workflow.'}
        </p>
        {resolving.error && (
          <p className="queue-error" role="alert">
            {resolving.error}
          </p>
        )}
        <div className="actions">
          <button className="ghost" onClick={skipNote} disabled={busy}>
            Cancel
          </button>
          <button className="primary" disabled={busy} onClick={() => void submitResolution(text, draftRoomNote(t, tickets, text))}>
            {busy ? 'Resolving…' : 'Resolve'}
          </button>
        </div>
      </div>
    )

  const evidence = splitNote(resolving.draft).history
  const final = joinNote(lead, rest, evidence)
  return (
    <div className="dialog resolve remember" data-testid="resolve-dialog" data-step="note">
      <h3>Save a room note for {room.name}?</h3>
      <p className="hint">
        <span className="pill pill-done inline">{t.statusName ?? 'Resolved'}</span> {t.key}. Once approved, anyone who reports {t.category === 'hvac' ? 'temperature problems' : 'this kind of problem'} here
        sees this note first.
      </p>
      <div className="rnote editing">
        <div className="rnote-h">
          <NoteIcon size={16} />
          <span>
            Room note · {FLOOR_NAMES[room.floor]} {room.name}
          </span>
        </div>
        <div className="rnote-b">
          <textarea className="note-lead" rows={2} value={lead} onChange={(e) => setLead(e.target.value)} aria-label="Room note" placeholder="What the next person needs to know" />
          <textarea className="note-rest" rows={2} value={rest} onChange={(e) => setRest(e.target.value)} aria-label="Detail" placeholder="Any detail (optional)" />
          {evidence && <p className="rnote-ev">{evidence}</p>}
        </div>
      </div>
      <p className="hint small">Drafted from your fix and the room's history. Edit it before you save.</p>
      {existing && <p className="hint small">Newer than the current note for {room.name}: "{existing.text.slice(0, 70)}…"</p>}
      {resolving.error && (
        <p className="queue-error" role="alert">
          {resolving.error}
        </p>
      )}
      <div className="actions">
        <button className="ghost" onClick={skipNote} disabled={busy}>
          Skip
        </button>
        <button className="secondary" onClick={() => void saveNote(final, false)} disabled={busy || !final.trim()}>
          Save draft
        </button>
        <button className="primary" onClick={() => void saveNote(final, true)} disabled={busy || !final.trim()}>
          {busy ? 'Saving…' : 'Approve and save'}
        </button>
      </div>
    </div>
  )
}
