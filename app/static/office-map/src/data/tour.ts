// The tour's plain parts (brief 36): the five steps, what each one opens, and what's remembered per person.
// No React and no store here, so test/tour.test.mjs can run it. The row itself is ui/Tour.tsx.

export const TOUR_STEPS = [
  { id: 1, label: 'See both floors' },
  { id: 2, label: 'Find the repeat problem' },
  { id: 3, label: 'Read a room note' },
  { id: 4, label: 'Report from the help center' },
  { id: 5, label: 'Ask Office Map' },
] as const
export type StepId = (typeof TOUR_STEPS)[number]['id']

/** the question step 5 sends for you */
export const TOUR_QUESTION = 'What keeps breaking in the office?'
/** the room step 3 opens: the sample office's meeting room with the aircon requests */
export const TOUR_ROOM = 'l1-harbour'
/** the repeat problem step 2 opens: the Level 2 Bathrooms, stacked on Level 1's */
export const TOUR_PAIR = 'l2-bath:plumbing'

interface InsightLike {
  id: string
  stacked: unknown | null
}
/** Step 2's repeat problem: the sample office's stacked bathrooms, else any stacked pair, else the first one. */
export function tourInsight<T extends InsightLike>(insights: T[]): T | null {
  return insights.find((i) => i.id === TOUR_PAIR) ?? insights.find((i) => i.stacked) ?? insights[0] ?? null
}

interface TicketLike {
  key: string
  roomId: string | null
  status: string
  sample?: boolean
}
interface NoteLike {
  roomId: string
  status: string
  approved?: boolean
  text?: string
}
/**
 * Step 3's line: does the room have an approved note? If not, the open sample request the tour offers to
 * resolve (a real request is never offered: the tour only ever points at what "Load sample office" made).
 */
export function roomNoteStep(tickets: TicketLike[], notes: NoteLike[], roomId: string = TOUR_ROOM): { hasNote: boolean; sampleNote: boolean; resolveKey: string | null } {
  const approved = notes.filter((n) => n.roomId === roomId && n.status === 'active' && n.approved !== false)
  const hasNote = approved.length > 0
  // every approved note there is one the sample office seeded ("Sample note: …") or one made from a sample request ("Sample: …")
  const sampleNote = hasNote && approved.every((n) => /^Sample(?: note)?: /.test(n.text ?? ''))
  const open = tickets.find((t) => t.roomId === roomId && t.sample && t.status !== 'done')
  return { hasNote, sampleNote, resolveKey: hasNote ? null : (open?.key ?? null) }
}

interface SpaceLike {
  serviceDeskId: string | null
  requestTypeId: string | null
}
const ID = /^\d{1,18}$/
/** Step 4's page: the chosen space's report form in the help center; the help center's front page when nothing is chosen. */
export function reportFormPath(space: SpaceLike | null): string {
  const desk = space?.serviceDeskId && ID.test(space.serviceDeskId) ? space.serviceDeskId : null
  if (!desk) return '/servicedesk/customer/portals'
  const type = space?.requestTypeId && ID.test(space.requestTypeId) ? space.requestTypeId : null
  return type ? `/servicedesk/customer/portal/${desk}/create/${type}` : `/servicedesk/customer/portal/${desk}`
}

/** What's remembered per person, in this browser: whether the tour is hidden and which steps are ticked. */
export interface TourMemory {
  hidden: boolean
  done: StepId[]
}
export const TOUR_KEY = 'office-map.tour.v1'
const isStep = (n: unknown): n is StepId => TOUR_STEPS.some((s) => s.id === n)

export function readTour(raw: string | null | undefined): TourMemory {
  try {
    const v = JSON.parse(raw ?? 'null') as { hidden?: unknown; done?: unknown } | null
    if (v && typeof v === 'object') return { hidden: v.hidden === true, done: Array.isArray(v.done) ? [...new Set(v.done.filter(isStep))].sort() : [] }
  } catch {
    // not ours: start again
  }
  return { hidden: false, done: [] }
}

/** the first step not ticked yet: the one the row raises */
export function nextStep(done: StepId[]): StepId | null {
  return TOUR_STEPS.find((s) => !done.includes(s.id))?.id ?? null
}
