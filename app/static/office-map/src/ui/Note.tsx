// Room memory has one look everywhere: a "Room note" card with a green mark. In the room panel, on a new report, in Rovo
// and in Confluence, what facilities learned about a room is always this card: the fix first, the evidence in small print,
// then where it came from.
import type { ReactNode } from 'react'

export function NoteIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden className="note-icon">
      <rect x="1" y="1" width="14" height="14" rx="3.5" fill="#1f845a" />
      <path d="M4.6 5.6h6.8M4.6 8h6.8M4.6 10.4h3.8" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

/** a drafted note leads with the fix, then says how often the problem came back; the second part reads as small print */
export function splitNote(text: string): { lead: string; rest: string; history: string } {
  const i = text.indexOf(' Repeat problem: ')
  const body = i < 0 ? text : text.slice(0, i)
  const history = i < 0 ? '' : text.slice(i + 1)
  // the first sentence is the headline of the note: the one thing the next person needs
  const m = body.match(/^(.+?[.!?])\s+(.+)$/s)
  return m ? { lead: m[1], rest: m[2], history } : { lead: body, rest: '', history }
}

export const joinNote = (lead: string, rest: string, history: string) => [lead.trim(), rest.trim(), history.trim()].filter(Boolean).join(' ')

export function RoomNote({
  title = 'Room note',
  text,
  meta,
  small = false,
  brief = false,
  children,
}: {
  /** an older note in a list: the lead and where it came from, nothing else */
  brief?: boolean
  title?: ReactNode
  text?: string
  meta?: ReactNode
  small?: boolean
  children?: ReactNode
}) {
  const parts = text ? splitNote(text) : null
  return (
    <div className={`rnote ${small ? 'small' : ''}`}>
      <div className="rnote-h">
        <NoteIcon size={small ? 14 : 16} />
        <span>{title}</span>
      </div>
      <div className="rnote-b">
        {parts && <p className="rnote-lead">{parts.lead}</p>}
        {parts?.rest && !brief && <p className="rnote-rest">{parts.rest}</p>}
        {parts?.history && !brief && <p className="rnote-ev">{parts.history}</p>}
        {children}
        {meta && <div className="rnote-m">{meta}</div>}
      </div>
    </div>
  )
}
