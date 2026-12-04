import { create } from 'zustand'
import { FLOOR_GAP, roomById, stackedRooms, toWorldX, toWorldZ, type FloorId, type Room } from './data/office'
import { SEED_NOTES, type RoomNote } from './data/notes'
import { SEED_TICKETS, type Category, type Ticket } from './data/tickets'
import { computeInsights } from './insights'
import { fetchRequests, saveLocation } from './data/jira'
import { inForge, jiraFetch, projectKey } from './forge'

export type View = FloorId | 'all'

/**
 * Where the requests on the map come from. 'sample': the invented office (outside Jira, or the
 * project has no requests yet), always labelled as sample. 'jira': the project's real requests.
 */
export type Source = 'loading' | 'sample' | 'jira'

export interface Draft {
  floor: FloorId
  roomId: string
  x: number
  z: number
  /** pre-picked kind of problem (the tour uses it) */
  category?: Category
  /** pre-typed description (the tour uses it) */
  summary?: string
}

/** resolving a request, then (maybe) turning what fixed it into a room note */
export interface Resolving {
  key: string
  step: 'resolve' | 'note'
  resolution: string
  draft: string
}

export interface Focus {
  x: number
  y: number
  z: number
  /** distance scale: 1 is a room close-up, bigger pulls back */
  dist: number
  /** look from a low side angle (to see two stacked floors) */
  side?: boolean
}

export interface Merge {
  key: string
  floor: FloorId
  fromX: number
  fromZ: number
  toX: number
  toZ: number
  t0: number
}

interface State {
  tickets: Ticket[]
  source: Source
  /** the JSM project the requests come from (inside Jira) */
  projectKey: string | null
  /** why the real requests couldn't be read or a spot couldn't be saved, in words */
  jiraError: string | null
  /** request keys whose new spot is being written to Jira right now */
  saving: Record<string, true>
  loadRequests: () => Promise<void>
  view: View
  history: boolean
  mode: 'browse' | 'report' | 'place'
  placingKey: string | null
  selectedRoom: string | null
  selectedTicket: string | null
  hoverTicket: string | null
  draft: Draft | null
  focus: Focus | null
  focusN: number
  activeInsight: string | null
  /** pin key -> performance.now() when its drop starts */
  drops: Record<string, number>
  /** pin key -> performance.now() of its last attention pulse */
  pulses: Record<string, number>
  merge: Merge | null
  notes: RoomNote[]
  resolving: Resolving | null
  startResolve: (key: string, resolution?: string) => void
  submitResolution: (resolution: string, draft: string) => void
  saveNote: (text: string) => string
  skipNote: () => void
  retireNote: (id: string) => void
  confirmNote: (id: string) => void
  setView: (view: View) => void
  setHistory: (on: boolean) => void
  startReport: () => void
  cancelMode: () => void
  placeDraft: (draft: Draft | null) => void
  submitDraft: (summary: string, category: Category) => string
  joinRequest: (key: string) => void
  startPlacing: (key: string) => void
  placeTicket: (roomId: string, x: number, z: number) => void
  selectRoom: (id: string | null) => void
  selectTicket: (key: string | null) => void
  setHover: (key: string | null) => void
  pulse: (key: string) => void
  activateInsight: (id: string | null) => void
  /** add a request created elsewhere (Rovo chat); returns its key */
  addTicket: (t: Omit<Ticket, 'key'>) => string
  reset: () => void
}

const STORE_KEY = 'office-map-poc.tickets.v2'
const NOTES_KEY = 'office-map-poc.notes.v1'

function loadNotes(): RoomNote[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY)
    if (raw) return JSON.parse(raw) as RoomNote[]
  } catch {
    // fall through
  }
  return SEED_NOTES
}

function saveNotes(notes: RoomNote[]) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
  } catch {
    // session only
  }
}

/** the active note for a room and kind of problem, if any */
export function noteFor(notes: RoomNote[], roomId: string | null, category: Category): RoomNote | undefined {
  return roomId ? notes.find((n) => n.status === 'active' && n.roomId === roomId && n.category === category) : undefined
}

