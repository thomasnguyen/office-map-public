// The Office Map agent's chat panel on the queue page: the Rovo agent's actions for sites without Rovo
// (and alongside it where Rovo exists, with "Open in Rovo"). Reads run straight away; anything that changes
// something shows a confirm card first, like Rovo does.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { askAgent, openInRovo, rovoAvailable, runAction, useChatAsk, type Card, type Reply } from '../agent/chat'
import { answerParts, cardOrder, kindKey, namesIn, statusTone, type Part } from '../agent/present'
import { PREVIEW } from '../preview'
import { useStore } from '../store'
import { computeInsights, roomLabel } from '../insights'
import { tourStops } from '../agent/rules'
import { CATEGORIES } from '../data/tickets'
import { FLOOR_NAMES, ROOMS, findRoom } from '../data/office'
import { useCueStage } from '../scene/cueStage'
import { BoltIcon, ChairIcon, CheckIcon, CloseIcon, DropletIcon, HelpIcon, HistoryIcon, LayersIcon, MonitorIcon, PageIcon, ReplayIcon, RoomIcon, RouteIcon, SendIcon, SparkleIcon, SprayBottleIcon, ThermometerIcon, ToolStepIcon } from './icons'
import '../agent/agent.css'
import '../agent/chat.css'

/** `map`: the answer names rooms, so the map walks through them (agent/rules.ts tourStops) */
const STARTERS = [
  { text: 'What keeps breaking in the office?', Icon: HistoryIcon, map: true },
  { text: "What's going on upstairs?", Icon: LayersIcon, map: true },
  { text: 'The aircon in Harbour is freezing', Icon: ThermometerIcon, map: false },
  { text: 'What do we know about Harbour?', Icon: RoomIcon, map: false },
  { text: 'Write a brief for the plumber', Icon: PageIcon, map: false },
]
const KIND_ICONS = { hvac: ThermometerIcon, plumbing: DropletIcon, electrical: BoltIcon, cleaning: SprayBottleIcon, av: MonitorIcon, furniture: ChairIcon, other: HelpIcon }

type Msg = { id: number; role: 'user' | 'agent'; reply: Reply; done?: Record<number, string>; stops?: string[] }

let nextId = 1
/** how long after an answer arrives its route starts on the map (the answer's own arrival takes about this long) */
const TOUR_AFTER_MS = 700

/** arrival order inside one answer: every piece carries --i and the CSS staggers on it */
const nth = (i: number, more?: Record<string, string | number>) => ({ '--i': i, ...more }) as CSSProperties

function KindTile({ kind }: { kind: string }) {
  const k = kindKey(kind)
  const Icon = KIND_ICONS[k]
  return (
    <span className="ag-kind" data-kind={k} style={{ '--kind': CATEGORIES[k].color } as CSSProperties} title={kind}>
      <Icon size={16} />
    </span>
  )
}

/** `lead`: an answer that opens on its count ("5 open requests…") gets that count as its numeral */
const runs = (parts: Part[], lead = false) => parts.map((p, i) => (p.strong ? <b key={i} className={lead && i === 0 && /^\d+$/.test(p.text) ? 'ag-num' : undefined}>{p.text}</b> : p.text))

/**
 * The rooms an answer named, as the route the map takes through them: numbered stops on one line. While the map is
 * on this route (scene/cueStage), the stop it is showing is lit, the ones before it are ticked and the line fills
 * up to it. One button: a click plays the route again.
 */
