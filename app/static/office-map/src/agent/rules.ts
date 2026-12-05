// Lane 45's decisions, kept free of the page so the unit tests run them (app/test/agent-wiring.test.mjs):
// which requests the live check should land, whether a landing is a repeat problem, and which rooms a chat
// answer names, in the order it names them.
import type { RecentRequest } from '../data/jira.ts'
import type { Ticket } from '../data/tickets.ts'
import type { Card } from './chat.ts'

type InsightLike = { id: string; room: { id: string }; category: string; stacked: { room: { id: string } } | null }

/**
 * Compares the live check's recent requests with what the page shows. `reload` when any key is new or any
 * spot moved, or (lane 46) when a key the last check saw is gone from Jira but still on the map: a deleted
 * request must leave the page's count, or the map says 9 where the chat, reading Jira, says 8.
 * `lands` are the ones the agent has just pinned (new to the page, or newly in a room), newest first.
 */
export function arrivals(shown: Pick<Ticket, 'key' | 'roomId'>[], recent: RecentRequest[], before: string[] = []): { reload: boolean; lands: RecentRequest[] } {
  const now = new Map(shown.map((t) => [t.key, t.roomId]))
  const still = new Set(recent.map((r) => r.key))
  let reload = before.some((k) => !still.has(k) && now.has(k))
  const lands: RecentRequest[] = []
  for (const r of recent) {
    const was = now.get(r.key)
    const fresh = was === undefined || was !== r.roomId
    if (fresh) reload = true
    if (fresh && r.agent && r.roomId) lands.push(r)
  }
  return { reload, lands }
}

/** The shared repeat-problem rule (insights): the landing room has 3+ of this request's kind in 90 days. */
export function isRepeat(insights: InsightLike[], ticket: Pick<Ticket, 'roomId' | 'category'> | undefined): boolean {
  return !!ticket?.roomId && insights.some((i) => i.room.id === ticket.roomId && i.category === ticket.category)
}

/** The actions whose answers name rooms the map can visit. */
export const TOUR_ACTIONS = new Set(['get-repeat-problems', 'get-open-requests', 'place-on-map'])
export const MAX_STOPS = 4

/**
 * The rooms a chat answer names, in its order: each request card's room (from the page's own requests), each
 * repeat problem's room and the one stacked with it. No repeats, at most MAX_STOPS, nothing for other answers.
 */
export function tourStops(reply: { actions: { key: string }[]; cards: Card[] }, tickets: Pick<Ticket, 'key' | 'roomId'>[], insights: InsightLike[]): string[] {
  if (!reply.actions.some((a) => TOUR_ACTIONS.has(a.key))) return []
  const roomOf = new Map(tickets.map((t) => [t.key, t.roomId]))
  const stops: string[] = []
  const add = (id: string | null | undefined) => {
    if (id && !stops.includes(id) && stops.length < MAX_STOPS) stops.push(id)
  }
  // repeat problems first: the answer's text leads with the worst one, the request list comes after it
  for (const c of reply.cards)
    if (c.type === 'insights')
      for (const x of c.insights) {
        const i = insights.find((y) => y.id === x.id)
        add(i?.room.id ?? x.id.split(':')[0])
        add(i?.stacked?.room.id)
      }
  for (const c of reply.cards) if (c.type === 'requests') for (const r of c.requests) add(roomOf.get(r.key))
  return stops
}
