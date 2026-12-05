// The request list beside the map, ported from the prototype's queue: open requests first (the ones
// with no spot at the top, each with "Place on map"), resolved ones when history is on.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CATEGORIES, SEED_TICKETS, STATUS_LABEL, ageLabel, type Category, type Ticket } from '../data/tickets'
import { SAMPLE_LABEL } from '../data/sample'
import { computeInsights, roomHeat, roomLabel } from '../insights'
import { useStore } from '../store'
import { useAgentLive, useLiveRequests } from '../agent/live'
import { useSpaceName } from './SpacePicker'
import { NARROW, useRepeatList } from './repeatList'
import { BoltIcon, ChairIcon, ChevronLeftIcon, DropletIcon, HelpIcon, MailIcon, MonitorIcon, PeopleIcon, PinIcon, SprayBottleIcon, ThermometerIcon } from './icons'

// every kind has its own drawn icon; "Other" (a request the app couldn't sort into a kind) gets the plain question mark
const ICONS = { hvac: ThermometerIcon, plumbing: DropletIcon, electrical: BoltIcon, cleaning: SprayBottleIcon, av: MonitorIcon, furniture: ChairIcon, other: HelpIcon }

export function CategoryIcon({ category, size = 16 }: { category: Category; size?: number }) {
  const color = CATEGORIES[category].color
  const Icon = ICONS[category]
  return (
    <span className="category-icon" style={{ color, '--kind': color } as CSSProperties} title={CATEGORIES[category].label}>
      <Icon size={size} />
    </span>
  )
}

const statusOf = (t: Ticket) => t.statusName ?? STATUS_LABEL[t.status]

function StatusPill({ t }: { t: Ticket }) {
  return <span className={`pill pill-${t.status}`}>{statusOf(t)}</span>
}

const people = (n: number) => (n === 1 ? '1 participant' : `${n} participants`)

/**
 * The count tab the room wears on the map (scene/FloorModel.tsx `label-open`): how many requests are open there
 * now, in the same three colours. It leads the room's name wherever a request row says where it is.
 */
export function HeatTab({ roomId }: { roomId: string | null }) {
  const open = useStore((s) => (roomId ? roomHeat(s.tickets, roomId, false) : 0))
  if (!open) return null
  return (
    <span className="heat-tab" data-level={Math.min(3, open)} title={`${open} open ${open === 1 ? 'request' : 'requests'} in this room`}>
      {open}
    </span>
  )
}

/**
 * Which rows came in while the list was open (the live check, a new report): they enter with a pop, the rest with
 * the list's own stagger. A batch (the first load, a sample office) is not news, so it only staggers.
 */
function useFresh(keys: string[], ready: boolean): Set<string> {
  const seen = useRef<Set<string> | null>(null)
  const fresh = useRef(new Set<string>())
  if (!ready) return fresh.current
  if (!seen.current) seen.current = new Set(keys)
  else {
    const added = keys.filter((k) => !seen.current!.has(k))
    if (added.length > 0 && added.length <= 3) for (const k of added) fresh.current.add(k)
    for (const k of added) seen.current.add(k)
  }
  return fresh.current
}

/**
 * Whether the agent's chat panel (ui/AgentChat.tsx) is showing. The panel keeps its own open state, and the
 * layout only needs to know it's there, so this watches the map for it instead of reaching into the component.
 */
export function useChatOpen(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const stage = document.querySelector('.stage')
    if (!stage) return
    const check = () => setOn(!!stage.querySelector(':scope > .ag-panel'))
    const watch = new MutationObserver(check)
    watch.observe(stage, { childList: true })
    check()
    return () => watch.disconnect()
  }, [])
  return on
}