function load(): Ticket[] {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return JSON.parse(raw) as Ticket[]
  } catch {
    // fall through to the seed
  }
  return SEED_TICKETS
}

function save(tickets: Ticket[]) {
  // real requests keep their spot on the Jira issue, never in this browser
  if (useStore.getState().source !== 'sample') return
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(tickets))
  } catch {
    // private mode: the demo still works for this session
  }
}

export function floorY(floor: FloorId, view: View): number {
  return view === 'all' && floor === 2 ? FLOOR_GAP : 0
}

export function isVisible(floor: FloorId, view: View): boolean {
  return view === 'all' || view === floor
}

/** where a ticket's pin goes: its exact spot, or the middle of its room when only the room is known */
export function pinSpot(t: Ticket): { x: number; z: number } | null {
  if (!t.roomId) return null
  if (t.x != null && t.z != null) return { x: t.x, z: t.z }
  const room = roomById(t.roomId)
  return { x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 }
}

function roomFocus(room: Room, view: View): Focus {
  const span = Math.max(room.x1 - room.x0, room.z1 - room.z0)
  return {
    x: toWorldX((room.x0 + room.x1) / 2),
    y: floorY(room.floor, view),
    z: toWorldZ((room.z0 + room.z1) / 2),
    dist: Math.max(1.05, span / 4.5),
  }
}

/** the opening rain: open tickets drop in, quickly, oldest first */
function openingDrops(tickets: Ticket[]): Record<string, number> {
  const t0 = performance.now() + 500
  const out: Record<string, number> = {}
  tickets
    .filter((t) => t.status !== 'done')
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .forEach((t, i) => (out[t.key] = t0 + i * 45))
  return out
}

