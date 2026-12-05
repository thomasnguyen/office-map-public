// The Office Map agent's chat panel on the queue page: the Rovo agent's actions for sites without Rovo
// (and alongside it where Rovo exists, with "Open in Rovo"). Reads run straight away; anything that changes
// something shows a confirm card first, like Rovo does.
import { useEffect, useRef, useState } from 'react'
import { askAgent, openInRovo, rovoAvailable, runAction, useChatAsk, type Card, type Reply } from '../agent/chat'
import { PREVIEW } from '../preview'
import { useStore } from '../store'
import { computeInsights, roomLabel } from '../insights'
import { tourStops } from '../agent/rules'
import { CloseIcon, SendIcon, SparkleIcon } from './icons'
import '../agent/agent.css'

const STARTERS = ['What keeps breaking in the office?', "What's going on upstairs?", 'The aircon in Harbour is freezing', 'What do we know about Harbour?', 'Write a brief for the plumber']

type Msg = { id: number; role: 'user' | 'agent'; reply: Reply; done?: Record<number, string>; stops?: string[] }

let nextId = 1

export function AgentChat() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [rovo, setRovo] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  const selectTicket = useStore((s) => s.selectTicket)
  const activateInsight = useStore((s) => s.activateInsight)
  const loadRequests = useStore((s) => s.loadRequests)
  const playAgentCue = useStore((s) => s.playAgentCue)

  /** lane 45: an answer that names rooms walks the camera through them, in the order it names them */
  const tourOf = (reply: Reply) => {
    const tickets = useStore.getState().tickets
    return tourStops(reply, tickets, computeInsights(tickets))
  }

  useEffect(() => {
    void rovoAvailable().then(setRovo)
  }, [])
  // A new answer opens at its start, with the question that asked for it at the top of the panel; a long answer
  // used to open scrolled to its last line (brief 37). While it's still working, the "Checking Jira…" line shows.
  // Scrolls the panel's own list, never the page around it.
  useEffect(() => {
    const list = body.current
    if (!list) return
    const last = msgs[msgs.length - 1]
    if (busy || !last || last.role === 'user') return void (list.scrollTop = list.scrollHeight)
    const turn = msgs[msgs.length - 2]?.role === 'user' ? msgs[msgs.length - 2] : last
    const top = list.querySelector(`[data-mid="${turn.id}"]`)
    if (top) list.scrollTop += top.getBoundingClientRect().top - list.getBoundingClientRect().top - 12
  }, [msgs, busy])

  const push = (m: Omit<Msg, 'id'>) => setMsgs((list) => [...list, { ...m, id: nextId++ }])

  async function send(q: string) {
    const t = q.trim()
    if (!t || busy) return
    setText('')
    push({ role: 'user', reply: { text: t, actions: [], cards: [] } })
    setBusy(true)
    try {
      const reply = await askAgent(t)
      const stops = tourOf(reply)
      push({ role: 'agent', reply, stops })
      if (stops.length) playAgentCue({ kind: 'tour', stops })
    } catch (e) {
      push({ role: 'agent', reply: { text: `Office Map couldn't answer that: ${e instanceof Error ? e.message : String(e)}`, actions: [], cards: [] } })
    } finally {
      setBusy(false)
    }
  }

  async function confirm(m: Msg, i: number, card: Extract<Card, { type: 'confirm' }>) {
    setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, done: { ...x.done, [i]: 'Working…' } } : x)))
    try {
      const r = await runAction(card.action, card.inputs)
      // the public preview has nothing to write to: the card says so, and the answer says what the real app does
      setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, done: { ...x.done, [i]: PREVIEW ? 'Not in the preview' : 'Done' } } : x)))
      push({ role: 'agent', reply: { text: r.answer, actions: PREVIEW ? [] : [{ key: card.action, verb: card.verb }], cards: [] } })
      if (card.action === 'create-request' || card.action === 'add-participant') void loadRequests()
      // place-on-map answers with the scene's cue (brief 43): the request into the store first, then the landing
      const cue = (r as { cue?: unknown }).cue as { kind?: string; key?: string; roomId?: string; floor?: 1 | 2; repeat?: boolean } | undefined
      if (cue?.kind === 'land' && cue.key && cue.roomId && cue.floor) {
        await loadRequests(false, true)
        playAgentCue({ kind: 'land', key: cue.key, roomId: cue.roomId, floor: cue.floor, repeat: !!cue.repeat })
      }
    } catch (e) {
      setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, done: { ...x.done, [i]: `Failed: ${e instanceof Error ? e.message : String(e)}` } } : x)))
    }
  }

  // the tour's last step (ui/Tour.tsx): open and ask, once; a second click just opens the answer again
  const asked = useChatAsk((s) => s.asked)
  useEffect(() => {
    if (!asked) return
    setOpen(true)
    if (!msgs.some((m) => m.role === 'user' && m.reply.text === asked.text)) void send(asked.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked?.n])

  const cancel = (m: Msg, i: number) => setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, done: { ...x.done, [i]: 'Cancelled' } } : x)))

  if (!open)
    return (
      <button className="ag-launch" data-testid="agent-open" onClick={() => setOpen(true)}>
        <SparkleIcon size={16} /> Ask Office Map
      </button>
    )

  return (
    <section className="ag-panel" data-testid="agent-panel" data-busy={busy ? 'yes' : 'no'} aria-label="Office Map agent">
      <header className="ag-head">
        <span className="ag-mark"><SparkleIcon size={18} /></span>
        <span className="ag-title">
          <b>Office Map agent</b>
          <small>{rovo ? 'Also in Rovo chat' : PREVIEW ? 'In the real app, also a Rovo agent' : 'The same actions as the Rovo agent'}</small>
        </span>
        {rovo && (
          <button className="ghost small" onClick={() => void openInRovo()}>
            Open in Rovo
          </button>
        )}
        <button className="ag-close" aria-label="Close" onClick={() => setOpen(false)}>
          <CloseIcon size={16} />
        </button>
      </header>
      <div className="ag-body" ref={body}>
        {!msgs.length && (
          <div className="ag-empty">
            <p>Ask what keeps breaking, tell me about a problem, or ask about a room.</p>
            {STARTERS.map((s) => (
              <button key={s} className="ag-chip" onClick={() => void send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="ag-user" data-mid={m.id}>{m.reply.text}</div>
          ) : (
            <div key={m.id} className="ag-agent" data-testid="agent-reply" data-mid={m.id}>
              {m.reply.actions.length > 0 && (
                <div className="ag-actions">
                  {m.reply.actions.map((a, i) => (
                    <span key={i} className={`ag-action ${a.verb === 'GET' ? 'read' : 'write'}`} title={a.verb === 'GET' ? 'Read-only action' : 'Changes something: needs your OK'}>
                      {a.key}
                      <i>{a.verb}</i>
                    </span>
                  ))}
                </div>
              )}
              <p>{m.reply.text}</p>
              {m.stops && m.stops.length > 0 && (
                <button className="ag-tour" data-testid="om-chat-tour" data-stops={m.stops.join(',')} title="Show these rooms on the map again" onClick={() => playAgentCue({ kind: 'tour', stops: m.stops! })}>
                  <SparkleIcon size={12} /> On the map: {m.stops.map((id) => roomLabel(id)).join(' → ')}
                </button>
              )}
              {m.reply.cards.map((c, i) => {
                switch (c.type) {
                  case 'choice':
                    return (
                      <div key={i} className="ag-choices">
                        {c.options.map((o) => (
                          <button key={o} className="ag-chip" onClick={() => void send(o)}>
                            {o}
                          </button>
                        ))}
                      </div>
                    )
                  case 'insights':
                    return (
                      <div key={i} className="ag-list">
                        {c.insights.map((x) => (
                          <button key={x.id} className="ag-item" onClick={() => activateInsight(x.id)}>
                            <b>{x.where}</b>
                            <small>{x.detail}</small>
                            <small className="ag-hint">{x.worthChecking}</small>
                          </button>
                        ))}
                      </div>
                    )
                  case 'requests':
                    return (
                      <div key={i} className="ag-list">
                        {c.requests.map((r) => (
                          <button key={r.key} className="ag-item" onClick={() => selectTicket(r.key)}>
                            <b>{r.key} {r.summary}</b>
                            <small>{r.status} · {r.room} · {r.raised}</small>
                          </button>
                        ))}
                      </div>
                    )
                  case 'notes':
                    return (
                      <div key={i} className="ag-list">
                        {c.notes.map((n, j) => (
                          <div key={j} className="ag-note">
                            <small>Room note · {n.room}</small>
                            {n.text}
                          </div>
                        ))}
                      </div>
                    )
                  case 'brief':
                    return (
                      <div key={i} className="ag-brief">
                        <b>{c.title}</b>
                        <pre>{c.body}</pre>
                        {m.done?.[i] ? (
                          <div className="ag-state">{m.done[i]}</div>
                        ) : (
                          <button className="primary small" onClick={() => void confirm(m, i, { type: 'confirm', verb: 'CREATE', action: 'save-confluence-page', inputs: { title: c.title, body: c.body }, title: '', confirmLabel: '' })}>
                            Save to Confluence
                          </button>
                        )}
                      </div>
                    )
                  case 'confirm':
                    return (
                      <div key={i} className="ag-confirm" data-testid="agent-confirm">
                        <div className="ag-confirm-h">
                          <span className="ag-verb">{c.verb}</span> {c.title}
                        </div>
                        {c.detail ? (
                          <div className="ag-confirm-d" data-testid="agent-confirm-detail">
                            {c.detail}
                          </div>
                        ) : null}
                        {m.done?.[i] ? (
                          <div className="ag-state">{m.done[i]}</div>
                        ) : (
                          <div className="ag-confirm-b">
                            <button className="primary small" onClick={() => void confirm(m, i, c)}>
                              {c.confirmLabel}
                            </button>
                            <button className="ghost small" onClick={() => cancel(m, i)}>
                              Not now
                            </button>
                          </div>
                        )}
                      </div>
                    )
                }
              })}
            </div>
          ),
        )}
        {busy && (
          <div className="ag-busy" role="status">
            <span className="spinner" aria-hidden /> {PREVIEW ? 'Checking the sample requests…' : 'Checking Jira…'}
          </div>
        )}
      </div>
      <form
        className="ag-input"
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about the office" aria-label="Ask the Office Map agent" data-testid="agent-input" />
        <button type="submit" className="ag-send" aria-label="Send" disabled={busy || !text.trim()}>
          <SendIcon size={16} />
        </button>
      </form>
    </section>
  )
}
