// Lane 45: on a request the agent pinned, the request's card in the room panel shows the agent's internal
// note the way Jira shows one: who wrote it, "Internal note", the words. It types in the first time it's
// opened on this page, then just sits there.
import { useEffect, useState } from 'react'
import type { Ticket } from '../data/tickets'
import { SparkleIcon } from '../ui/icons'
import { useAgentLive } from './live'

const typed = new Set<string>()
const TICK_MS = 20
const MAX_MS = 1400

function useTypeOnce(id: string, text: string | null | undefined): string {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const first = !!text && !typed.has(id) && !reduce
  const [n, setN] = useState(first ? 0 : Infinity)
  useEffect(() => {
    if (!text) return
    if (!first) return void setN(Infinity)
    typed.add(id)
    // about 50 characters a second, faster for a long note so it's never more than MAX_MS
    const per = Math.max(1, Math.ceil((text.length * TICK_MS) / MAX_MS))
    let i = 0
    const timer = setInterval(() => {
      i += per
      setN(i)
      if (i >= text.length) clearInterval(timer)
    }, TICK_MS)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, text])
  return text ? text.slice(0, n) : ''
}

export function AgentNote({ t }: { t: Ticket }) {
  const placed = useAgentLive((s) => s.placed[t.key])
  const note = useAgentLive((s) => s.notes[t.key])
  const readNote = useAgentLive((s) => s.readNote)
  useEffect(() => {
    if (placed) readNote(t.key)
  }, [placed, readNote, t.key])
  const shown = useTypeOnce(t.key, note)
  if (!placed) return null
  const typing = !!note && shown.length < note.length
  return (
    <div className="ag-notecard" data-testid="om-agent-note" data-typing={typing ? 'yes' : 'no'} onClick={(e) => e.stopPropagation()}>
      <div className="ag-notecard-h">
        <span className="ag-mark">
          <SparkleIcon size={14} />
        </span>
        <b>Office Map agent</b>
        <span className="ag-lozenge">Internal note</span>
      </div>
      {note ? (
        <p aria-label={note}>
          <span aria-hidden>{shown}</span>
          {typing && <span className="ag-caret" aria-hidden />}
        </p>
      ) : (
        <p className="ag-notecard-quiet">Placed on the map from the request's words. No repeat problem here, so no note.</p>
      )}
      {placed.reason && <small>{placed.reason}</small>}
    </div>
  )
}