// Inside Jira, start empty and load the project's requests; never flash the sample office first.
const forge = inForge()
const initial = forge ? [] : load()

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export const useStore = create<State>((set, get) => ({
  tickets: initial,
  source: forge ? 'loading' : 'sample',
  projectKey: null,
  jiraError: null,
  saving: {},

  loadRequests: async () => {
    if (!forge) return
    let key: string | null = null
    try {
      key = await projectKey()
      const tickets = await fetchRequests(jiraFetch, key)
      if (tickets.length) return set({ tickets, source: 'jira', projectKey: key, jiraError: null, drops: openingDrops(tickets) })
      // an empty project: the sample office, labelled as sample (brief 05 adds "Load sample office")
      const sample = load()
      set({ tickets: sample, notes: loadNotes(), source: 'sample', projectKey: key, jiraError: null, drops: openingDrops(sample) })
    } catch (e) {
      console.error('[office-map] could not read requests:', e)
      set({ tickets: [], source: 'jira', projectKey: key, jiraError: `Couldn't read ${key ?? 'the'} requests. ${message(e)}` })
    }
  },
  view: 1,
  history: false,
  mode: 'browse',
  placingKey: null,
  selectedRoom: null,
  selectedTicket: null,
  hoverTicket: null,
  draft: null,
  focus: null,
  focusN: 0,
  activeInsight: null,
  drops: openingDrops(initial),
  pulses: {},
  merge: null,
  // the invented room notes belong to the sample office only, never under real requests
  notes: forge ? [] : loadNotes(),
  resolving: null,

  startResolve: (key, resolution = '') => set({ resolving: { key, step: 'resolve', resolution, draft: '' }, mode: 'browse', draft: null }),
  submitResolution: (resolution, draft) => {
    const r = get().resolving
    if (!r) return
    const all = get().tickets.map((t) => (t.key === r.key ? { ...t, status: 'done' as const, daysAgo: 0 } : t))
    save(all)
    set((s) => ({ tickets: all, history: true, resolving: { ...r, resolution, draft, step: 'note' }, pulses: { ...s.pulses, [r.key]: performance.now() } }))
  },
  saveNote: (text) => {
    const r = get().resolving
    const t = r && get().tickets.find((x) => x.key === r.key)
    if (!r || !t?.roomId) return ''
    const id = `note-${Date.now()}`
    // a newer note on the same room and kind replaces the old one
    const notes = get()
      .notes.map((n) => (n.status === 'active' && n.roomId === t.roomId && n.category === t.category ? { ...n, status: 'retired' as const } : n))
      .concat({ id, roomId: t.roomId, category: t.category, text, fromKey: t.key, approvedBy: 'You', daysAgo: 0, status: 'active' })
    saveNotes(notes)
    set({ notes, resolving: null })
    return id
  },
  skipNote: () => set({ resolving: null }),
  retireNote: (id) => {
    const notes = get().notes.map((n) => (n.id === id ? { ...n, status: 'retired' as const } : n))
    saveNotes(notes)
    set({ notes })
  },
  confirmNote: (id) => {
    const notes = get().notes.map((n) => (n.id === id ? { ...n, confirmed: true } : n))
    saveNotes(notes)
    set({ notes })
  },

  setView: (view) => set((s) => ({ view, selectedRoom: null, selectedTicket: null, activeInsight: null, focus: null, focusN: s.focusN + 1 })),
  setHistory: (history) => set({ history }),
  startReport: () => set({ mode: 'report', draft: null, selectedTicket: null, activeInsight: null }),
  cancelMode: () => set({ mode: 'browse', draft: null, placingKey: null }),
  placeDraft: (draft) => set({ draft }),

  submitDraft: (summary, category) => {
    const { draft, tickets } = get()
    if (!draft) return ''
    const next = Math.max(...tickets.map((tk) => Number(tk.key.split('-')[1]))) + 1
    const key = `FAC-${next}`
    const ticket: Ticket = {
      key,
      summary,
      category,
      status: 'open',
      roomId: draft.roomId,
      x: draft.x,
      z: draft.z,
      daysAgo: 0,
      reporter: 'You',
      participants: 0,
      channel: 'portal',
    }
    const all = [ticket, ...tickets]
    save(all)
    set((s) => ({
      tickets: all,
      drops: { ...s.drops, [key]: performance.now() },
      mode: 'browse',
      draft: null,
      selectedRoom: draft.roomId,
      selectedTicket: key,
    }))
    return key
  },

  joinRequest: (key) => {
    const { draft, tickets } = get()
    const all = tickets.map((tk) => (tk.key === key ? { ...tk, participants: tk.participants + 1 } : tk))
    save(all)
    const tk = all.find((x) => x.key === key)!
    const spot = pinSpot(tk)!
    const merge: Merge | null = draft ? { key, floor: draft.floor, fromX: draft.x, fromZ: draft.z, toX: spot.x, toZ: spot.z, t0: performance.now() } : null
    set((s) => ({ tickets: all, mode: 'browse', draft: null, merge, pulses: { ...s.pulses, [key]: performance.now() + 520 } }))
    get().selectTicket(tk.key)
  },

  startPlacing: (key) => set({ mode: 'place', placingKey: key, draft: null, selectedTicket: key, activeInsight: null }),

  placeTicket: (roomId, x, z) => {
    const key = get().placingKey
    if (!key) return
    const before = get().tickets.find((tk) => tk.key === key)
    if (!before) return
    const all = get().tickets.map((tk) => (tk.key === key ? { ...tk, roomId, x, z } : tk))
    save(all)
    set((s) => ({ tickets: all, mode: 'browse', placingKey: null, drops: { ...s.drops, [key]: performance.now() } }))
    get().selectTicket(key)
    if (get().source !== 'jira') return
    // the pin shows straight away; the spot is written to the request's officeMap.location property
    set((s) => ({ saving: { ...s.saving, [key]: true }, jiraError: null }))
    const done = () =>
      set((s) => {
        const saving = { ...s.saving }
        delete saving[key]
        return { saving }
      })
    saveLocation(jiraFetch, key, { roomId, x, z })
      .then((v) => {
        set((s) => ({ tickets: s.tickets.map((tk) => (tk.key === key ? { ...tk, ...v } : tk)) }))
        done()
      })
      .catch((e) => {
        console.error(`[office-map] could not save ${key}'s spot:`, e)
        // put it back where Jira still has it
        set((s) => ({
          tickets: s.tickets.map((tk) => (tk.key === key ? { ...tk, roomId: before.roomId, x: before.x, z: before.z } : tk)),
          jiraError: `${key} wasn't pinned. ${message(e)}`,
        }))
        done()
      })
  },

  selectRoom: (id) => {
    if (!id) return set({ selectedRoom: null, selectedTicket: null, activeInsight: null })
    const room = roomById(id)
    let view = get().view
    if (!isVisible(room.floor, view)) view = room.floor
    set((s) => ({ view, selectedRoom: id, selectedTicket: null, activeInsight: null, focus: roomFocus(room, view), focusN: s.focusN + 1 }))
  },

  selectTicket: (key) => {
    if (!key) return set({ selectedTicket: null })
    const tk = get().tickets.find((x) => x.key === key)
    if (!tk) return
    if (!tk.roomId) return set({ selectedTicket: key, selectedRoom: null })
    const room = roomById(tk.roomId)
    let view = get().view
    if (!isVisible(room.floor, view)) view = room.floor
    const history = get().history || tk.status === 'done'
    const spot = pinSpot(tk)!
    set((s) => ({
      view,
      history,
      selectedRoom: room.id,
      selectedTicket: key,
      activeInsight: null,
      focus: { x: toWorldX(spot.x), y: floorY(room.floor, view), z: toWorldZ(spot.z), dist: 1.15 },
      focusN: s.focusN + 1,
    }))
  },

  setHover: (hoverTicket) => set({ hoverTicket }),
  pulse: (key) => set((s) => ({ pulses: { ...s.pulses, [key]: performance.now() } })),

  activateInsight: (id) => {
    if (!id) return set({ activeInsight: null })
    const insight = computeInsights(get().tickets).find((i) => i.id === id)
    if (!insight) return
    const room = insight.room
    if (!insight.stacked) {
      get().selectRoom(room.id)
      return set({ history: true, activeInsight: id })
    }
    // the payoff: both floors, x-ray on the column, the column's tickets re-drop oldest first
    const column = [room, ...stackedRooms(room)]
    const ids = new Set(column.map((r) => r.id))
    const t0 = performance.now() + 1000
    const drops: Record<string, number> = { ...get().drops }
    get()
      .tickets.filter((t) => t.roomId && ids.has(t.roomId) && t.category === insight.category && t.daysAgo <= 90)
      .sort((a, b) => b.daysAgo - a.daysAgo)
      .forEach((t, i) => (drops[t.key] = t0 + i * 110))
    const x0 = Math.max(...column.map((r) => r.x0))
    const x1 = Math.min(...column.map((r) => r.x1))
    const z0 = Math.max(...column.map((r) => r.z0))
    const z1 = Math.min(...column.map((r) => r.z1))
    set((s) => ({
      view: 'all',
      history: true,
      activeInsight: id,
      selectedRoom: null,
      selectedTicket: null,
      drops,
      focus: { x: toWorldX((x0 + x1) / 2), y: FLOOR_GAP / 2, z: toWorldZ((z0 + z1) / 2), dist: 1.65, side: true },
      focusN: s.focusN + 1,
    }))
  },

  addTicket: (fields) => {
    const tickets = get().tickets
    const key = `FAC-${Math.max(...tickets.map((tk) => Number(tk.key.split('-')[1]))) + 1}`
    const all = [{ ...fields, key }, ...tickets]
    save(all)
    set((s) => ({ tickets: all, drops: { ...s.drops, [key]: performance.now() } }))
    return key
  },

  reset: () => {
    try {
      localStorage.removeItem(STORE_KEY)
      localStorage.removeItem(NOTES_KEY)
    } catch {
      // nothing stored
    }
    set((s) => ({
      tickets: SEED_TICKETS,
      view: 1,
      history: false,
      mode: 'browse',
      placingKey: null,
      selectedRoom: null,
      selectedTicket: null,
      draft: null,
      activeInsight: null,
      merge: null,
      notes: SEED_NOTES,
      resolving: null,
      drops: openingDrops(SEED_TICKETS),
      focus: null,
      focusN: s.focusN + 1,
    }))
  },
}))
