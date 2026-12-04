// The request list beside the map, ported from the prototype's queue: open requests first (the ones
// with no spot at the top, each with "Place on map"), resolved ones when history is on.
import { useMemo, useState, type CSSProperties } from 'react'
import { CATEGORIES, STATUS_LABEL, ageLabel, type Category, type Ticket } from '../data/tickets'
import { computeInsights, roomLabel } from '../insights'
import { useStore } from '../store'
import { BoltIcon, ChairIcon, ChevronLeftIcon, DropletIcon, MailIcon, MonitorIcon, PinIcon, SprayBottleIcon, ThermometerIcon } from './icons'

const ICONS = { hvac: ThermometerIcon, plumbing: DropletIcon, electrical: BoltIcon, cleaning: SprayBottleIcon, av: MonitorIcon, furniture: ChairIcon }

export function CategoryIcon({ category, size = 16 }: { category: Category; size?: number }) {
  const color = CATEGORIES[category].color
  if (category === 'other') return <span className="category-icon" title="Other"><span className="dot" style={{ background: color }} /></span>
  const Icon = ICONS[category]
  return (
    <span className="category-icon" style={{ color }}>
      <Icon size={size} />
    </span>
  )
}

function StatusPill({ t }: { t: Ticket }) {
  return <span className={`pill pill-${t.status}`}>{t.statusName ?? STATUS_LABEL[t.status]}</span>
}

const people = (n: number) => (n === 1 ? '1 participant' : `${n} participants`)

export function Queue() {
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
  const [open, setOpen] = useState(true)
  const focusKeys = useMemo(() => {
    const i = computeInsights(tickets).find((x) => x.id === activeInsight)
    if (!i?.stacked) return null
    const rooms = new Set([i.room.id, i.stacked.room.id])
    return new Set(tickets.filter((t) => t.roomId && rooms.has(t.roomId) && t.category === i.category).map((t) => t.key))
  }, [tickets, activeInsight])
  const list = useMemo(() => {
    const live = tickets.filter((t) => t.status !== 'done').sort((a, b) => Number(!!a.roomId) - Number(!!b.roomId) || a.daysAgo - b.daysAgo)
    const done = history ? tickets.filter((t) => t.status === 'done').sort((a, b) => a.daysAgo - b.daysAgo) : []
    return [...live, ...done]
  }, [tickets, history])
  const openCount = tickets.filter((t) => t.status !== 'done').length

  return (
    <aside className={`queue ${open ? '' : 'collapsed'}`}>
      <button className="queue-head" onClick={() => setOpen(!open)} aria-expanded={open}>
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
      {open && source === 'loading' && <p className="queue-note">Loading requests from Jira…</p>}
      {open && (
        <ul>
          {list.map((t, i) => {
            const unplaced = !t.roomId
            const roomOnly = !!t.roomId && t.x == null
            return (
              <li
                key={t.key}
                data-key={t.key}
                data-pin={saving[t.key] ? 'saving' : t.roomId ? 'placed' : 'none'}
                style={{ '--i': Math.min(i, 12) } as CSSProperties}
                className={`${selected === t.key ? 'sel' : ''} ${t.status === 'done' ? 'is-done' : ''} ${unplaced ? 'unplaced' : ''} ${focusKeys ? (focusKeys.has(t.key) ? 'in-focus' : 'dimmed') : ''}`}
                onClick={() => selectTicket(t.key)}
                onMouseEnter={() => setHover(t.key)}
                onMouseLeave={() => setHover(null)}
              >
                <div className="row1">
                  <CategoryIcon category={t.category} />
                  <span className="key">{t.key}</span>
                  {t.channel === 'email' && (
                    <span className="via">
                      <MailIcon size={16} /> Email
                    </span>
                  )}
                  <StatusPill t={t} />
                </div>
                <div className="summary">{t.summary}</div>
                <div className="meta">
                  <span className="where">{roomLabel(t.roomId)}</span> · {saving[t.key] ? 'saving…' : ageLabel(t.daysAgo)}
                  {t.participants > 0 && <span className="plus"> · {people(t.participants)}</span>}
                </div>
                {(unplaced || roomOnly) && t.status !== 'done' && (
                  <button
                    className="place"
                    disabled={mode !== 'browse'}
                    onClick={(e) => {
                      e.stopPropagation()
                      startPlacing(t.key)
                    }}
                  >
                    <PinIcon size={16} /> {unplaced ? 'Place on map' : 'Pin the exact spot'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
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
        Click where <b>{placingKey}</b> is{tk ? `: "${tk.summary}"` : ''}
      </span>
      <button className="ghost small" onClick={cancel}>
        Cancel
      </button>
    </div>
  )
}
