// The tour row's state (brief 36), apart from the row (ui/Tour.tsx) so the space prompt can ask "is the
// one-click start running?" without importing it. What's remembered per person (hidden, ticked steps) lives
// in this browser's localStorage; inside Jira that is the app's own frame, so it follows the person, not the site.
import { create } from 'zustand'
import { TOUR_KEY, readTour, type StepId, type TourMemory } from '../data/tour'

/** the one-click start: choosing the space, loading the sample office, or it failed (the row says why) */
export type StartPhase = 'idle' | 'choosing' | 'loading' | 'failed'

interface TourState extends TourMemory {
  phase: StartPhase
  startError: string | null
  /** the step clicked last: its line shows under the steps */
  last: StepId | null
  /** a step is still working (step 2 waiting for Jira's search to return the new requests) */
  working: StepId | null
  /** step 2 found no repeat problem on the map */
  noRepeat: boolean
  set: (p: Partial<Omit<TourState, 'set' | 'tick' | 'setHidden'>>) => void
  tick: (id: StepId) => void
  setHidden: (hidden: boolean) => void
}

function remembered(): TourMemory {
  try {
    return readTour(localStorage.getItem(TOUR_KEY))
  } catch {
    return readTour(null)
  }
}
function remember(m: TourMemory) {
  try {
    localStorage.setItem(TOUR_KEY, JSON.stringify({ hidden: m.hidden, done: m.done }))
  } catch {
    // private mode: this visit only
  }
}

export const useTour = create<TourState>((set, get) => ({
  ...remembered(),
  phase: 'idle',
  startError: null,
  last: null,
  working: null,
  noRepeat: false,
  set: (p) => {
    set(p)
    if ('hidden' in p || 'done' in p) remember(get())
  },
  tick: (id) => {
    const done = get().done.includes(id) ? get().done : [...get().done, id].sort()
    set({ done, last: id })
    remember(get())
  },
  setHidden: (hidden) => {
    set({ hidden })
    remember(get())
  },
}))

/** the one-click start is choosing, loading, or showing why it failed: its row stays */
export const useStarting = () => useTour((s) => s.phase !== 'idle')