export function Queue() {
  // lane 45: new requests arrive while the page is open, and the agent's pins land on the map
  useLiveRequests()
  const lastLand = useAgentLive((s) => s.last)
  const tickets = useStore((s) => s.tickets)
  const source = useStore((s) => s.source)
  const history = useStore((s) => s.history)
  const selected = useStore((s) => s.selectedTicket)
  const selectTicket = useStore((s) => s.selectTicket)
  const setHover = useStore((s) => s.setHover)
  const startPlacing = useStore((s) => s.startPlacing)
  const saving = useStore((s) => s.saving)
  const jiraError = useStore((s) => s.jiraError)
  const mode = useStore((s) => s.mode)
  const activeInsight = useStore((s) => s.activeInsight)
  const [wanted, setOpen] = useState(true)
  const view = useStore((s) => s.view)
  const insights = useMemo(() => computeInsights(tickets), [tickets])
  const repeatHidden = useRepeatList((s) => s.hidden)
  const roomOpen = useStore((s) => !!s.selectedRoom || !!s.resolving)
  const focusKeys = useMemo(() => {
    const i = insights.find((x) => x.id === activeInsight)
    if (!i?.stacked) return null
    const rooms = new Set([i.room.id, i.stacked.room.id])
    return new Set(tickets.filter((t) => t.roomId && rooms.has(t.roomId) && t.category === i.category).map((t) => t.key))
  }, [tickets, insights, activeInsight])
  // One side panel at a time on a narrow map (inside Jira): while a room panel, "Repeat problems" or the
  // agent's chat is open, and in the two-floor view of a repeat problem, this list steps aside so the office
  // keeps the room.
  // It comes back when you close them.
  const repeatListOpen = NARROW() && !repeatHidden && !roomOpen && mode === 'browse' && insights.length > 0
  const chatOpen = useChatOpen()
  const why = focusKeys && view === 'all' ? 'pair' : repeatListOpen ? 'repeat' : NARROW() && roomOpen && mode === 'browse' ? 'room' : NARROW() && chatOpen ? 'chat' : ''
  const aside = why !== ''
  // the chevron still works while the list is aside: it brings the list back until something else takes the side
  const [peek, setPeek] = useState(false)
  useEffect(() => setPeek(false), [why])
  const open = aside ? peek : wanted
  // a row that goes away under the pointer never gets its mouseleave: drop the hover with the list
  useEffect(() => {
    if (!open) setHover(null)
  }, [open, setHover])
  const list = useMemo(() => {
    // newest first, as a queue reads; on the same day the ones with no spot yet lead
    const live = tickets.filter((t) => t.status !== 'done').sort((a, b) => a.daysAgo - b.daysAgo || Number(!!a.roomId) - Number(!!b.roomId))
    const done = history ? tickets.filter((t) => t.status === 'done').sort((a, b) => a.daysAgo - b.daysAgo) : []
    return [...live, ...done]
  }, [tickets, history])
  const openCount = tickets.filter((t) => t.status !== 'done').length
  // The status most open requests share (JSM's own name for it) is said once under the head instead of on every
  // row; a row in any other status keeps its lozenge.
  const common = useMemo(() => {
    const live = tickets.filter((t) => t.status !== 'done')
    const n = new Map<string, number>()
    for (const t of live) n.set(statusOf(t), (n.get(statusOf(t)) ?? 0) + 1)
    const top = [...n].sort((a, b) => b[1] - a[1])[0]
    return live.length >= 3 && top && top[1] / live.length >= 0.6 ? { name: top[0], all: top[1] === live.length } : null
  }, [tickets])
  const quiet = (t: Ticket) => !!common && statusOf(t) === common.name
  const keys = useMemo(() => list.map((t) => t.key), [list])
  const fresh = useFresh(keys, source !== 'loading' && !useStore.getState().sampleBusy)
  const rows = useRowGlide(keys)

  return (
    <aside className={`queue ${open ? '' : 'collapsed'}`} data-testid="om-queue-list" data-live-last={lastLand ? `${lastLand.key}@${lastLand.at}` : undefined}>
      <button className="queue-head" onClick={() => (aside ? setPeek(!open) : setOpen(!open))} aria-expanded={open} aria-label={open ? undefined : 'Show open requests'}>
        <span className="queue-title">Open requests</span>
        <span className="count">{source === 'loading' ? '…' : openCount}</span>
        <span className="chev">
          <span style={{ display: 'flex', transform: open ? 'none' : 'rotate(180deg)' }}>
            <ChevronLeftIcon size={16} />
          </span>
        </span>
      </button>
      {open && jiraError && (
        <p className="queue-error" role="alert">
          {jiraError}
        </p>
      )}
      {open && source === 'loading' && (
        <p className="queue-note" role="status">
          <span className="spinner" aria-hidden /> Loading requests from Jira…
        </p>
      )}
      {open && common && source !== 'loading' && (
        <p className="queue-sub" data-testid="om-queue-status">
          {common.all && !history ? (
            <>
              All <b>{common.name}</b>
            </>
          ) : (
            <>
              <b>{common.name}</b> unless marked
            </>
          )}
        </p>
      )}
      {open && (
        <ul ref={rows}>
          {list.map((t, i) => {
            const unplaced = !t.roomId
            const roomOnly = !!t.roomId && t.x == null
            return (
              <li
                key={t.key}
                data-key={t.key}
                data-pin={saving[t.key] ? 'saving' : t.roomId ? 'placed' : 'none'}
                style={{ '--i': Math.min(i, 12) } as CSSProperties}
                className={`${selected === t.key ? 'sel' : ''} ${t.status === 'done' ? 'is-done' : ''} ${unplaced ? 'unplaced' : ''} ${focusKeys ? (focusKeys.has(t.key) ? 'in-focus' : 'dimmed') : ''} ${fresh.has(t.key) ? 'is-new' : ''}`}
                onClick={() => selectTicket(t.key)}
                onMouseEnter={() => setHover(t.key)}
                onMouseLeave={() => setHover(null)}
              >
                <div className="row1">
                  <CategoryIcon category={t.category} />
                </div>
                <div className="summary">
                  {/* a sample row carries the Sample tag below, so its "Sample:" prefix is read out but not drawn twice */}
                  {t.sample && t.summary.startsWith('Sample: ') ? (
                    <>
                      <span className="vh">Sample: </span>
                      {t.summary.slice(8)}
                    </>
                  ) : (
                    t.summary
                  )}
                </div>
                {/* how and when it came in, one right-hand column down the whole list */}
                <div className="row-side">
                  {t.channel === 'email' && (
                    <span className="via" title="Raised by email">
                      <MailIcon size={14} />
                      <span className="vh">Email</span>
                    </span>
                  )}
                  <span className="age">{saving[t.key] ? 'saving…' : ageLabel(t.daysAgo)}</span>
                </div>
                {/* where it is: the room, led by the count tab it wears on the map; or a dashed slot that asks for a spot */}
                <div className={`meta ${unplaced ? 'no-spot' : ''}`}>
                  <span className="meta-text">
                    <HeatTab roomId={t.roomId} />
                    <span className="where">{roomLabel(t.roomId)}</span>
                  </span>
                  {(unplaced || roomOnly) && t.status !== 'done' && (
                    <button
                      className="place"
                      data-testid="om-queue-place"
                      disabled={mode !== 'browse'}
                      onClick={(e) => {
                        e.stopPropagation()
                        startPlacing(t.key)
                      }}
                    >
                      <PinIcon size={14} /> {unplaced ? 'Place on map' : 'Pin the exact spot'}
                    </button>
                  )}
                </div>
                <div className="row-end">
                  {t.sample && (
                    <span className="sample-tag" title={`Made up by "Load sample office" (label ${SAMPLE_LABEL})`}>
                      Sample
                    </span>
                  )}
                  <span className="key">{t.key}</span>
                </div>
                {/* a status that says something, and who else is waiting; the status most rows share is named once, under the head */}
                <div className={quiet(t) && !t.participants ? 'row-more vh' : 'row-more'}>
                  <span className={quiet(t) ? 'vh' : undefined}>
                    <StatusPill t={t} />
                  </span>
                  {t.participants > 0 && (
                    <span className="plus" title={people(t.participants)}>
                      <PeopleIcon size={14} />
                      {t.participants}
                      <span className="vh"> {t.participants === 1 ? 'participant' : 'participants'}</span>
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {open && <SampleOffice />}
    </aside>
  )
}

/**
 * "Load sample office" for an empty (or any) project, and its undo. The undo asks first, and deletes
 * only the requests the app created (see data/sample.ts for the guard).
 */
function SampleOffice() {
  const source = useStore((s) => s.source)
  const key = useStore((s) => s.projectKey)
  const name = useSpaceName(key)
  const empty = useStore((s) => s.tickets.length === 0)
  const count = useStore((s) => s.sampleCount)
  const busy = useStore((s) => s.sampleBusy)
  const progress = useStore((s) => s.sampleProgress)
  const msg = useStore((s) => s.sampleMessage)
  const error = useStore((s) => s.sampleError)
  const batches = useStore((s) => s.sampleBatches)
  const pending = useStore((s) => s.samplePending)
  const dismiss = useStore((s) => s.dismissSample)
  const jiraError = useStore((s) => s.jiraError)
  const loadSample = useStore((s) => s.loadSample)
  const removeSample = useStore((s) => s.removeSample)
  const [confirming, setConfirming] = useState(false)
  if (source !== 'jira' || !key) return null
  const many = (n: number) => (n === 1 ? '1 sample request' : `${n} sample requests`)
  return (
    <section className={`sample-office ${empty && !count ? 'is-empty' : ''}`} data-testid="sample-office" data-sample-count={count} data-busy={busy ?? 'idle'}>
      {busy ? (
        <p className="sample-progress" role="status">
          <span className="spinner" aria-hidden /> {progress}
        </p>
      ) : confirming ? (
        <div className="sample-confirm" role="alertdialog" aria-labelledby="sample-confirm-q" aria-describedby="sample-confirm-d">
          <p id="sample-confirm-q">
            <b>Delete {many(count)} from {name}?</b>
          </p>
          <p id="sample-confirm-d">
            A request is deleted only if Office Map created it, it is labelled <code>{SAMPLE_LABEL}</code> and its summary starts with "Sample:". Every
            other {name} request stays as it is.
          </p>
          <div className="sample-btns">
            <button
              className="danger small"
              onClick={() => {
                setConfirming(false)
                void removeSample()
              }}
            >
              Delete {many(count)}
            </button>
            <button className="ghost small" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : pending ? (
        <p role="status">A sample office is being loaded or removed in {name} right now, maybe in another tab. Reload in a minute.</p>
      ) : count > 0 || batches > 0 ? (
        <>
          <p title={count > 0 ? `Made up by Office Map. In Jira their summaries start with "Sample:" and they carry the label ${SAMPLE_LABEL}.` : undefined}>
            {count > 0 ? `${many(count)} in ${name}, tagged Sample.` : `An earlier sample load in ${name} didn't finish. Remove clears it.`}
          </p>
          <button className="ghost small" onClick={() => setConfirming(true)}>
            Remove sample requests
          </button>
        </>
      ) : (
        <>
          <p>
            {empty && !jiraError ? <b>{name} has no requests yet. </b> : null}
            Load a sample office to see how the map works: {SEED_TICKETS.length} made-up requests in {name}, each labelled sample. "Remove sample requests" takes them out again, after you confirm.
          </p>
          <button className={empty ? 'primary small' : 'ghost small'} onClick={() => void loadSample()}>
            Load sample office
          </button>
        </>
      )}
      {(error || msg) && !busy && !confirming && (
        <div className={error ? 'sample-msg is-error' : 'sample-msg'} role={error ? 'alert' : 'status'}>
          <span>{error ?? msg}</span>
          <button className="link-btn" onClick={dismiss}>
            Dismiss
          </button>
        </div>
      )}
    </section>
  )
}

/**
 * When a row comes in or leaves, the rows that were already there glide to their new places instead of jumping
 * (FLIP: measure where each row was, play the difference back to nothing). The new row has its own entrance in CSS.
 */
function useRowGlide(keys: string[]) {
  const ul = useRef<HTMLUListElement>(null)
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const now = new Map<string, number>()
    const rows = ul.current?.querySelectorAll(':scope > li[data-key]').length ?? 0
    // a batch (the first load, a sample office) has its own stagger: no glide under it
    const batch = Math.abs(rows - tops.current.size) > 3
    const calm = batch || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
    for (const li of ul.current?.querySelectorAll<HTMLLIElement>(':scope > li[data-key]') ?? []) {
      const key = li.dataset.key!
      now.set(key, li.offsetTop)
      const was = tops.current.get(key)
      const by = was == null ? 0 : was - li.offsetTop
      // a short hop only: a re-sort across the whole list is not a glide
      if (!calm && by && Math.abs(by) < 320 && typeof li.animate === 'function')
        li.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
    }
    tops.current = now
  }, [keys])
  return ul
}

/** While placing: "Click where FAC-12 is", with Cancel. */
export function PlaceBanner() {
  const mode = useStore((s) => s.mode)
  const placingKey = useStore((s) => s.placingKey)
  const tickets = useStore((s) => s.tickets)
  const cancel = useStore((s) => s.cancelMode)
  if (mode !== 'place') return null
  const tk = tickets.find((t) => t.key === placingKey)
  return (
    <div className="banner" role="status">
      <span className="pulse" />
      <span className="banner-text">
        Click where <b>{placingKey}</b> is{tk ? `: "${tk.sample && tk.summary.startsWith('Sample: ') ? tk.summary.slice(8) : tk.summary}"` : ''}
      </span>
      <button className="ghost small" onClick={cancel}>
        Cancel
      </button>
    </div>
  )
}