function Route({ stops, i, onPlay }: { stops: string[]; i: number; onPlay: () => void }) {
  const cue = useStore((s) => s.agentCue)
  const stop = useCueStage((s) => s.stop)
  const mine = cue?.kind === 'tour' && cue.stops.join(',') === stops.join(',')
  const at = mine && stop ? stops.indexOf(stop.room.id) : -1
  const playing = at >= 0
  return (
    <button
      className="ag-tour ag-in"
      data-testid="om-chat-tour"
      data-stops={stops.join(',')}
      data-playing={playing ? 'yes' : 'no'}
      title="Show these rooms on the map again"
      style={nth(i, { '--at': Math.max(at, 0), '--n': Math.max(stops.length - 1, 1) })}
      onClick={onPlay}
    >
      <span className="ag-tour-h">
        <RouteIcon size={14} />
        <span className="ag-tour-t">On the map</span>
        <span className="ag-tour-n">
          {playing ? (
            `${at + 1} of ${stops.length}`
          ) : (
            <>
              <ReplayIcon size={12} /> Show again
            </>
          )}
        </span>
      </span>
      <span className="ag-route">
        <span className="ag-route-line" aria-hidden>
          <i />
        </span>
        {stops.map((id, n) => {
          const room = findRoom(id)
          return (
            <span key={id} className="ag-stop" data-state={!playing ? 'idle' : n < at ? 'done' : n === at ? 'now' : 'next'}>
              <span className="ag-stop-dot" aria-hidden>
                {playing && n < at ? <CheckIcon size={10} /> : n + 1}
              </span>
              <span className="ag-stop-name">
                {room ? (
                  <>
                    <small>{FLOOR_NAMES[room.floor]}</small> {room.name}
                  </>
                ) : (
                  roomLabel(id)
                )}
              </span>
            </span>
          )
        })}
      </span>
    </button>
  )
}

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
  /** a starter only says "shows on map" when there is a request in a room for the map to show */
  const onMap = useStore((s) => s.tickets.some((t) => t.roomId))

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
      // the answer lands first, then the map moves: the eye goes from the chat to the map, and the scene's first
      // frames of the flight don't land on the answer's arrival
      if (stops.length) window.setTimeout(() => playAgentCue({ kind: 'tour', stops }), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TOUR_AFTER_MS)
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

  /** one answer: what it ran, what it said, where that is on the map, then its cards; each piece arrives in turn */
  const answer = (m: Msg) => {
    let n = 0
    const step = () => n++
    const said = answerParts(m.reply.text, [...namesIn(m.reply.cards), ...ROOMS.map((r) => `${FLOOR_NAMES[r.floor]} ${r.name}`)])
    return (
      <div key={m.id} className="ag-agent" data-testid="agent-reply" data-mid={m.id}>
        {m.reply.actions.length > 0 && (
          <div className="ag-actions" aria-label="What the agent did">
            {m.reply.actions.map((a, i) => (
              <span key={i} className={`ag-action ag-in ${a.verb === 'GET' ? 'read' : 'write'}`} style={nth(step())} title={a.verb === 'GET' ? 'Read-only action' : 'Changes something: needs your OK'}>
                <span className="ag-action-ic" aria-hidden>
                  <ToolStepIcon size={12} />
                </span>
                <span className="ag-action-k">{a.key}</span>
                <i>{a.verb}</i>
              </span>
            ))}
          </div>
        )}
        <p className="ag-answer ag-in" style={nth(step())}>
          <span className="ag-lead" data-long={m.reply.text.length - said.rest.reduce((a, p) => a + p.text.length, 0) > 60 ? 'yes' : undefined}>{runs(said.lead, true)}</span>
          {said.rest.length > 0 && <span className="ag-rest">{runs(said.rest)}</span>}
        </p>
        {m.stops && m.stops.length > 0 && <Route stops={m.stops} i={step()} onPlay={() => playAgentCue({ kind: 'tour', stops: m.stops! })} />}
        {cardOrder(m.reply.cards).map(({ card: c, i }) => {
          switch (c.type) {
            case 'choice':
              return (
                <div key={i} className="ag-choices ag-in" style={nth(step())}>
                  {c.options.map((o) => (
                    <button key={o} className="ag-chip" onClick={() => void send(o)}>
                      {o}
                    </button>
                  ))}
                </div>
              )
            case 'insights':
              return (
                <div key={i} className="ag-list ag-list-insights">
                  <span className="ag-list-h ag-in" style={nth(step())}>
                    Repeat problems <i>{c.insights.length}</i>
                  </span>
                  {c.insights.map((x) => (
                    <button key={x.id} className="ag-item ag-insight ag-in" style={nth(step(), { '--kind': CATEGORIES[kindKey(x.kind)].color })} onClick={() => activateInsight(x.id)}>
                      <span className="ag-count">{x.requests}</span>
                      <span className="ag-item-b">
                        <span className="ag-insight-k">
                          <KindTile kind={x.kind} /> {x.kind}
                        </span>
                        <b>{x.where}</b>
                        <small>{x.detail}</small>
                        <small className="ag-hint">{x.worthChecking}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )
            case 'requests':
              return (
                <div key={i} className="ag-list ag-list-requests">
                  <span className="ag-list-h ag-in" style={nth(step())}>
                    Requests <i>{c.requests.length}</i>
                  </span>
                  {c.requests.map((r) => (
                    <button key={r.key} className="ag-item ag-request ag-in" style={nth(step())} onClick={() => selectTicket(r.key)}>
                      <KindTile kind={r.kind} />
                      <span className="ag-item-b">
                        <b>
                          <span className="ag-key">{r.key}</span> {r.summary}
                        </b>
                        <small>
                          <span className="ag-status" data-tone={statusTone(r.status)}>
                            {r.status}
                          </span>{' '}
                          <span className="ag-sep">·</span>{' '}
                          <span className="ag-room" title={r.room}>
                            {r.room}
                          </span>{' '}
                          <span className="ag-sep">·</span> <span className="ag-age">{r.raised}</span>
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )
            case 'notes':
              return (
                <div key={i} className="ag-list">
                  {c.notes.map((note, j) => (
                    <div key={j} className="ag-note ag-in" style={nth(step())}>
                      <small>Room note · {note.room}</small>
                      {note.text}
                    </div>
                  ))}
                </div>
              )
            case 'brief':
              return (
                <div key={i} className="ag-brief ag-in" style={nth(step())}>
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
                <div key={i} className="ag-confirm ag-in" style={nth(step())} data-testid="agent-confirm">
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
    )
  }

  return (
    <section className="ag-panel" data-testid="agent-panel" data-busy={busy ? 'yes' : 'no'} data-empty={msgs.length ? 'no' : 'yes'} aria-label="Office Map agent">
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
            {STARTERS.map((s, i) => (
              <button key={s.text} className="ag-chip ag-starter" style={nth(i)} onClick={() => void send(s.text)}>
                <span className="ag-starter-ic" aria-hidden>
                  <s.Icon size={16} />
                </span>
                <span className="ag-starter-t">{s.text}</span>
                {s.map && onMap && (
                  <span className="ag-starter-cue">
                    <RouteIcon size={12} /> shows on map
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="ag-user" data-mid={m.id}>{m.reply.text}</div>
          ) : (
            answer(m)
          ),
        )}
        {busy && (
          <div className="ag-busy" role="status">
            <span className="ag-think" aria-hidden>
              <SparkleIcon size={14} />
            </span>
            <span className="ag-busy-t">{PREVIEW ? 'Checking the sample requests…' : 'Checking Jira…'}</span>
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
