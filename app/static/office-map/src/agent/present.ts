// How the chat panel presents an answer, kept free of the page so the unit tests run it (app/test/agent-present.test.mjs).
// Nothing here changes what the agent said: it only finds, in the agent's own words and cards, what to set in bold,
// which icon a kind gets and which Jira colour family a status name belongs to.
import type { Card } from './chat.ts'

export type KindKey = 'hvac' | 'plumbing' | 'electrical' | 'cleaning' | 'av' | 'furniture' | 'other'
const KIND_BY_LABEL: Record<string, KindKey> = { 'heating & cooling': 'hvac', plumbing: 'plumbing', electrical: 'electrical', cleaning: 'cleaning', 'av & screens': 'av', furniture: 'furniture', other: 'other' }
/** The category behind a card's kind label ("Plumbing"), or 'other' for a label this page doesn't know. */
export const kindKey = (label: string | undefined): KindKey => KIND_BY_LABEL[(label ?? '').trim().toLowerCase()] ?? 'other'

export type Tone = 'todo' | 'progress' | 'done'
/** Jira's three lozenge colours, from the status name the site gave (the name itself is shown untouched). */
export function statusTone(status: string | undefined): Tone {
  const s = (status ?? '').toLowerCase()
  if (/resolved|done|closed|complete|cancel|declined/.test(s)) return 'done'
  if (/progress|review|escalat|pending|waiting for customer|work/.test(s)) return 'progress'
  return 'todo'
}

export type Part = { text: string; strong: boolean }
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A count the answer leads with: "5 open requests", "8 plumbing requests", "3 repeat problems". */
const COUNT = String.raw`\b\d+(?= (?:open |[a-z&]+ (?:& [a-z]+ )?)?(?:requests?|repeat problems?)\b)`

/**
 * The answer split into its opening sentence and the rest, each cut into plain and strong runs. Strong runs are
 * the counts and the room names the answer itself uses (names come from the cards and the office plan); joined
 * back together the runs are the agent's text, character for character.
 */
export function answerParts(text: string, names: string[]): { lead: Part[]; rest: Part[] } {
  const cut = text.match(/^(.+?[.?!])(\s+)(\S[\s\S]*)$/)
  const known = [...new Set(names.filter((n) => n && n.length > 2))].sort((a, b) => b.length - a.length)
  const re = new RegExp([...known.map(esc), COUNT].join('|'), 'g')
  const runs = (s: string): Part[] => {
    const out: Part[] = []
    let at = 0
    for (const m of s.matchAll(re)) {
      if (m.index > at) out.push({ text: s.slice(at, m.index), strong: false })
      out.push({ text: m[0], strong: true })
      at = m.index + m[0].length
    }
    if (at < s.length) out.push({ text: s.slice(at), strong: false })
    return out
  }
  return cut ? { lead: runs(cut[1]), rest: runs(cut[2] + cut[3]) } : { lead: runs(text), rest: [] }
}

/** Room names an answer's cards use, for answerParts. */
export function namesIn(cards: Card[]): string[] {
  const out: string[] = []
  for (const c of cards) {
    if (c.type === 'requests') for (const r of c.requests) out.push(r.room)
    if (c.type === 'notes') for (const n of c.notes) out.push(n.room)
  }
  return out
}

/** Repeat problems before the request list, as the answer's text leads with them; everything else keeps its place. */
export function cardOrder(cards: Card[]): { card: Card; i: number }[] {
  const list = cards.map((card, i) => ({ card, i }))
  const rank = (c: Card) => (c.type === 'insights' ? 0 : c.type === 'requests' ? 1 : null)
  const sorted = list.filter((x) => rank(x.card) !== null).sort((a, b) => rank(a.card)! - rank(b.card)! || a.i - b.i)
  let n = 0
  return list.map((x) => (rank(x.card) !== null ? sorted[n++] : x))
}
