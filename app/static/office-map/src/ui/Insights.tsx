// Repeat problems by place, ported from the prototype (office-map-poc/src/ui/Panels.tsx Insights): rooms with
// three or more requests of one kind in 90 days. Picking one that has the same kind of problem in the room
// directly above or below opens "Both floors" on the pair. The copy says what is worth checking, never a cause.
import { useMemo, type CSSProperties } from 'react'
import { FLOOR_NAMES } from '../data/office'
import { CATEGORIES } from '../data/tickets'
import { REPEAT_MIN, WINDOW_DAYS, computeInsights } from '../insights'
import { noteFor, useStore } from '../store'
import { BackIcon, CloseIcon } from './icons'
import { NoteIcon } from './Note'
import { CategoryIcon, useChatOpen } from './Queue'
import { NARROW, useRepeatList } from './repeatList'

export function Insights() {
  const tickets = useStore((s) => s.tickets)
  const active = useStore((s) => s.activeInsight)
  const activate = useStore((s) => s.activateInsight)
  const setView = useStore((s) => s.setView)
  const mode = useStore((s) => s.mode)
  const notes = useStore((s) => s.notes)
  const roomOpen = useStore((s) => !!s.selectedRoom || !!s.resolving)
  const insights = useMemo(() => computeInsights(tickets), [tickets])
  // inside Jira the list starts as a pill, so the office is what you see first
  const hidden = useRepeatList((s) => s.hidden)
  const setHidden = useRepeatList((s) => s.setHidden)
  // the agent's chat takes the right of a narrow map: the list steps back for it, as it does for a room
  const chatOpen = useChatOpen()
  if (insights.length === 0 || mode !== 'browse') return null
  const activeInsight = insights.find((i) => i.id === active)

  if (activeInsight?.stacked)
    return (
      <div className="insights focused" aria-live="polite" data-testid="repeat-problems" data-state="focused" data-insight={activeInsight.id}>
        <button className="back" onClick={() => setView(1)}>
          <BackIcon size={16} /> All repeat problems
        </button>
        <div className="insight on">
          <CategoryIcon category={activeInsight.category} />
          <div>
            <div className="ins-h">
              {activeInsight.title} + L{activeInsight.stacked.room.floor} {activeInsight.stacked.room.name} {activeInsight.stacked.room.floor < activeInsight.room.floor ? 'below' : 'above'}
            </div>
            <div className="ins-m calm-m">
              <b>{activeInsight.count}</b> here · <b>{activeInsight.stacked.count}</b> directly {activeInsight.stacked.room.floor < activeInsight.room.floor ? 'below' : 'above'} · last {WINDOW_DAYS} days
            </div>
            <div className="ins-d">{activeInsight.hint}</div>
          </div>
        </div>
      </div>
    )

  // one supporting panel at a time: with a room open, the list steps back to a pill
  if (hidden || roomOpen || (NARROW() && chatOpen))
    return (
      <button className="insights-pill" onClick={() => setHidden(false)} data-testid="repeat-problems" data-state="pill" data-count={insights.length}>
        <span className="pill-dot" /> {insights.length === 1 ? '1 repeat problem' : `${insights.length} repeat problems`}
      </button>
    )

  return (
    <div className="insights" data-testid="repeat-problems" data-state="open" data-count={insights.length}>
      <div className="insights-head">
        <span>Repeat problems</span>
        <button onClick={() => setHidden(true)} aria-label="Hide repeat problems">
          <CloseIcon size={16} />
        </button>
      </div>
      {insights.slice(0, 4).map((i, n) => (
        <button key={i.id} className={`insight ${active === i.id ? 'on' : ''}`} data-testid="om-repeat-row" data-insight={i.id} title={i.hint || undefined} style={{ '--i': n } as CSSProperties} onClick={() => activate(i.id)}>
          <CategoryIcon category={i.category} />
          <div>
            <div className="ins-h">{i.title}</div>
            <div className="ins-n">
              {i.count} {CATEGORIES[i.category].noun} requests
            </div>
            {i.stacked && (
              <div className="ins-s">
                {i.stacked.count} more directly {i.stacked.room.floor < i.room.floor ? 'below' : 'above'} on {FLOOR_NAMES[i.stacked.room.floor]}
              </div>
            )}
            {noteFor(notes, i.room.id, i.category) && (
              <div className="ins-known">
                <NoteIcon size={14} /> Has a room note
              </div>
            )}
          </div>
        </button>
      ))}
      <div className="ins-foot">
        {REPEAT_MIN} or more requests of one kind in one room, last {WINDOW_DAYS} days
      </div>
    </div>
  )
}
